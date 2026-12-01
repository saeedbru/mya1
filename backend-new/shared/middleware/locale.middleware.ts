import { Request, Response, NextFunction } from 'express';
import { i18nService, Locale } from '../i18n/i18n.service';

export const localeMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  const acceptLanguage = req.headers['accept-language'] as string | undefined;
  const userLocale = (req as any).user?.locale as string | undefined;

  const locale = i18nService.resolveLocale(acceptLanguage, userLocale);

  (req as any).locale = locale;

  next();
};

export const getRequestLocale = (req: Request): Locale => {
  return (req as any).locale || 'en';
};
