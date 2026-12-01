import { Request, Response, NextFunction } from 'express';

const httpsEnforcementMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  if (process.env.NODE_ENV === 'production') {
    const xForwardedProto = req.headers['x-forwarded-proto'];
    const isInternalHost = req.hostname === 'localhost' || req.hostname === '127.0.0.1';
    if (!isInternalHost && xForwardedProto !== 'https' && xForwardedProto !== 'https,http') {
      return res.redirect(`https://${req.hostname}${req.url}`);
    }
  }
  next();
};

export default httpsEnforcementMiddleware;
