import { Request, Response, NextFunction } from 'express';
import rateLimiter from '../services/rate-limiter';

class RateLimitMiddleware {
  private static getIdentifier(req: Request): string {
    // Try to get user ID from authenticated request
    if (req.user?.userId) {
      return `user:${req.user.userId}`;
    }

    // Fall back to IP address
    const ip = req.ip || 
               req.connection.remoteAddress || 
               req.socket.remoteAddress || 
               (req.connection as any).socket?.remoteAddress ||
               'unknown';
    
    return `ip:${ip}`;
  }

  private static getRoute(req: Request): string {
    return `${req.method}:${req.path}`;
  }

  static limit(maxRequests: number = 100, windowMs: number = 60000) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const identifier = this.getIdentifier(req);
      const route = this.getRoute(req);

      const info = rateLimiter.checkLimit(identifier, maxRequests, windowMs, route);

      // Set rate limit headers
      res.setHeader('X-RateLimit-Limit', info.limit.toString());
      res.setHeader('X-RateLimit-Remaining', info.remaining.toString());
      res.setHeader('X-RateLimit-Reset', info.reset.getTime().toString());

      if (info.remaining === 0) {
        res.status(429).json({
          error: 'TOO_MANY_REQUESTS',
          message: 'Rate limit exceeded',
          retryAfter: Math.ceil((info.reset.getTime() - Date.now()) / 1000)
        });
        return;
      }

      next();
    };
  }

  static strictLimit(maxRequests: number = 10, windowMs: number = 60000) {
    return this.limit(maxRequests, windowMs);
  }

  static authLimit(maxRequests: number = 5, windowMs: number = 60000) {
    return this.limit(maxRequests, windowMs);
  }

  static apiLimit(maxRequests: number = 1000, windowMs: number = 3600000) {
    return this.limit(maxRequests, windowMs);
  }
}

export default RateLimitMiddleware;
