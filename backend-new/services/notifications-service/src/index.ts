import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { createServer } from 'http';
import notificationsRoutes from './routes/notifications.routes';
import emailService from './services/email.service';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import xssSanitizationMiddleware from '@shared/middleware/xss-sanitization.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';
import { getDatabase, closeDatabase } from '@shared/database/connection';
import { testRedisConnection, closeRedis } from '@shared/database/redis.connection';
import { pushNotificationService } from '@shared/services/push.service';
import { startPushRetryWorker, closeNotificationQueues } from '@shared/services/notification-queue.service';

export { emailService };

const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.NOTIFICATIONS_SERVICE_PORT || 3006;

const db = getDatabase();

db.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

app.use(helmet());
app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);
app.use(xssSanitizationMiddleware);

// Rate limiting
const notificationsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
      max: 100,
      message: { error: 'TOO_MANY_REQUESTS', message: 'Too many notifications requests' }
});

app.use('/notifications', notificationsLimiter);

const corsOrigin = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:3007';
const corsOrigins = corsOrigin === '*' ? true : corsOrigin.split(',').map(o => o.trim());

app.use(cors({
  origin: corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req: any, res, next) => {
  req.requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

// Locale detection
app.use(localeMiddleware);

app.get('/health', async (_req, res) => {
  try {
    await db.query('SELECT NOW()');
    const redisHealthy = await testRedisConnection();
    res.json({
      status: redisHealthy ? 'healthy' : 'degraded',
      service: 'notifications-service',
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisHealthy ? 'connected' : 'disconnected'
    });
  } catch {
    res.status(503).json({
      status: 'unhealthy',
      service: 'notifications-service',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      redis: 'unknown'
    });
  }
});

app.use('/notifications', notificationsRoutes);

app.use(notFoundHandler);

app.use(errorHandler);

const server = createServer(app);

async function startServer() {
  try {
    startPushRetryWorker(async (data) => {
      const result = await pushNotificationService.sendPushToUser(data.userId, data.payload, { fromQueue: true });
      if (result.failed > 0) {
        throw new Error(`Push retry delivery failed for user ${data.userId} (${result.failed} failed)`);
      }
    });
    server.listen(PORT, () => {
      console.log(`Notifications Service running on port ${PORT}`);
      console.log(`API: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }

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
