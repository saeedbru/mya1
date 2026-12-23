import { Route, Service } from '../types/gateway.types';

export const services: Service[] = [
  {
    name: 'auth-service',
    url: process.env.AUTH_SERVICE_URL || 'http://127.0.0.1:3001',
    healthCheckUrl: process.env.AUTH_SERVICE_URL
      ? `${process.env.AUTH_SERVICE_URL}/health`
      : 'http://127.0.0.1:3001/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['auth', 'security']
  },
  {
    name: 'core-api',
    url: process.env.CORE_API_URL || 'http://127.0.0.1:3002',
    healthCheckUrl: process.env.CORE_API_URL
      ? `${process.env.CORE_API_URL}/health`
      : 'http://127.0.0.1:3002/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['core', 'business']
  },
  {
    name: 'media-service',
    url: process.env.MEDIA_SERVICE_URL || 'http://127.0.0.1:3003',
    healthCheckUrl: process.env.MEDIA_SERVICE_URL
      ? `${process.env.MEDIA_SERVICE_URL}/health`
      : 'http://127.0.0.1:3003/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 30000,
    retryAttempts: 3,
    tags: ['media', 'storage']
  },
  {
    name: 'messaging-service',
    url: process.env.MESSAGING_SERVICE_URL || 'http://127.0.0.1:3004',
    healthCheckUrl: process.env.MESSAGING_SERVICE_URL
      ? `${process.env.MESSAGING_SERVICE_URL}/health`
      : 'http://127.0.0.1:3004/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['messaging', 'real-time']
  },
  {
    name: 'search-service',
    url: process.env.SEARCH_SERVICE_URL || 'http://127.0.0.1:3005',
    healthCheckUrl: process.env.SEARCH_SERVICE_URL
      ? `${process.env.SEARCH_SERVICE_URL}/health`
      : 'http://127.0.0.1:3005/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['search', 'query']
  },
  {
    name: 'notifications-service',
    url: process.env.NOTIFICATIONS_SERVICE_URL || 'http://127.0.0.1:3006',
    healthCheckUrl: process.env.NOTIFICATIONS_SERVICE_URL
      ? `${process.env.NOTIFICATIONS_SERVICE_URL}/health`
      : 'http://127.0.0.1:3006/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['notifications', 'inbox', 'network']
  },
  {
    name: 'network-service',
    url: process.env.NETWORK_SERVICE_URL || 'http://127.0.0.1:3008',
    healthCheckUrl: process.env.NETWORK_SERVICE_URL
      ? `${process.env.NETWORK_SERVICE_URL}/health`
      : 'http://127.0.0.1:3008/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['network', 'follows', 'social']
  }
];

