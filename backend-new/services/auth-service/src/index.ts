import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from backend root
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import authRoutes from './routes/auth.routes';
import { getDatabase, closeDatabase } from '@shared/database/connection';
import { testRedisConnection, closeRedis } from '@shared/database/redis.connection';
import { initMailer } from './services/email.service';
import { sendSms } from './services/sms.service';
import { startSmsRetryWorker, closeNotificationQueues } from '@shared/services/notification-queue.service';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import xssSanitizationMiddleware from '@shared/middleware/xss-sanitization.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';
import guestSessionTracking from './middleware/guest-session-tracking.middleware';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.AUTH_SERVICE_PORT || 3001;


app.use(helmet());
app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);

// Rate limiting
const authLimiterMax = parseInt(process.env.AUTH_RATE_LIMIT_MAX || '100', 10);
const authLimiterWindow = parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS || '900000', 10);
const generalLimiterMax = parseInt(process.env.AUTH_GENERAL_RATE_LIMIT_MAX || '1000', 10);
const generalLimiterWindow = parseInt(process.env.AUTH_GENERAL_RATE_LIMIT_WINDOW_MS || '900000', 10);

const isDev = process.env.NODE_ENV === 'development';

const authLimiter = isDev
  ? (_req: any, _res: any, next: any) => next()
  : rateLimit({
      windowMs: authLimiterWindow,
      max: authLimiterMax,
      trustProxy: 1,
      message: { error: 'TOO_MANY_REQUESTS', message: 'Too many authentication attempts' }
    } as any);

const generalLimiter = isDev
  ? (_req: any, _res: any, next: any) => next()
  : rateLimit({
      windowMs: generalLimiterWindow,
      max: generalLimiterMax,
      trustProxy: 1,
      message: { error: 'TOO_MANY_REQUESTS', message: 'Too many requests' }
    } as any);

app.use('/auth', authLimiter);
app.use('/auth', generalLimiter);

// CORS — allow frontend dev server and optional comma-separated origins
const authCorsOrigin = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:3007';
const authCorsOrigins =
  authCorsOrigin === '*'
    ? true
    : authCorsOrigin.split(',').map((o) => o.trim()).filter(Boolean);

app.use(cors({
  origin: authCorsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Requested-With']
}));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Guest session tracking for unauthenticated visitors
app.use(guestSessionTracking);

// XSS sanitization (must run after body parsing to sanitize request bodies)
app.use(xssSanitizationMiddleware);

// Request ID middleware
app.use((req, res, next) => {
  req.requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

// Locale detection
app.use(localeMiddleware);

// Health check
app.get('/health', async (_req, res) => {
  try {
    const db = getDatabase();
    await db.query('SELECT NOW()');
    const redisHealthy = await testRedisConnection();
    res.json({
      status: redisHealthy ? 'healthy' : 'degraded',
      service: 'auth-service',
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisHealthy ? 'connected' : 'disconnected'
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      service: 'auth-service',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      redis: 'unknown'
    });
  }
});

// Routes
app.use('/auth', authRoutes);

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

// Start server
async function startServer() {
  const maxRetries = 5;
  const retryDelay = 2000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const db = getDatabase();
      await db.query('SELECT NOW()');
      console.log('Database connection established');
      await initMailer();
      break;
    } catch (error) {
      console.error(`Database connection attempt ${attempt}/${maxRetries} failed:`, error);
      if (attempt < maxRetries) {
        console.log(`Retrying in ${retryDelay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
      } else {
        console.error('Database connection failed, cannot start without database.');
        process.exit(1);
      }
    }
  }

  startSmsRetryWorker(async (data) => {
    if (data.source && data.source !== 'auth') return;
    await sendSms(data.to, data.text, {
      appendWebsiteUrl: false,
      templateKey: data.templateKey,
      locale: data.locale,
      fromQueue: true,
    });
  });

  const server = app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(async () => {
      await closeNotificationQueues().catch(() => undefined);
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing HTTP server');
    server.close(async () => {
      await closeNotificationQueues().catch(() => undefined);
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });
}

startServer();

export default app;
