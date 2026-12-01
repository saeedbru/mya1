import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { i18nService } from '../i18n/i18n.service';

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const locale = (req as any).locale || 'en';
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: i18nService.t('error.validation_failed', locale),
        errors
      });
      return;
    }

    req.body = value;
    next();
  };
};

export const validateQuery = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const locale = (req as any).locale || 'en';
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: i18nService.t('error.query_validation_failed', locale),
        errors
      });
      return;
    }

    req.query = value;
    next();
  };
};

export const validateParams = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const locale = (req as any).locale || 'en';
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: i18nService.t('error.param_validation_failed', locale),
        errors
      });
      return;
    }

    req.params = value;
    next();
  };
};
