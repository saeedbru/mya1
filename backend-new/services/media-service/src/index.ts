import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import createMediaRoutes from './routes/media.routes';
import { MediaController } from './controllers/media.controller';
import { getDatabase, closeDatabase } from '@shared/database/connection';
import { testRedisConnection, closeRedis } from '@shared/database/redis.connection';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import xssSanitizationMiddleware from '@shared/middleware/xss-sanitization.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';

const parseCorsOrigins = (origins?: string): string[] => {
  if (!origins || origins === '*') return ['*'];
  return origins.split(',').map((origin) => origin.trim()).filter(Boolean);
};

const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const app = express();
const PORT = process.env.MEDIA_SERVICE_PORT || 3003;

const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);
app.use(xssSanitizationMiddleware);

app.use(cors({
  origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
  credentials: true
}));

app.use(morgan('combined'));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use((req, res, next) => {
  req.requestId = crypto.randomBytes(16).toString('hex');
  res.setHeader('X-Request-ID', req.requestId ?? '');
  next();
});

// Rate limiting for uploads
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  trustProxy: 1,
  message: { error: 'TOO_MANY_REQUESTS', message: 'Too many upload requests' }
} as any);

app.use('/upload', uploadLimiter);

const uploadDir = process.env.MEDIA_UPLOAD_DIR || './uploads';
app.use('/media', express.static(uploadDir));

// Locale detection
app.use(localeMiddleware);

app.get('/health', async (_req, res) => {
  try {
    const db = getDatabase();
    await db.query('SELECT NOW()');
    const redisHealthy = await testRedisConnection();
    res.json({
      status: redisHealthy ? 'healthy' : 'degraded',
      service: 'media-service',
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisHealthy ? 'connected' : 'disconnected'
    });
  } catch {
    res.status(503).json({
      status: 'unhealthy',
      service: 'media-service',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      redis: 'unknown'
    });
  }
});

const db = getDatabase();
const mediaController = new MediaController(db);

app.use('/', createMediaRoutes(mediaController));

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && typeof err === 'object' && err.code && String(err.code).startsWith('LIMIT_')) {
    const code = String(err.code);
    if (code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'File size exceeds maximum allowed size',
        requestId: req.requestId
      });
      return;
    }
    res.status(400).json({
      error: 'BAD_REQUEST',
      message: err.message || 'Invalid request',
      requestId: req.requestId
    });
    return;
  }
  next(err);
});

app.use(notFoundHandler);

app.use(errorHandler);

const startServer = async () => {
  try {
    const fs = await import('fs/promises');
    await fs.mkdir(uploadDir, { recursive: true });

    try {
      await fs.chmod(uploadDir, 0o755);
    } catch {
      // best-effort; ignore if chmod is not supported
    }

    console.log(`Upload directory: ${uploadDir}`);

    const server = app.listen(PORT, () => {
      console.log(`Media Service running on port ${PORT}`);
      console.log(`API documentation: http://localhost:${PORT}/health`);
      console.log(`Upload directory: ${uploadDir}`);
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
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
