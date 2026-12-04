import { Request, Response, NextFunction } from 'express';

const httpsEnforcementMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  // HTTPS enforcement is opt-in. The edge (nginx) is responsible for TLS and
  // http→https redirects, so internal service-to-service traffic (which has no
  // x-forwarded-proto) must never be redirected. Enable only when the edge
  // explicitly sets FORCE_HTTPS=true and reports plain HTTP.
  if (process.env.NODE_ENV === 'production' && process.env.FORCE_HTTPS === 'true') {
    const xForwardedProto = req.headers['x-forwarded-proto'];
    if (xForwardedProto === 'http') {
      return res.redirect(301, `https://${req.hostname}${req.originalUrl}`);
    }
  }
  next();
};

export default httpsEnforcementMiddleware;
