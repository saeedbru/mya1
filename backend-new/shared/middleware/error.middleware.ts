import { Request, Response, NextFunction } from 'express';
import { i18nService, Locale } from '../i18n/i18n.service';

export class AppError extends Error {
  statusCode: number;
  errorType: string;
  isOperational: boolean;

  constructor(message: string, statusCode: number, errorType: string, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.errorType = errorType;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

const translateMessage = (message: string, locale: string): string => {
  const lowerMessage = message.toLowerCase().replace(/\s+/g, '_');
  try {
    return i18nService.t(`error.${lowerMessage}`, locale as Locale) || message;
  } catch {
    return message;
  }
};

export const errorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('Error:', {
    message: error.message,
    stack: error.stack,
    requestId: req.requestId
  });

  const locale = (req as any).locale || 'en';

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.errorType,
      message: translateMessage(error.message, locale),
      requestId: req.requestId
    });
    return;
  }

  if (error instanceof Error && error.message.includes('duplicate key')) {
    res.status(409).json({
      error: 'DUPLICATE_ENTRY',
      message: i18nService.t('error.duplicate_entry', locale),
      requestId: req.requestId
    });
    return;
  }

  if (error instanceof Error && error.message.includes('foreign key')) {
    res.status(400).json({
      error: 'FOREIGN_KEY_VIOLATION',
      message: i18nService.t('error.foreign_key_violation', locale),
      requestId: req.requestId
    });
    return;
  }

  if (
    error instanceof Error &&
    (error.message.includes('check constraint') ||
      error.message.includes('value too long for type') ||
      error.message.includes('violates check constraint'))
  ) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: i18nService.t('error.validation_failed', locale),
      requestId: req.requestId
    });
    return;
  }

  if (error instanceof Error && error.message.includes('jwt')) {
    res.status(401).json({
      error: 'AUTHENTICATION_ERROR',
      message: i18nService.t('error.authentication_failed', locale),
      requestId: req.requestId
    });
    return;
  }

  if (error instanceof Error && error.message.includes('validation')) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: i18nService.t('error.validation_failed', locale),
      requestId: req.requestId
    });
    return;
  }

  if (
    error instanceof Error &&
    (error.message.includes('Unexpected token') ||
      error.message.includes('JSON') ||
      error.message.includes('parse') ||
      (error as any).type === 'entity.parse.failed')
  ) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: i18nService.t('error.validation_failed', locale),
      requestId: req.requestId
    });
    return;
  }

  if (
    error instanceof Error &&
    (error.message.includes('Payload too large') ||
      error.message.includes('payload too large') ||
      (error as any).status === 413 ||
      (error as any).statusCode === 413)
  ) {
    res.status(413).json({
      error: 'PAYLOAD_TOO_LARGE',
      message: i18nService.t('error.payload_too_large', locale),
      requestId: req.requestId
    });
    return;
  }

  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: i18nService.t('error.internal_server_error', locale),
    requestId: req.requestId
  });
};

export const notFoundHandler = (req: Request, res: Response): void => {
  const locale = (req as any).locale || 'en';
  res.status(404).json({
    error: 'NOT_FOUND',
    message: i18nService.t('error.endpoint_not_found', locale),
    requestId: req.requestId
  });
};
