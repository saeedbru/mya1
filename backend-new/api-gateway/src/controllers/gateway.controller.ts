import { Request, Response } from 'express';
import { i18nService } from '@shared/i18n/i18n.service';
import serviceDiscovery from '../services/service-discovery';
import circuitBreaker from '../services/circuit-breaker';
import rateLimiter from '../services/rate-limiter';
import { services } from '../config/routes.config';
import { testRedisConnection } from '@shared/database/redis.connection';

class GatewayController {
  async healthCheck(_: Request, res: Response): Promise<void> {
    try {
      const redisHealthy = await testRedisConnection();
      res.json({
        status: redisHealthy ? 'healthy' : 'degraded',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        redis: redisHealthy ? 'connected' : 'disconnected'
      });
    } catch {
      res.json({
        status: 'degraded',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        redis: 'error'
      });
    }
  }

  async servicesStatus(_req: Request, res: Response): Promise<void> {
    const healthStatus = serviceDiscovery.getAllHealthStatus();
    const circuitBreakerStates = circuitBreaker.getAllStates();

    const servicesInfo = services.map(service => {
      const health = healthStatus.find(h => h.serviceName === service.name);
      const breaker = circuitBreakerStates.find(b => b.service === service.name);

      return {
        name: service.name,
        url: service.url,
        enabled: service.enabled,
        health: health?.status || 'unknown',
        responseTime: health?.responseTime || 0,
        circuitBreaker: breaker?.state || 'closed',
        lastCheck: health?.lastCheck || null
      };
    });

    res.json({
      services: servicesInfo,
      total: services.length,
      healthy: servicesInfo.filter(s => s.health === 'healthy').length,
      unhealthy: servicesInfo.filter(s => s.health === 'unhealthy').length
    });
  }

  async circuitBreakerStatus(_req: Request, res: Response): Promise<void> {
    const states = circuitBreaker.getAllStates();

    res.json({
      circuitBreakers: states,
      total: states.length,
      open: states.filter(s => s.state === 'open').length,
      closed: states.filter(s => s.state === 'closed').length,
      halfOpen: states.filter(s => s.state === 'half-open').length
    });
  }

  async resetCircuitBreaker(_req: Request, res: Response): Promise<void> {
    const { service } = _req.params;

    if (service) {
      circuitBreaker.reset(service);
      res.json({
        message: `Circuit breaker for ${service} has been reset`
      });
    } else {
      circuitBreaker.resetAll();
      res.json({
        message: i18nService.t('gateway.circuit_breakers_reset')
      });
    }
  }

  async rateLimitStats(_req: Request, res: Response): Promise<void> {
    const stats = rateLimiter.getStats();

    res.json(stats);
  }

  async gatewayMetrics(_req: Request, res: Response): Promise<void> {
    const healthStatus = serviceDiscovery.getAllHealthStatus();
    const circuitBreakerStates = circuitBreaker.getAllStates();
    const rateLimitStats = rateLimiter.getStats();

    // Calculate average response time
    const avgResponseTime = healthStatus.length > 0
      ? healthStatus.reduce((sum, h) => sum + h.responseTime, 0) / healthStatus.length
      : 0;

    res.json({
      gateway: {
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        version: '1.0.0'
      },
      services: {
        total: services.length,
        healthy: healthStatus.filter(h => h.status === 'healthy').length,
        unhealthy: healthStatus.filter(h => h.status === 'unhealthy').length,
        averageResponseTime: Math.round(avgResponseTime)
      },
      circuitBreakers: {
        total: circuitBreakerStates.length,
        open: circuitBreakerStates.filter(s => s.state === 'open').length,
        closed: circuitBreakerStates.filter(s => s.state === 'closed').length
      },
      rateLimiting: {
        totalKeys: rateLimitStats.totalKeys,
        totalRequests: rateLimitStats.totalRequests,
        highUsageKeys: rateLimitStats.keysWithHighUsage.length
      }
    });
  }

  async routes(_req: Request, res: Response): Promise<void> {
    const { routes } = await import('../config/routes.config');

    res.json({
      total: routes.length,
      routes: routes.map(route => ({
        path: route.path,
        method: route.method,
        targetService: route.targetService,
        authenticated: route.authenticated,
        hasRateLimit: !!route.rateLimit,
        hasCache: !!route.cache
      }))
    });
  }
}

export default new GatewayController();