export const routes: Route[] = [
  // Auth Service Routes
  {
    path: '/auth/captcha',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/captcha',
    authenticated: false
  },
  {
    path: '/auth/captcha/verify',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/captcha/verify',
    authenticated: false
  },
  {
    path: '/auth/register',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/register',
    authenticated: false,
    timeout: 30000,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 5
    }
  },
  {
    path: '/auth/register/change-email',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/register/change-email',
    authenticated: false
  },
  {
    path: '/auth/register/pending-email',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/register/pending-email',
    authenticated: false
  },
  {
    path: '/auth/otp/request',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/otp/request',
    authenticated: false,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 5
    }
  },
  {
    path: '/auth/otp/verify',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/otp/verify',
    authenticated: false
  },
  {
    path: '/auth/login',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/login',
    authenticated: false,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 10
    }
  },
  {
    path: '/auth/logout',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/logout',
    authenticated: true
  },
  {
    path: '/auth/refresh',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/refresh',
    authenticated: false
  },
  {
    path: '/auth/me',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/me',
    authenticated: true
  },
  {
    path: '/auth/me/profile',
    method: 'PUT',
    targetService: 'auth-service',
    targetPath: '/auth/profile',
    authenticated: true
  },
  {
    path: '/auth/forgot-password',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/forgot-password',
    authenticated: false
  },
  {
    path: '/auth/reset-password',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/reset-password',
    authenticated: false
  },
  {
    path: '/auth/change-password',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/change-password',
    authenticated: true
  },
  {
    path: '/auth/debug-search',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/debug-search',
    authenticated: false
  },
  {
    path: '/auth/profile',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/profile',
    authenticated: true
  },

  // MFA routes
  {
    path: '/auth/mfa/setup',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/mfa/setup',
    authenticated: true
  },
  {
    path: '/auth/mfa/enable',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/mfa/enable',
    authenticated: true
  },
  {
    path: '/auth/mfa/disable',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/mfa/disable',
    authenticated: true
  },
  {
    path: '/auth/mfa/verify',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/mfa/verify',
    authenticated: true
  },
  {
    path: '/auth/users',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users',
    authenticated: true
  },

  // Admin routes
  {
    path: '/api/v1/admin/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/stats',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/users',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users/:id/profile',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/admin/users/:id/profile',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users/:id/role',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/role',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users/:id',
    method: 'DELETE',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users/:id',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/admin/users/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/users/:id/password',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/password',
    authenticated: true
  },
  {
    path: '/api/v1/admin/login-logs',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/login-logs',
    authenticated: true
  },
  {
    path: '/api/v1/admin/login-logs/:sessionId/revoke',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/admin/login-logs/:sessionId/revoke',
    authenticated: true
  },
  {
    path: '/api/v1/admin/audit-logs',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/audit-logs',
    authenticated: true
  },
  {
    path: '/api/v1/admin/guest-sessions',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/guest-sessions',
    authenticated: true
  },
  {
    path: '/api/v1/admin/sms/send',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/admin/sms/send',
    authenticated: true
  },
  {
    path: '/api/v1/admin/sms/logs',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/sms/logs',
    authenticated: true
  },
  {
    path: '/api/v1/admin/sms/config',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/admin/sms/config',
    authenticated: true
  },
  {
    path: '/api/v1/admin/sms/config',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/admin/sms/config',
    authenticated: true
  },
  {
    path: '/api/v1/admin/email/send',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/admin/email/send',
    authenticated: true
  },
  {
    path: '/api/v1/admin/email/logs',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/admin/email/logs',
    authenticated: true
  },
  {
    path: '/api/v1/admin/email/smtp',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/admin/email/smtp',
    authenticated: true
  },
  {
    path: '/api/v1/admin/email/smtp',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/admin/email/smtp',
    authenticated: true
  },

  // Users routes
  {
    path: '/users',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users',
    authenticated: true
  },
  {
    path: '/users',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users',
    authenticated: true
  },
  {
    path: '/users/create-placeholder',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/create-placeholder',
    authenticated: true
  },
  {
    path: '/users/public',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/public',
    authenticated: false
  },
  {
    path: '/users/search',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/search',
    authenticated: false
  },
  {
    path: '/users/online',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/online',
    authenticated: true
  },
  {
    path: '/users/me',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/me',
    authenticated: true
  },
  {
    path: '/users/me/password',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/change-password',
    authenticated: true
  },
  {
    path: '/users/me/sessions',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/sessions',
    authenticated: true
  },
  {
    path: '/users/me/sessions/:sessionId',
    method: 'DELETE',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/sessions/:sessionId',
    authenticated: true
  },
  {
    path: '/users/me/sessions',
    method: 'DELETE',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/sessions',
    authenticated: true
  },
  {
    path: '/users/me/delete',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/delete',
    authenticated: true
  },
  {
    path: '/users/me/disable',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/disable',
    authenticated: true
  },
  {
    path: '/users/me/notifications',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/notifications',
    authenticated: true
  },
  {
    path: '/users/me/notifications',
    method: 'PUT',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/notifications',
    authenticated: true
  },
  {
    path: '/users/me/privacy',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/privacy',
    authenticated: true
  },
  {
    path: '/users/me/privacy',
    method: 'PUT',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/privacy',
    authenticated: true
  },
  {
    path: '/users/me/assignments',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/assignments',
    authenticated: true
  },
  {
    path: '/users/me/assignments/:id/masking',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/users/me/assignments/:id/masking',
    authenticated: true
  },
  {
    path: '/users/:id',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/users/:id',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id',
    authenticated: true
  },
  {
    path: '/users/:id',
    method: 'DELETE',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id',
    authenticated: true
  },
  {
    path: '/users/:id/role',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/role',
    authenticated: true
  },
  {
    path: '/users/:id/avatar',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/avatar',
    authenticated: true
  },
  {
    path: '/users/:id/avatar',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/avatar',
    authenticated: true
  },
  {
    path: '/users/:id/avatar',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/avatar',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 86400000 // 24 hours
    }
  },
  {
    path: '/users/:id/avatar-thumb',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/avatar-thumb',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 86400000 // 24 hours
    }
  },
  {
    path: '/users/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/cover',
    authenticated: true
  },
  {
    path: '/users/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/cover',
    authenticated: true
  },
  {
    path: '/users/:id/cover',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/cover',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 86400000 // 24 hours
    }
  },
  {
    path: '/users/:id/team',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/team',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/users/:id/team',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/team',
    authenticated: true
  },
  {
    path: '/users/:id/team/:memberId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/users/:id/team/:memberId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/users/:id/legal-memberships',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/legal-memberships',
    authenticated: false
  },
  {
    path: '/users/:id/follow',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/follow',
    authenticated: true
  },
  {
    path: '/users/:id/follow',
    method: 'DELETE',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/follow',
    authenticated: true
  },
  {
    path: '/users/:id/followers',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/followers',
    authenticated: false
  },
  {
    path: '/users/:id/following',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/following',
    authenticated: false
  },
  {
    path: '/users/:id/inbox',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/inbox',
    authenticated: true
  },
  {
    path: '/users/:id/inbox/:messageId',
    method: 'PATCH',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/inbox/:messageId',
    authenticated: true
  },
  {
    path: '/users/:id/inbox',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/inbox',
    authenticated: true
  },

  // Legacy Path Aliases for backward compatibility with old frontend
  {
    path: '/projects',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000 // 5 minutes
    }
  },
  {
    path: '/api/v1/posts/popular',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/popular',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/comments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments',
    authenticated: false
  },
  {
    path: '/projects',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects',
    authenticated: true
  },
  {
    path: '/projects/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/projects/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/projects/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/projects/:id',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/projects/accessible',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/accessible',
    authenticated: true
  },
  {
    path: '/activitys',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activitys',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/activitys/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id',
    authenticated: true
  },
  {
    path: '/activities/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id',
    authenticated: true
  },
  {
    path: '/activitys',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activitys',
    authenticated: true
  },
  {
    path: '/resources',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/resources/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id',
    authenticated: true
  },
  {
    path: '/resources',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources',
    authenticated: true
  },
  {
    path: '/resources/create-temp',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/create-temp',
    authenticated: true
  },
  {
    path: '/posts',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts',
    authenticated: false
  },
  {
    path: '/posts/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id',
    authenticated: false
  },
  {
    path: '/posts',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts',
    authenticated: true
  },
  {
    path: '/posts/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/upload',
    authenticated: true
  },
  {
    path: '/api/home',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/home',
    authenticated: true
  },
  // Legacy public endpoints
  {
    path: '/public/projects',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/public/projects',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/public/activitys',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/public/activities',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/public/resources',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/public/resources',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  // Legacy inbox endpoint
  {
    path: '/inbox/:id/update',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/users/:id/inbox/:messageId',
    authenticated: true
  },

  {
    path: '/api/v1/geocoding/reverse',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/geocoding/reverse',
    authenticated: false
  },
  {
    path: '/api/v1/geocoding/search',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/geocoding/search',
    authenticated: false
  },

  // Core API Routes - Projects
  {
    path: '/api/v1/projects',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000 // 5 minutes
    }
  },
  {
    path: '/api/v1/projects',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true,
    cache: {
      enabled: false,
      ttl: 0
    }
  },
  {
    path: '/api/v1/projects/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/visibility',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/visibility',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/status',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/status',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/team',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/team',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/team/:memberId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/team/:memberId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/team/:memberId/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/team/:memberId/masking',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/album',
    authenticated: true
  },
  {
    path: '/projects/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/album',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/projects/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/cover',
    authenticated: true
  },
  {
    path: '/projects/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/media',
    authenticated: true
  },
  {
    path: '/projects/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/media',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/cover',
    authenticated: true
  },
  {
    path: '/projects/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/documents',
    authenticated: true
  },
  {
    path: '/projects/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/documents',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/documents/:docId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/documents/:docId',
    authenticated: true
  },
  {
    path: '/api/v1/documents',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/documents',
    authenticated: false
  },
  {
    path: '/api/v1/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/documents',
    authenticated: true
  },
  {
    path: '/api/v1/documents/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/documents/:id',
    authenticated: false
  },
  {
    path: '/api/v1/documents/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/documents/:id',
    authenticated: true
  },
  {
    path: '/api/v1/documents/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/documents/:id',
    authenticated: true
  },
  {
    path: '/api/v1/documents/:id/viewers',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/documents/:id/viewers',
    authenticated: true
  },
  {
    path: '/api/v1/documents/:id/viewers/:userId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/documents/:id/viewers/:userId',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/milestones',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/milestones',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/milestones/:mid',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/milestones/:mid',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/milestones/:mid',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/milestones/:mid',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/tasks',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/tasks',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/tasks/:tid',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/tasks/:tid',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/tasks/:tid',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/tasks/:tid',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/tasks/:tid/conversation',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/tasks/:tid/conversation',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/schedule/tasks/:tid/conversation',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/schedule/tasks/:tid/conversation',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/acl',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/acl',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/assignment',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/assignment',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/like',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/like',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/comment',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comment',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/comments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comments',
    authenticated: false
  },
  {
    path: '/api/v1/projects/:id/share',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/share',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/share/internal',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/share/internal',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/transfer-ownership',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/transfer-ownership',
    authenticated: true
  },

  // Core API Routes - Activities
  {
    path: '/api/v1/activities',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/activities',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/activities/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/visibility',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/visibility',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/status',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/status',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:projectId/activities',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:projectId/activities',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/activities/:id/documents',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/documents/:docId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents/:docId',
    authenticated: true
  },
  {
    path: '/activities/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents',
    authenticated: true
  },
  {
    path: '/activities/:id/documents',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents',
    authenticated: false
  },
  {
    path: '/activities/:id/documents/:docId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/documents/:docId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/milestones',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/milestones',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/milestones/:mid',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/milestones/:mid',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/milestones/:mid',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/milestones/:mid',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/tasks',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/tasks',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/tasks/:tid',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/tasks/:tid',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/tasks/:tid',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/tasks/:tid',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/tasks/:tid/conversation',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/tasks/:tid/conversation',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/schedule/tasks/:tid/conversation',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/schedule/tasks/:tid/conversation',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/acl',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/acl',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/assignment',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignment',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/like',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/like',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/comment',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comment',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/comments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comments',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/share',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/share',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/share/internal',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/share/internal',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/views',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/views',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/album/:imageUrl/cover',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album/:imageUrl/cover',
    authenticated: true
  },
  {
    path: '/activities/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album',
    authenticated: true
  },
  {
    path: '/activities/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/activities/:id/album/:imageUrl/cover',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/album/:imageUrl/cover',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/media',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/cover',
    authenticated: true
  },
  {
    path: '/activities/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/media',
    authenticated: true
  },
  {
    path: '/activities/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/cover',
    authenticated: true
  },
  {
    path: '/activities/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/transfer-coordinator',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/transfer-coordinator',
    authenticated: true
  },

  // Core API Routes - Resources
  {
    path: '/api/v1/resources',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/resources',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources',
    authenticated: true
  },
  {
    path: '/api/v1/resources/create-temp',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/create-temp',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/resources/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/visibility',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/visibility',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/status',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/status',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:projectId/resources',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:projectId/resources',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/activities/:activityId/resources',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:activityId/resources',
    authenticated: true,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/resources/:id/documents',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/documents',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/documents',
    authenticated: true
  },
  {
    path: '/resources/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/documents',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/documents/:docId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/documents/:docId',
    authenticated: true
  },
  {
    path: '/resources/:id/documents/:docId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/documents/:docId',
    authenticated: true
  },
  {
    path: '/api/v1/users/:id/documents',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/documents',
    authenticated: true
  },
  {
    path: '/api/v1/users/:id/documents',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/documents',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/album',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/images/:filename',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/:filename',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/images/:filename',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/:filename',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/images/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/upload',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/media',
    authenticated: true
  },
  {
    path: '/resources/:id/media',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/media',
    authenticated: true
  },
  {
    path: '/resources/:id/album',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/album',
    authenticated: true
  },
  {
    path: '/resources/:id/album/:imageUrl',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/album/:imageUrl',
    authenticated: true
  },
  {
    path: '/resources/:id/images/:filename',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/:filename',
    authenticated: true
  },
  {
    path: '/resources/:id/images/:filename',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/:filename',
    authenticated: true
  },
  {
    path: '/resources/:id/images/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images/upload',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/users',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/users',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/users/:userId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/users/:userId',
    authenticated: true
  },
  {
    path: '/resources/:id/users/:userId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/users/:userId',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/cover',
    authenticated: true
  },
  {
    path: '/resources/:id/cover',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/cover',
    authenticated: true
  },
  {
    path: '/resources/:id/cover',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/cover',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/acl',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/acl',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/assignment',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/assignment',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/like',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/like',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/comment',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comment',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/comments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comments',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/share',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/share',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/share/internal',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/share/internal',
    authenticated: true
  },
  // Core API Routes - Posts
  {
    path: '/api/v1/posts',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts',
    authenticated: false
  },
  {
    path: '/api/v1/posts',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts',
    authenticated: true
  },
  {
    path: '/api/v1/posts/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/upload',
    authenticated: true
  },
  {
    path: '/api/v1/posts/my-posts',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/my-posts',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/versions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/versions',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/comments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments',
    authenticated: false
  },
  {
    path: '/api/v1/posts/:id/comments',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/like',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/like',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/comment',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comment',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/share',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/share',
    authenticated: true
  },
  {
    // Comment interactions
    path: '/api/v1/comments/:id/like',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/comments/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/comments/:id/like',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/comments/:id/like',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/projects/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/projects/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/activities/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/activities/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/resources/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/resources/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/posts/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/posts/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/comments/:commentId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/comments/:commentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/comments/:commentId',
    authenticated: true
  },
  {
    path: '/api/v1/comments/:id',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/comments/:id',
    authenticated: true
  },
  {
    path: '/api/v1/comments/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/comments/:id',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/bookmark',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/bookmark',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/bookmark',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/bookmark',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/bookmark',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/bookmark',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/bookmark',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/bookmark',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/bookmark',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/bookmark',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/bookmark',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/bookmark',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/bookmark',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/bookmark',
    authenticated: true
  },

  {
    path: '/settings/masking',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/masking',
    authenticated: false
  },
  {
    path: '/settings/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/masking',
    authenticated: true
  },
  {
    path: '/users/me/settings',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/settings',
    authenticated: true
  },
  {
    path: '/users/me/settings',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/settings',
    authenticated: true
  },
  {
    path: '/users/me/settings/:key',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/settings/:key',
    authenticated: true
  },
  {
    path: '/users/me/plan',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/plan',
    authenticated: true
  },
  {
    path: '/plans',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/plans',
    authenticated: false
  },
  {
    path: '/users/upgrade',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/users/upgrade',
    authenticated: true
  },
  {
    path: '/settings/logo',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/logo',
    authenticated: false
  },
  {
    path: '/settings/logo',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/logo',
    authenticated: true
  },
  {
    path: '/settings/logo',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/logo',
    authenticated: true
  },

  // Media Service Routes
  {
    path: '/upload',
    method: 'POST',
    targetService: 'media-service',
    targetPath: '/upload',
    authenticated: true,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 20
    }
  },
  {
    path: '/upload/document',
    method: 'POST',
    targetService: 'media-service',
    targetPath: '/upload/document',
    authenticated: true,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 20
    }
  },
  {
    path: '/media/upload',
    method: 'POST',
    targetService: 'media-service',
    targetPath: '/upload',
    authenticated: true,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 20
    }
  },
  {
    path: '/media/:id',
    method: 'GET',
    targetService: 'media-service',
    targetPath: '/media/:id',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 86400000 // 24 hours
    }
  },
  {
    path: '/media/*',
    method: 'GET',
    targetService: 'media-service',
    targetPath: '/media/*',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 86400000 // 24 hours
    }
  },

  // Messaging Service Routes
  {
    path: '/messaging/conversations/direct',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/direct',
    authenticated: true
  },
  {
    path: '/messaging/conversations',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations',
    authenticated: true
  },
  {
    path: '/messaging/conversations',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:id',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:id',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:id',
    method: 'PUT',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:id',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:id/participants',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:id/participants',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:id/participants',
    method: 'DELETE',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:id/participants',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:id',
    method: 'DELETE',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:id',
    authenticated: true
  },
  {
    path: '/messaging/messages',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:conversationId/messages',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:conversationId/messages',
    authenticated: true
  },
  {
    path: '/messaging/messages/:id',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/:id',
    authenticated: true
  },
  {
    path: '/messaging/messages/:id',
    method: 'PUT',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/:id',
    authenticated: true
  },
  {
    path: '/messaging/messages/:id',
    method: 'DELETE',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/:id',
    authenticated: true
  },
  {
    path: '/messaging/messages/:id/read',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/:id/read',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:conversationId/read',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:conversationId/read',
    authenticated: true
  },
  {
    path: '/messaging/conversations/:conversationId/unread',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/conversations/:conversationId/unread',
    authenticated: true
  },
  {
    path: '/messaging/messages/:id/attachments',
    method: 'POST',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/:id/attachments',
    authenticated: true
  },
  {
    path: '/messaging/messages/search',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/search',
    authenticated: true
  },
  {
    path: '/messaging/messages/history',
    method: 'GET',
    targetService: 'messaging-service',
    targetPath: '/messaging/messages/history',
    authenticated: true
  },

  // Search Service Routes
  {
    path: '/search',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/users',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/users',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/projects',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/projects',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/activities',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/activities',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/resources',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/resources',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/autocomplete',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/autocomplete',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/popular',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/popular',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/recent',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/recent',
    authenticated: true
  },
  {
    path: '/search/recent',
    method: 'POST',
    targetService: 'search-service',
    targetPath: '/search/recent',
    authenticated: true
  },
  {
    path: '/search/filters',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/filters',
    authenticated: false,
    optionalAuth: true
  },

  // Ads Public Routes
  {
    path: '/ads/active',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/active',
    authenticated: false
  },
  {
    path: '/api/v1/ads/active',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/active',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/ads/targeting-context',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/targeting-context',
    authenticated: true
  },
  {
    path: '/api/v1/ads/targeting-context',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/targeting-context',
    authenticated: true
  },
  {
    path: '/api/v1/ads/targeting-profile',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/targeting-profile',
    authenticated: true
  },
  {
    path: '/api/v1/ads/targeting-profile',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/targeting-profile',
    authenticated: true
  },
  {
    path: '/ads/:id/views',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/views',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/api/v1/ads/:id/views',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/views',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/ads/:id/clicks',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/clicks',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/api/v1/ads/:id/events',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/events',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/ads/:id/events',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/events',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/api/v1/ads/:id/clicks',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id/clicks',
    authenticated: false,
    rateLimit: { windowMs: 60000, maxRequests: 60 }
  },
  {
    path: '/ads/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id',
    authenticated: false
  },
  {
    path: '/api/v1/ads/:id',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/:id',
    authenticated: false
  },
  {
    path: '/slideshow/active',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/slideshow/active',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },
  {
    path: '/api/v1/slideshow/active',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/slideshow/active',
    authenticated: false,
    cache: {
      enabled: true,
      ttl: 300000
    }
  },

  // Ads Admin Routes
  {
    path: '/admin/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/stats',
    authenticated: true
  },
  {
    path: '/api/v1/admin/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/stats',
    authenticated: true
  },
  {
    path: '/admin/ads',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads/report',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/report',
    authenticated: true
  },
  {
    path: '/admin/ads/report',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/report',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads',
    authenticated: true
  },
  {
    path: '/admin/ads',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads',
    authenticated: true
  },
  {
    path: '/admin/ads/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/:id',
    authenticated: true
  },
  {
    path: '/admin/ads/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/:id',
    authenticated: true
  },
  {
    path: '/admin/ads/reorder',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/reorder',
    authenticated: true
  },
  {
    path: '/api/v1/admin/ads/reorder',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/ads/reorder',
    authenticated: true
  },
  {
    path: '/admin/slideshow',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow',
    authenticated: true
  },
  {
    path: '/api/v1/admin/slideshow',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow',
    authenticated: true
  },
  {
    path: '/admin/slideshow',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow',
    authenticated: true
  },
  {
    path: '/api/v1/admin/slideshow',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow',
    authenticated: true
  },
  {
    path: '/admin/slideshow/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/slideshow/:id',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/:id',
    authenticated: true
  },
  {
    path: '/admin/slideshow/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/:id',
    authenticated: true
  },
  {
    path: '/api/v1/admin/slideshow/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/:id',
    authenticated: true
  },
  {
    path: '/admin/slideshow/reorder',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/reorder',
    authenticated: true
  },
  {
    path: '/api/v1/admin/slideshow/reorder',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/admin/slideshow/reorder',
    authenticated: true
  },
  {
    path: '/ads/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/upload',
    authenticated: true
  },
  {
    path: '/api/v1/ads/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/ads/upload',
    authenticated: true
  },
  {
    path: '/slideshow/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/slideshow/upload',
    authenticated: true
  },
  {
    path: '/api/v1/slideshow/upload',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/slideshow/upload',
    authenticated: true
  },

  // Notifications Service Routes
  {
    path: '/inbox',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox',
    authenticated: true
  },
  {
    path: '/inbox/:id',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/:id',
    authenticated: true
  },
  {
    path: '/inbox',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox',
    authenticated: true
  },
  {
    path: '/inbox/:id',
    method: 'PATCH',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/:id',
    authenticated: true
  },
  {
    path: '/inbox/:id',
    method: 'DELETE',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/:id',
    authenticated: true
  },
  {
    path: '/inbox/:id/read',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/:id/read',
    authenticated: true
  },
  {
    path: '/inbox/read-all',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/read-all',
    authenticated: true
  },
  {
    path: '/inbox/unread-count',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/unread-count',
    authenticated: true
  },
  {
    path: '/inbox/stats',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/inbox/stats',
    authenticated: true
  },
  {
    path: '/push/vapid-public-key',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/push/vapid-public-key',
    authenticated: true
  },
  {
    path: '/push/subscriptions',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/push/subscriptions',
    authenticated: true
  },
  {
    path: '/push/subscriptions',
    method: 'DELETE',
    targetService: 'notifications-service',
    targetPath: '/notifications/push/subscriptions',
    authenticated: true
  },
  {
    path: '/network/follow',
    method: 'POST',
    targetService: 'notifications-service',
    targetPath: '/notifications/network/follow',
    authenticated: true
  },
  {
    path: '/network/follow/:userId',
    method: 'DELETE',
    targetService: 'notifications-service',
    targetPath: '/notifications/network/follow/:userId',
    authenticated: true
  },
  {
    path: '/network/followers',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/network/followers',
    authenticated: true
  },
  {
    path: '/network/following',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/network/following',
    authenticated: true
  },
  {
    path: '/network/suggestions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/network/suggestions',
    authenticated: true
  },
  {
    path: '/network/:userId/profile',
    method: 'GET',
    targetService: 'notifications-service',
    targetPath: '/notifications/network/:userId/profile',
    authenticated: false
  },
  {
    path: '/network/check/:userId',
    method: 'GET',
    targetService: 'network-service',
    targetPath: '/network/check/:userId',
    authenticated: false
  },
  {
    path: '/network/profile/:userId',
    method: 'GET',
    targetService: 'network-service',
    targetPath: '/network/profile/:userId',
    authenticated: false
  },

  {
    path: '/users/:id/following/check',
    method: 'GET',
    targetService: 'auth-service',
    targetPath: '/auth/users/:id/following/check',
    authenticated: false
  },

  // Core API - Settings Routes
  {
    path: '/settings',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/settings',
    authenticated: false
  },
  {
    path: '/settings/:key',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/:key',
    authenticated: false
  },
  {
    path: '/settings/:key',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/settings/:key',
    authenticated: true
  },
  {
    path: '/users/:id/settings',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/settings',
    authenticated: true
  },
  {
    path: '/users/:id/settings',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/settings',
    authenticated: true
  },

  // Core API - Activities Additional Routes
  {
    path: '/api/v1/activities/:id/complete',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/complete',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/start',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/start',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/pause',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/pause',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/assignees',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignees',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/assignees/:assigneeId',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignees/:assigneeId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/assignees/:assigneeId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignees/:assigneeId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/assignments',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignments',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/assignments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignments',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/assignments/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/assignments/masking',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/attachments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/attachments',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/attachments',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/attachments',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/attachments/:attachmentId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/attachments/:attachmentId',
    authenticated: true
  },
  {
    path: '/api/v1/activities/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/stats',
    authenticated: false
  },
  {
    path: '/api/v1/activities/search',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/search',
    authenticated: false
  },
  {
    path: '/api/v1/activities/:id/duplicate',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/duplicate',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/time-log',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/time-log',
    authenticated: true
  },
  {
    path: '/api/v1/activities/:id/time-logs',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/activities/:id/time-logs',
    authenticated: false
  },

  // Core API - Projects Additional Routes
  {
    path: '/api/v1/projects/:id/invite',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/invite',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/accept-invite/:inviteToken',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/accept-invite/:inviteToken',
    authenticated: false
  },
  {
    path: '/api/v1/projects/:id/settings',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/settings',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/settings',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/settings',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/stats',
    authenticated: false
  },
  {
    path: '/api/v1/projects/:id/search',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/search',
    authenticated: false
  },
  {
    path: '/api/v1/projects/:id/duplicate',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/duplicate',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/archive',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/archive',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/unarchive',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/unarchive',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/leave',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/leave',
    authenticated: true
  },
  {
    path: '/api/v1/projects/:id/views',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/projects/:id/views',
    authenticated: true
  },

  // Core API - Resources Additional Routes
  {
    path: '/api/v1/resources/:id/download',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/download',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/view',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/view',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/share/:userId',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/share/:userId',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/shared',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/shared',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/stats',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/search',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/search',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/duplicate',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/duplicate',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/versions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/versions',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/versions/:version/restore',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/versions/:version/restore',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/permissions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/permissions',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/teams',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/teams',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/team/:memberId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/resources/:id/team/:memberId',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/team/:memberId',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/transfer-provider',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/transfer-provider',
    authenticated: true
  },
  {
    path: '/resources/:id/transfer-provider',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/transfer-provider',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/team/:memberId/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/team/:memberId/masking',
    authenticated: true
  },
  {
    path: '/resources/:id/team/:memberId/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/team/:memberId/masking',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/assignments/masking',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/assignments/masking',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/assignments',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/assignments',
    authenticated: false
  },
  {
    path: '/api/v1/resources/:id/images',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/images',
    authenticated: false
  },

  // Core API - Resource Marketplace Routes
  {
    path: '/api/v1/resources/:id/list',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/list',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/listing',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/listing',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/listing',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/listing',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/available-items/sell',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/available-items/sell',
    authenticated: true
  },
  {
    path: '/api/v1/resources/transactions',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/transactions',
    authenticated: true
  },
  {
    path: '/api/v1/resources/transactions/:id',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/transactions/:id',
    authenticated: true
  },
  {
    path: '/api/v1/resources/transactions/:id',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/transactions/:id',
    authenticated: true
  },
  {
    path: '/api/v1/resources/:id/transactions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/resources/:id/transactions',
    authenticated: true
  },
  {
    path: '/api/v1/marketplace/listings',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/marketplace/listings',
    authenticated: false
  },
  {
    path: '/api/v1/marketplace/listings/:id/featured',
    method: 'PATCH',
    targetService: 'core-api',
    targetPath: '/api/v1/marketplace/listings/:id/featured',
    authenticated: true
  },
  {
    path: '/api/v1/users/me/transactions',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/transactions',
    authenticated: true
  },
  {
    path: '/api/v1/users/me/bookmarks',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/me/bookmarks',
    authenticated: true
  },

  // Core API - Posts Additional Routes
  {
    path: '/api/v1/posts/:id/pin',
    method: 'POST',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/pin',
    authenticated: true
  },
  {
    path: '/api/v1/posts/:id/pin',
    method: 'DELETE',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/:id/pin',
    authenticated: true
  },
  {
    path: '/api/v1/posts/search',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/search',
    authenticated: false
  },
  {
    path: '/api/v1/posts/stats',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/posts/stats',
    authenticated: false
  },

  // Core API - Users Additional Routes
  {
    path: '/api/v1/users/:id/masked',
    method: 'GET',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/masked',
    authenticated: false
  },
  {
    path: '/api/v1/users/:id/masking',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/masking',
    authenticated: true
  },
  {
    path: '/api/v1/users/:id/display-name',
    method: 'PUT',
    targetService: 'core-api',
    targetPath: '/api/v1/users/:id/display-name',
    authenticated: true
  },

  // Search Service Routes
  {
    path: '/search/suggestions',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/suggestions',
    authenticated: false,
    optionalAuth: true
  },
  {
    path: '/search/analytics',
    method: 'GET',
    targetService: 'search-service',
    targetPath: '/search/analytics',
    authenticated: true
  },

  // Notifications Service - Home Notification Routes
  {
    path: '/api/home/notifications/:id/read',
    method: 'PUT',
    targetService: 'notifications-service',
    targetPath: '/inbox/:id/read',
    authenticated: true
  },
  {
    path: '/api/home/notifications/read-all',
    method: 'PUT',
    targetService: 'notifications-service',
    targetPath: '/inbox/read-all',
    authenticated: true
  },
];

export function findRoute(path: string, method: string): Route | null {
  return routes.find(route => {
    // Check method
    if (route.method !== method) return false;

    // Check path (support wildcards)
    const routePath = route.path.replace(/:\w+/g, '[^/]+').replace('*', '.*');
    const regex = new RegExp(`^${routePath}$`);
    return regex.test(path);
  }) || null;
}

/**
 * Extract named path params from a matched route pattern.
 * e.g. pattern `/api/v1/projects/:id` + path `/api/v1/projects/abc` â†’ { id: 'abc' }
 */
export function extractPathParams(routePath: string, actualPath: string): Record<string, string> {
  const paramNames: string[] = [];
  const pattern = routePath
    .replace(/:(\w+)/g, (_match, name: string) => {
      paramNames.push(name);
      return '([^/]+)';
    })
    .replace(/\*/g, '(.*)');

  const regex = new RegExp(`^${pattern}$`);
  const match = actualPath.match(regex);
  if (!match) {
    return {};
  }

  const params: Record<string, string> = {};
  paramNames.forEach((name, index) => {
    params[name] = match[index + 1];
  });
  return params;
}

export function getRoutesByService(serviceName: string): Route[] {
  return routes.filter(route => route.targetService === serviceName);
}















