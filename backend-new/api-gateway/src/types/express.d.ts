declare namespace Express {
  export interface Request {
    requestId?: string;
    user?: {
      userId: string;
      email?: string;
      username?: string;
      role: string;
    };
    rawBody?: Buffer;
  }
}
