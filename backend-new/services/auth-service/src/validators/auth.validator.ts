import Joi from 'joi';

export const registerSchema = Joi.object({
  email: Joi.string().email().optional().allow('', null).messages({
    'string.email': 'Please provide a valid email address'
  }),
  phone: Joi.string().pattern(/^\+[1-9]\d{7,14}$/).optional().messages({
    'string.pattern.base': 'Invalid phone number format'
  }),
  password: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base': 'Password must contain uppercase, lowercase, and number',
      'any.required': 'Password is required'
    }),
  username: Joi.string().alphanum().min(3).max(30).optional().messages({
    'string.alphanum': 'Username must contain only alphanumeric characters',
    'string.min': 'Username must be at least 3 characters long',
    'string.max': 'Username must not exceed 30 characters'
  }),
  name: Joi.string().min(2).max(100).optional().messages({
    'string.min': 'Name must be at least 2 characters long',
    'string.max': 'Name must not exceed 100 characters'
  }),
  companyName: Joi.string().min(2).max(255).optional().messages({
    'string.min': 'Company name must be at least 2 characters long',
    'string.max': 'Company name must not exceed 255 characters'
  }),
  firstName: Joi.string().min(1).max(50).optional(),
  lastName: Joi.string().min(1).max(50).optional(),
  locale: Joi.string().valid('fa', 'en').optional(),
  type: Joi.string().valid('individual', 'legal').default('individual').messages({
    'any.only': 'Type must be either individual or legal'
  }),
  role: Joi.string().optional(),
  captchaId: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA is required' }),
  captchaCode: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA code is required' })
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
  'object.emailOrIranPhone': 'Email is required unless an Iranian mobile number is provided',
  'object.emailRequiredForNonIranianPhone': 'Email is required when using a non-Iranian phone number'
});

export const changePendingEmailSchema = Joi.object({
  email: Joi.string().email().required(),
  newEmail: Joi.string().email().required(),
  password: Joi.string().required(),
  locale: Joi.string().valid('fa', 'en').optional()
});

export const requestPendingEmailSchema = Joi.object({
  phone: Joi.string().pattern(/^\+98\d{10,13}$/).required(),
  email: Joi.string().email().required(),
  locale: Joi.string().valid('fa', 'en').optional()
});

// Frontend (and legacy a1-backend) send { user, password } where user may be
// email, username, or phone. Also accept { email, password } for newer clients.
export const loginSchema = Joi.object({
  user: Joi.string().trim().min(1).optional().messages({
    'string.min': 'User identifier is required'
  }),
  email: Joi.string().trim().min(1).optional().allow('', null).messages({
    'string.min': 'Email is required'
  }),
  password: Joi.string().required().messages({
    'any.required': 'Password is required'
  }),
  mfaToken: Joi.string().length(6).optional().messages({
    'string.length': 'MFA token must be 6 digits'
  }),
  captchaId: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA is required' }),
  captchaCode: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA code is required' })
}).or('user', 'email').messages({
  'object.missing': 'Email, username or phone is required'
});

export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().optional(),
  refresh_token: Joi.string().optional()
}).or('refreshToken', 'refresh_token').messages({
  'object.missing': 'Refresh token is required'
});

export const mfaVerifySchema = Joi.object({
  token: Joi.string().length(6).required().messages({
    'string.length': 'MFA token must be 6 digits',
    'any.required': 'MFA token is required'
  })
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().optional().allow('', null).messages({
    'string.email': 'Please provide a valid email address'
  }),
  phone: Joi.string().optional().allow('', null),
  captchaId: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA is required' }),
  captchaCode: process.env.NODE_ENV === 'development' ? Joi.string().optional() : Joi.string().required().messages({ 'any.required': 'CAPTCHA code is required' })
}).custom((value, helpers) => {
  const hasEmail = Boolean(String(value.email || '').trim());
  const hasPhone = Boolean(String(value.phone || '').trim());
  if (!hasEmail && !hasPhone) return helpers.error('object.missing');
  const phone = String(value.phone || '').trim();
  const isIranian = phone.startsWith('+98');
  if (hasPhone && !isIranian && !hasEmail) return helpers.error('object.emailRequiredForNonIranian');
  return value;
}).messages({
  'object.missing': 'Email or phone is required',
  'object.emailRequiredForNonIranian': 'Email is required for non-Iranian phone numbers'
});
