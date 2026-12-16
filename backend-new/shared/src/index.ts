// Database connection
export { getDatabase, closeDatabase } from '../database/connection';
export { testRedisConnection, getRedis, closeRedis } from '../database/redis.connection';

// Middleware
export { validate, validateQuery, validateParams } from '../middleware/validation.middleware';
export { errorHandler, notFoundHandler, AppError } from '../middleware/error.middleware';
export { default as securityHeadersMiddleware } from '../middleware/security-headers.middleware';
export { default as httpsEnforcementMiddleware } from '../middleware/https-enforcement.middleware';
export { default as xssSanitizationMiddleware } from '../middleware/xss-sanitization.middleware';
export { localeMiddleware, getRequestLocale } from '../middleware/locale.middleware';

// i18n
export { i18nService, type Locale } from '../i18n/i18n.service';

// Services
export { default as aiAssistantService } from '../services/ai-assistant.service';
export { default as assignmentService } from '../services/assignment.service';
export { default as inboxService } from '../services/inbox.service';
export { default as maskingService } from '../services/masking.service';
export { default as passwordService } from '../services/password.service';
export { default as permissionService } from '../services/permission.service';
export * from '../services/email-template.service';
export * from '../services/email.service';
export * from '../services/date-formatter.service';
export * from '../services/notification-queue.service';
export * from '../services/sms.service';
export * from '../services/push.service';

// Types
export * from './types/common.types';
