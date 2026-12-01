import 'express';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: {
        userId: string;
        email?: string;
        username?: string;
        role: string;
      };
    }
  }
}
