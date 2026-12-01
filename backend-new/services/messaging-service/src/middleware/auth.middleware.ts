import { Request, Response, NextFunction } from 'express';

// Simple JWT verification middleware
export function authenticate() {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'No token provided' });
      return;
    }
    
    const token = authHeader.replace('Bearer ', '');
    
    try {
      // For now, just decode the token (in production, verify with proper JWT library)
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      (req as any).user = { userId: payload.userId || payload.sub };
      next();
    } catch (error) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid token' });
    }
  };
}
