import { Request, Response, NextFunction } from 'express';
import { verifyCaptcha } from '../services/captcha.service';

export function requireCaptcha() {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Skip CAPTCHA validation in development environment
    if (process.env.NODE_ENV === 'development') {
      return next();
    }

    try {
      const { captchaId, captchaCode } = req.body || {};
      const result = await verifyCaptcha(captchaId, captchaCode);
      if (!result.ok) {
        res.status(400).json({ error: 'INVALID_CAPTCHA', message: result.message });
        return;
      }
      next();
    } catch (error) {
      console.error('CAPTCHA middleware error:', error);
      res.status(500).json({ error: 'CAPTCHA_ERROR', message: 'CAPTCHA validation failed' });
    }
  };
}
