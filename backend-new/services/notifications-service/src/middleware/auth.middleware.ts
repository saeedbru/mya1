import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

declare module 'express' {
  interface Request {
    user?: {
      userId: string;
      email?: string;
      username?: string;
      role: string;
    };
    requestId?: string;
  }
}

class AuthMiddleware {
  private getSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return 'A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024';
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

  authenticate() {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const authHeader = req.headers.authorization || req.headers.Authorization;

        if (!authHeader) {
          res.status(401).json({
            error: 'MISSING_AUTH',
            message: 'Authorization header required'
          });
          return;
        }

        const token = typeof authHeader === 'string'
          ? authHeader.replace('Bearer ', '')
          : authHeader[0].replace('Bearer ', '');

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
        const authHeader = req.headers.authorization || req.headers.Authorization;

        if (!authHeader) {
          next();
          return;
        }

        const token = typeof authHeader === 'string'
          ? authHeader.replace('Bearer ', '')
          : authHeader[0].replace('Bearer ', '');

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
        next();
      }
    };
  }
}

export default new AuthMiddleware();
