import { Request, Response, NextFunction } from 'express';
import * as jwt from 'jsonwebtoken';

class AuthProxyMiddleware {
  private getSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    return secret;
  }

  private verifyToken(token: string): any {
    try {
      return jwt.verify(token, this.getSecret(), {
        issuer: 'a1-platform',
        audience: ['a1-api', 'a1-auth']
      });
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('TOKEN_EXPIRED');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('INVALID_TOKEN');
      }
      throw error;
    }
  }

  private isValidUUID(value: any): boolean {
    if (typeof value !== 'string') return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(value);
  }

  private extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader) {
      return null;
    }
    return authHeader.toString().replace('Bearer ', '');
  }

  authenticate() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = this.extractToken(req);

        if (!token) {
          res.status(401).json({
            error: 'MISSING_AUTH',
            message: 'Authorization header required'
          });
          return;
        }

        const payload = this.verifyToken(token);

        if (payload.type !== 'access') {
          res.status(401).json({
            error: 'INVALID_TOKEN_TYPE',
            message: 'Access token required'
          });
          return;
        }

        if (!this.isValidUUID(payload.userId)) {
          res.status(401).json({
            error: 'INVALID_TOKEN',
            message: 'Invalid token'
          });
          return;
        }

        // Attach user to request
        req.user = {
          userId: payload.userId,
          email: payload.email,
          username: payload.username,
          role: payload.role
        };

        next();
      } catch (error) {
        if (error instanceof Error) {
          if (error.message === 'TOKEN_EXPIRED') {
            res.status(401).json({
              error: 'TOKEN_EXPIRED',
              message: 'Token has expired'
            });
            return;
          }
          if (error.message === 'INVALID_TOKEN') {
            res.status(401).json({
              error: 'INVALID_TOKEN',
              message: 'Invalid token'
            });
            return;
          }
        }

        res.status(401).json({
          error: 'AUTHENTICATION_ERROR',
          message: 'Authentication failed'
        });
      }
    };
  }

  optionalAuth() {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = this.extractToken(req);

        if (!token) {
          next();
          return;
        }

        const payload = this.verifyToken(token);

        if (payload.type === 'access' && this.isValidUUID(payload.userId)) {
          req.user = {
            userId: payload.userId,
            email: payload.email,
            username: payload.username,
            role: payload.role
          };
        }

        next();
      } catch (error) {
        // Ignore authentication errors for optional auth
        next();
      }
    };
  }

  requireRole(...allowedRoles: string[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const userRole = req.user.role.toLowerCase();
      const hasRole = allowedRoles.some(role => role.toLowerCase() === userRole);

      if (!hasRole) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Insufficient permissions'
        });
        return;
      }

      next();
    };
  }

  requireAdmin() {
    return this.requireRole('admin');
  }

  // Forward authentication headers to downstream services
  forwardAuth() {
    return (req: Request, _res: Response, next: NextFunction): void => {
      // Ensure user info is attached to request
      if (req.user) {
        // Headers will be forwarded in the proxy request
        req.headers['X-User-Id'] = req.user.userId;
        req.headers['X-User-Email'] = req.user.email;
        req.headers['X-User-Role'] = req.user.role;
      }
      next();
    };
  }

  // Extract user info from headers (for downstream services)
  extractUser() {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const userId = req.headers['x-user-id'] as string;
      const email = req.headers['x-user-email'] as string | undefined;
      const role = req.headers['x-user-role'] as string;

      if (userId && role) {
        req.user = {
          userId,
          email: email || undefined,
          username: (req.headers['x-user-username'] as string) || undefined,
          role
        };
      }

      next();
    };
  }
}

export default new AuthProxyMiddleware();
