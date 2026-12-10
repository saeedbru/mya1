import { Router, Request, Response, NextFunction } from 'express';
import { i18nService } from '@shared/i18n/i18n.service';
import gatewayController from '../controllers/gateway.controller';
import proxyEngine from '../services/proxy-engine';
import authProxyMiddleware from '../middleware/auth-proxy.middleware';
import rateLimitMiddleware from '../middleware/rate-limit.middleware';
import requestTransformer from '../middleware/request-transformer.middleware';
import responseTransformer from '../middleware/response-transformer.middleware';
import { findRoute } from '../config/routes.config';

const router = Router();

// Health and monitoring endpoints
router.get('/health', gatewayController.healthCheck.bind(gatewayController));
router.get('/status/services', gatewayController.servicesStatus.bind(gatewayController));
router.get('/status/circuit-breaker', gatewayController.circuitBreakerStatus.bind(gatewayController));
router.post('/status/circuit-breaker/reset', gatewayController.resetCircuitBreaker.bind(gatewayController));
router.get('/status/rate-limit', gatewayController.rateLimitStats.bind(gatewayController));
router.get('/metrics', gatewayController.gatewayMetrics.bind(gatewayController));
router.get('/routes', gatewayController.routes.bind(gatewayController));

// Dynamic route middleware
const routeMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const route = findRoute(req.path, req.method);

  if (!route) {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: i18nService.t('gateway.route_not_found')
    });
    return;
  }

  // Store route in request for later use
  (req as any).routeConfig = route;

  // Apply rate limiting if configured
  if (route.rateLimit) {
    const limitMiddleware = rateLimitMiddleware.limit(
      route.rateLimit.maxRequests,
      route.rateLimit.windowMs
    );
    limitMiddleware(req, res, (err) => {
      if (err) return next(err);
      next();
    });
  } else {
    next();
  }
};

// Authentication middleware
const authMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const route = (req as any).routeConfig;

  if (route?.authenticated) {
    authProxyMiddleware.authenticate()(req, res, next);
  } else if (route?.optionalAuth) {
    authProxyMiddleware.optionalAuth()(req, res, () => {
      authProxyMiddleware.forwardAuth()(req, res, next);
    });
  } else {
    next();
  }
};

// Proxy middleware
const proxyMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  (res as any).locals.transformed = true;
  proxyEngine.proxyRequest(req, res, next);
};

// Apply middleware chain
router.use(routeMiddleware);
router.use(authMiddleware);
router.use(requestTransformer);
router.use(responseTransformer);
router.use(proxyMiddleware);

export default router;
