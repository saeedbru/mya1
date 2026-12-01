import 'express';

declare module 'express' {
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
