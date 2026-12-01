import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import gatewayRoutes from './routes/gateway.routes';
import serviceDiscovery from './services/service-discovery';
import { services } from './config/routes.config';
import { errorHandler, notFoundHandler } from '@shared/middleware/error.middleware';
import securityHeadersMiddleware from '@shared/middleware/security-headers.middleware';
import httpsEnforcementMiddleware from '@shared/middleware/https-enforcement.middleware';
import { localeMiddleware } from '@shared/middleware/locale.middleware';

const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();

app.set('trust proxy', 1);

const PORT = process.env.GATEWAY_PORT || process.env.API_GATEWAY_PORT || 3000;

// Allow frontend origin(s). Comma-separated list supported.
const corsOriginEnv = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '*';
const corsOrigins =
  corsOriginEnv === '*'
    ? true
    : corsOriginEnv.split(',').map((o) => o.trim()).filter(Boolean);

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(cors({
  origin: corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Requested-With'],
  exposedHeaders: ['X-Captcha-Id', 'X-Gateway-Service', 'X-Response-Time', 'X-Request-ID']
}));

app.use(securityHeadersMiddleware);
app.use(httpsEnforcementMiddleware);

// Logging
app.use(morgan('combined'));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Capture raw multipart bodies so uploads can be forwarded without parsing
app.use((req, _res, next) => {
  if (req.is('multipart/form-data') || req.is('application/octet-stream')) {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      req.rawBody = Buffer.concat(chunks);
      next();
    });
    req.on('error', next);
    return;
  }
  next();
});

// Request ID middleware
app.use((req, res, next) => {
  req.requestId = crypto.randomBytes(16).toString('hex');
  res.setHeader('X-Request-ID', req.requestId || '');
  next();
});

// Serve static uploads
const uploadsDir = path.resolve(process.cwd(), '../uploads');
app.use('/uploads', express.static(uploadsDir));

// Locale detection
app.use(localeMiddleware);

// Register services
services.forEach(service => {
  serviceDiscovery.registerService(service);
});

// Start health checks after services have time to initialize
setTimeout(() => {
  serviceDiscovery.startHealthChecks(30000);
}, 5000);

// API routes
app.use('/', gatewayRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use(notFoundHandler);

// Start server
let server: any;
const startServer = async () => {
  try {
    server = app.listen(PORT, () => {
      console.log(`🚀 API Gateway running on port ${PORT}`);
      console.log(`📊 Monitoring: http://localhost:${PORT}/health`);
      console.log(`📊 Services Status: http://localhost:${PORT}/status/services`);
      console.log(`📊 Metrics: http://localhost:${PORT}/metrics`);
      console.log(`📊 Routes: http://localhost:${PORT}/routes`);
    });
  } catch (error) {
    console.error('❌ Failed to start gateway:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  serviceDiscovery.stopHealthChecks();
  server.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  serviceDiscovery.stopHealthChecks();
  server.close(() => {
    process.exit(0);
  });
});

startServer();

export default app;
