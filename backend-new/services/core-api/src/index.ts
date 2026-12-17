import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { getDatabase, closeDatabase } from '@shared/database/connection';
import { testRedisConnection, closeRedis } from '@shared/database/redis.connection';
import coreRoutes from './routes/core.routes';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import xssSanitizationMiddleware from '@shared/middleware/xss-sanitization.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';
import { startSmsRetryWorker, closeNotificationQueues } from '@shared/services/notification-queue.service';
import { startScheduledJobs, stopScheduledJobs } from './services/scheduler.service';
import { recordSmsLog } from './services/sms-log.service';
import { initMailer } from '@shared/services/email.service';
import { sendSms, getSmsConfig } from '@shared/services/sms.service';

const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const app = express();
const PORT = process.env.CORE_API_PORT || 3002;

app.set('trust proxy', 1);

// Security middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);

// XSS sanitization
app.use(xssSanitizationMiddleware);

// Rate limiting
const apiLimiterMax = parseInt(process.env.CORE_API_RATE_LIMIT_MAX || '1000', 10);
const apiLimiterWindow = parseInt(process.env.CORE_API_RATE_LIMIT_WINDOW_MS || '900000', 10);
const apiLimiter = process.env.NODE_ENV === 'development'
  ? (_req: Request, _res: Response, next: NextFunction) => next()
  : rateLimit({
    windowMs: apiLimiterWindow,
    max: apiLimiterMax,
    trustProxy: 1,
    message: { error: 'TOO_MANY_REQUESTS', message: 'Too many requests' }
  } as unknown as Parameters<typeof rateLimit>[0]);

app.use('/api/v1', apiLimiter);

const corsOriginEnv = process.env.CORS_ORIGIN || '*';
const allowedCorsOrigins = corsOriginEnv === '*'
  ? []
  : corsOriginEnv.split(',').map((o) => o.trim()).filter(Boolean);

const corsAllowAll = corsOriginEnv === '*' || allowedCorsOrigins.length === 0;

app.use(cors({
  origin: (origin, callback) => {
    if (corsAllowAll) return callback(null, origin || '*');
    if (!origin || allowedCorsOrigins.includes(origin)) return callback(null, origin);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Requested-With']
}));

// Logging
app.use(morgan('combined'));

// Body parsing - skip multipart so multer can handle file uploads
app.use((req, res, next) => {
  if (req.is('multipart/*')) {
    return next();
  }
  express.json({ limit: '10mb' })(req, res, next);
});
app.use((req, res, next) => {
  if (req.is('multipart/*')) {
    return next();
  }
  express.urlencoded({ extended: true, limit: '10mb' })(req, res, next);
});

// Request ID middleware
app.use((req: Request, res, next) => {
  req.requestId = crypto.randomBytes(16).toString('hex');
  res.setHeader('X-Request-ID', req.requestId ?? '');
  next();
});

// Locale detection
app.use(localeMiddleware);

// Health check
app.get('/health', async (_req, res) => {
  try {
    const db = getDatabase();
    await db.query('SELECT 1');
    const redisHealthy = await testRedisConnection();
    res.json({
      status: redisHealthy ? 'healthy' : 'degraded',
      service: 'core-api',
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisHealthy ? 'connected' : 'disconnected'
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      service: 'core-api',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      redis: 'unknown'
    });
  }
});

// API routes
app.use('/api/v1', coreRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use(notFoundHandler);

// Start server
const startServer = async () => {
  try {
    const db = getDatabase();
    await db.query('SELECT 1');
    console.log('Database connected successfully');

    await initMailer();

    const migrationsPath = path.join(__dirname, '../../../shared/database/migrations');
    
    const appliedResult = await db.query('SELECT filename FROM schema_migrations ORDER BY id');
    const appliedFiles = new Set(appliedResult.rows.map((r) => r.filename));
    
    const migrationFiles = fs.readdirSync(migrationsPath)
      .filter((file: string) => file.endsWith('.sql'))
      .sort();
    
    const pendingMigrations = migrationFiles.filter((file: string) => !appliedFiles.has(file));
    
    if (pendingMigrations.length > 0) {
      console.warn(`\n⚠️  ${pendingMigrations.length} pending migration(s) detected:`);
      pendingMigrations.forEach((file: string) => console.warn(`   ○ ${file}`));
      console.warn('   Run "npm run db:migrate" to apply them.\n');
    } else {
      console.log('All migrations applied');
    }
  } catch (error) {
    console.error('Database connection or migration check failed, cannot start without database:', error);
    process.exit(1);
  }

  startSmsRetryWorker(async (data) => {
    if (data.source === 'auth') return;
    try {
      await sendSms(data.to, data.text, { templateKey: data.templateKey, locale: data.locale, fromQueue: true });
    } catch (error) {
      const config = await getSmsConfig().catch(() => null);
      await recordSmsLog(data.to, data.text, 'failed', error, data.templateKey, data.locale, config?.sender_id || config?.from_number || '');
      throw error;
    }
  });

  // Start scheduled jobs (deadline reminders, weekly reports, overdue notifications)
  startScheduledJobs();

  const server = app.listen(PORT, () => {
    console.log(`Core API server running on port ${PORT}`);
    console.log(`API documentation: http://localhost:${PORT}/api/v1`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(async () => {
      stopScheduledJobs();
      await closeNotificationQueues().catch(() => undefined);
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing HTTP server');
    server.close(async () => {
      stopScheduledJobs();
      await closeNotificationQueues().catch(() => undefined);
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });
};

startServer();

export default app;
