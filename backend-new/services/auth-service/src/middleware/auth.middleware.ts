import { Request, Response, NextFunction } from 'express';
import jwtService from '../services/jwt.service';
import SessionService from '../services/session.service';
import { getDatabase } from '@shared/database/connection';

class AuthMiddleware {
  private sessionService: SessionService;

  constructor() {
    const db = getDatabase();
    this.sessionService = new SessionService(db);
  }

  private getToken(req: Request): string | null {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader) {
      return null;
    }
    return authHeader.toString().replace('Bearer ', '');
  }

  authenticate() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = this.getToken(req);

        if (!token) {
          res.status(401).json({
            error: 'MISSING_AUTH',
            message: 'Authorization header required'
          });
          return;
        }

        const payload = jwtService.verifyToken(token);

        if (payload.type !== 'access') {
          res.status(401).json({
            error: 'INVALID_TOKEN_TYPE',
            message: 'Access token required'
          });
          return;
        }

        const crypto = await import('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const session = await this.sessionService.getSessionByTokenHash(tokenHash);

        if (!session) {
          res.status(401).json({
            error: 'INVALID_SESSION',
            message: 'Session not found or expired'
          });
          return;
        }

        await this.sessionService.updateLastUsed(session.id);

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

  optionalAuthenticate() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      const token = this.getToken(req);
      if (!token) {
        next();
        return;
      }
      try {
        const payload = jwtService.verifyToken(token);
        if (payload.type !== 'access') {
          next();
          return;
        }
        const crypto = await import('crypto');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const session = await this.sessionService.getSessionByTokenHash(tokenHash);
        if (!session) {
          next();
          return;
        }
        await this.sessionService.updateLastUsed(session.id);
        req.user = {
          userId: payload.userId,
          email: payload.email,
          username: payload.username,
          role: payload.role
        };
      } catch {
        // Optional authentication must not turn public user lists into auth failures.
      }
      next();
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

  optionalAuth() {
    return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
      try {
        const token = this.getToken(req);
        if (!token) {
          next();
          return;
        }

        const payload = jwtService.verifyToken(token);

        if (payload.type === 'access') {
          req.user = {
            userId: payload.userId,
            email: payload.email,
            role: payload.role
          };
        }

        next();
      } catch (error) {
        next();
      }
    };
  }
}

export default new AuthMiddleware();
