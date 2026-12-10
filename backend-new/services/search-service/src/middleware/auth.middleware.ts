import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { isUuid } from '../utils/normalize';

declare module 'express' {
  interface Request {
    user?: {
      userId: string;
      email?: string;
      username?: string;
      role?: string;
    };
    requestId?: string;
  }
}

function getSecret(): string | null {
  return process.env.JWT_SECRET || null;
}

function verifyToken(token: string): any | null {
  const secret = getSecret();
  if (!secret) return null;
  try {
    return jwt.verify(token, secret, {
      issuer: 'a1-platform',
      audience: ['a1-api', 'a1-auth']
    });
  } catch {
    return null;
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader) return null;
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  return raw.replace(/^Bearer\s+/i, '').trim() || null;
}

function attachUser(req: Request, payload: any): boolean {
  if (!payload || payload.type !== 'access') return false;
  const userId = payload.userId || payload.sub;
  if (!isUuid(userId)) return false;
  req.user = {
    userId,
    email: payload.email,
    username: payload.username,
    role: payload.role
  };
  return true;
}

export function optionalAuth() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const token = extractToken(req);
      if (!token) {
        next();
        return;
      }
      const payload = verifyToken(token);
      if (payload) {
        attachUser(req, payload);
      }
      next();
    } catch {
      next();
    }
  };
}

export function authenticate() {
  return (req: Request, res: Response, next: NextFunction): void => {
    const token = extractToken(req);
    if (!token) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'No token provided' });
      return;
    }
    const payload = verifyToken(token);
    if (!payload || !attachUser(req, payload)) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid token' });
      return;
    }
    next();
  };
}

export function requireAdmin() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }
    if ((req.user.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
      return;
    }
    next();
  };
}
