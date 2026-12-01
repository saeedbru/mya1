import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'a1-platform-super-secret-jwt-key-change-in-production-2024';
const JWT_ISSUER = 'a1-platform';
const JWT_AUDIENCE: string[] = ['a1-api', 'a1-auth'];

export const authMiddleware = {
  authenticate: () => {
    return (req: Request, res: Response, next: NextFunction): void => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing or invalid authorization header' });
        return;
      }

      const token = authHeader.substring(7);
      try {
        const decoded = jwt.verify(token, JWT_SECRET, {
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE
        } as any) as any;
        (req as any).user = decoded;
        next();
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          res.status(401).json({ error: 'TOKEN_EXPIRED', message: 'Token has expired' });
          return;
        }
        if (error instanceof jwt.JsonWebTokenError) {
          res.status(401).json({ error: 'INVALID_TOKEN', message: 'Invalid or expired token' });
          return;
        }
        res.status(401).json({ error: 'INVALID_TOKEN', message: 'Invalid or expired token' });
      }
    };
  },

  optionalAuth: () => {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        try {
          const decoded = jwt.verify(token, JWT_SECRET, {
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE
          } as any) as any;
          (req as any).user = decoded;
        } catch (error) {
          // Continue without user
        }
      }
      next();
    };
  }
};
