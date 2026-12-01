import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

class AuthMiddleware {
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
}

export default new AuthMiddleware();
