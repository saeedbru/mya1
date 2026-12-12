import Joi from 'joi';
import { i18nService } from '@shared/i18n/i18n.service';

const t = (key: string, locale: string) => i18nService.t(key, locale as any);

const isDev = process.env.NODE_ENV === 'development';

const captchaSchema = (locale: string) => ({
  captchaId: isDev ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': t('auth.captcha_required', locale) }),
  captchaCode: isDev ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': t('auth.captcha_code_required', locale) })
});

const createRegisterSchema = (locale: string) => Joi.object({
  email: Joi.string().email().optional().allow('', null).messages({
    'string.email': t('auth.email_invalid', locale)
  }),
  phone: Joi.string().pattern(/^\+[1-9]\d{7,14}$/).optional().messages({
    'string.pattern.base': t('auth.phone_invalid', locale)
  }),
  password: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .required()
    .messages({
      'string.min': t('auth.password_min', locale),
      'string.pattern.base': t('auth.password_complexity', locale),
      'any.required': t('auth.password_required', locale)
    }),
  username: Joi.string().alphanum().min(3).max(30).optional().messages({
    'string.alphanum': t('auth.username_alphanum', locale),
    'string.min': t('auth.username_min', locale),
    'string.max': t('auth.username_max', locale)
  }),
  name: Joi.string().min(2).max(100).optional().messages({
    'string.min': t('auth.name_min', locale),
    'string.max': t('auth.name_max', locale)
  }),
  companyName: Joi.string().min(2).max(255).optional().messages({
    'string.min': t('auth.company_name_min', locale),
    'string.max': t('auth.company_name_max', locale)
  }),
  firstName: Joi.string().min(1).max(50).optional(),
  lastName: Joi.string().min(1).max(50).optional(),
  locale: Joi.string().valid('fa', 'en').optional(),
  type: Joi.string().valid('individual', 'legal').default('individual').messages({
    'any.only': t('auth.type_invalid', locale)
  }),
  role: Joi.string().optional(),
  ...captchaSchema(locale)
}).custom((value, helpers) => {
  const hasEmail = Boolean(value.email);
  const hasPhone = typeof value.phone === 'string' && value.phone.trim().length > 0;
  const hasIranianPhone = hasPhone && value.phone.startsWith('+98');
  if (!hasEmail && !hasIranianPhone) {
    if (hasPhone) return helpers.error('object.emailRequiredForNonIranianPhone');
    return helpers.error('object.emailOrIranPhone');
  }
  return value;
}).messages({
  'object.emailOrIranPhone': t('auth.email_or_iran_phone_required', locale),
  'object.emailRequiredForNonIranianPhone': t('auth.email_required_for_non_iranian_phone', locale)
});

export const registerSchema = createRegisterSchema('fa');

export const getRegisterSchema = (locale: string) => createRegisterSchema(locale);

const createLoginSchema = (locale: string) => Joi.object({
  user: Joi.string().trim().min(1).optional().messages({
    'string.min': t('auth.user_identifier_required', locale)
  }),
  email: Joi.string().trim().min(1).optional().allow('', null).messages({
    'string.min': t('auth.email_required', locale)
  }),
  password: Joi.string().required().messages({
    'any.required': t('auth.password_required', locale)
  }),
  mfaToken: Joi.string().length(6).optional().messages({
    'string.length': t('auth.mfa_token_length', locale)
  }),
  ...captchaSchema(locale)
}).or('user', 'email').messages({
  'object.missing': t('auth.email_username_phone_required', locale)
});

export const loginSchema = createLoginSchema('fa');

export const getLoginSchema = (locale: string) => createLoginSchema(locale);

const createRefreshTokenSchema = (locale: string) => Joi.object({
  refreshToken: Joi.string().optional(),
  refresh_token: Joi.string().optional()
}).or('refreshToken', 'refresh_token').messages({
  'object.missing': t('auth.refresh_token_required', locale)
});

export const refreshTokenSchema = createRefreshTokenSchema('fa');

export const getRefreshTokenSchema = (locale: string) => createRefreshTokenSchema(locale);

const createMfaVerifySchema = (locale: string) => Joi.object({
  token: Joi.string().length(6).required().messages({
    'string.length': t('auth.mfa_token_length', locale),
    'any.required': t('auth.mfa_token_required', locale)
  })
});

export const mfaVerifySchema = createMfaVerifySchema('fa');

export const getMfaVerifySchema = (locale: string) => createMfaVerifySchema(locale);

const createForgotPasswordSchema = (locale: string) => Joi.object({
  email: Joi.string().email().optional().allow('', null).messages({
    'string.email': t('auth.email_invalid', locale)
  }),
  phone: Joi.string().optional().allow('', null),
  ...captchaSchema(locale)
}).custom((value, helpers) => {
  const hasEmail = Boolean(String(value.email || '').trim());
  const hasPhone = Boolean(String(value.phone || '').trim());
  if (!hasEmail && !hasPhone) return helpers.error('object.missing');
  const phone = String(value.phone || '').trim();
  const isIranian = phone.startsWith('+98');
  if (hasPhone && !isIranian && !hasEmail) return helpers.error('object.emailRequiredForNonIranian');
  return value;
}).messages({
  'object.missing': t('auth.email_or_phone_required', locale),
  'object.emailRequiredForNonIranian': t('auth.email_required_for_non_iranian_phone', locale)
});

export const forgotPasswordSchema = createForgotPasswordSchema('fa');

export const getForgotPasswordSchema = (locale: string) => createForgotPasswordSchema(locale);

const createChangePendingEmailSchema = (locale: string) => Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': t('auth.email_invalid', locale),
    'any.required': t('auth.email_required', locale)
  }),
  newEmail: Joi.string().email().required().messages({
    'string.email': t('auth.email_invalid', locale),
    'any.required': t('auth.email_required', locale)
  }),
  password: Joi.string().required().messages({
    'any.required': t('auth.password_required', locale)
  }),
  locale: Joi.string().valid('fa', 'en').optional()
});

export const changePendingEmailSchema = createChangePendingEmailSchema('fa');

export const getChangePendingEmailSchema = (locale: string) => createChangePendingEmailSchema(locale);

const createRequestPendingEmailSchema = (locale: string) => Joi.object({
  phone: Joi.string().pattern(/^\+98\d{10,13}$/).required().messages({
    'string.pattern.base': t('auth.phone_invalid', locale),
    'any.required': t('auth.phone_required', locale)
  }),
  email: Joi.string().email().required().messages({
    'string.email': t('auth.email_invalid', locale),
    'any.required': t('auth.email_required', locale)
  }),
  locale: Joi.string().valid('fa', 'en').optional()
});

export const requestPendingEmailSchema = createRequestPendingEmailSchema('fa');

export const getRequestPendingEmailSchema = (locale: string) => createRequestPendingEmailSchema(locale);
