import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import xssSanitizationMiddleware from '@shared/middleware/xss-sanitization.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';

const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import searchRoutes from './routes/search.routes';
import { testConnection, closeDatabase } from '@shared/database/connection';
import { testRedisConnection, closeRedis } from '@shared/database/redis.connection';

const app = express();
const PORT = process.env.SEARCH_SERVICE_PORT || 3005;

app.set('trust proxy', 1);

app.use(helmet());
app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);
app.use(xssSanitizationMiddleware);

// Rate limiting
const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  trustProxy: 1,
  message: { error: 'TOO_MANY_REQUESTS', message: 'Too many search requests' }
} as any);

app.use('/search', searchLimiter);

const corsOrigin = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:3007';
const corsOrigins = corsOrigin === '*' ? true : corsOrigin.split(',').map(o => o.trim());

app.use(cors({
  origin: corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID']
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
    const dbHealthy = await testConnection();
    const redisHealthy = await testRedisConnection();
    const status = (dbHealthy && redisHealthy) ? 'healthy' : 'degraded';
    res.json({
      status,
      service: 'search-service',
      timestamp: new Date().toISOString(),
      database: dbHealthy ? 'connected' : 'disconnected',
      redis: redisHealthy ? 'connected' : 'disconnected'
    });
  } catch {
    res.json({
      status: 'degraded',
      service: 'search-service',
      timestamp: new Date().toISOString(),
      database: 'error',
      redis: 'error'
    });
  }
});

app.get('/metrics', (_req, res) => {
  res.json({
    service: 'search-service',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

app.use('/search', searchRoutes);

app.use(notFoundHandler);

app.use(errorHandler);

async function startServer() {
  try {
    await testConnection();
    console.log('Database connection established');
  } catch (error) {
    console.error('Database connection failed, cannot start without database:', error);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Search Service running on port ${PORT}`);
    console.log(`API documentation: http://localhost:${PORT}/health`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing HTTP server');
    server.close(() => {
      closeDatabase();
      closeRedis();
      process.exit(0);
    });
  });
}

startServer();

export default app;
