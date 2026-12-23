import { Router } from 'express';
import authController from '../controllers/auth.controller';
import authMiddleware from '../middleware/auth.middleware';
import { validate } from '@shared/middleware/validation.middleware';
import {
  getRegisterSchema,
  getChangePendingEmailSchema,
  getRequestPendingEmailSchema,
  getLoginSchema,
  getRefreshTokenSchema,
  getMfaVerifySchema,
  getForgotPasswordSchema
} from '../validators/auth.validator';
import { requireCaptcha } from '../middleware/captcha.middleware';
import captchaRoutes from './captcha.routes';

const router = Router();

router.use('/', captchaRoutes);

const localeValidate = (getSchema: (locale: string) => any) => (req: any, res: any, next: any) => {
  const locale = req.locale || 'en';
  return validate(getSchema(locale))(req, res, next);
};

// Public routes
router.post('/register', localeValidate(getRegisterSchema), requireCaptcha(), authController.register.bind(authController));
router.post('/register/change-email', localeValidate(getChangePendingEmailSchema), authController.changePendingEmail.bind(authController));
router.post('/register/pending-email', localeValidate(getRequestPendingEmailSchema), authController.requestPendingEmail.bind(authController));
router.post('/login', localeValidate(getLoginSchema), requireCaptcha(), authController.login.bind(authController));
router.post('/refresh', localeValidate(getRefreshTokenSchema), authController.refreshToken.bind(authController));
router.post('/forgot-password', localeValidate(getForgotPasswordSchema), requireCaptcha(), authController.forgotPassword.bind(authController));
router.post('/reset-password', authController.resetPassword.bind(authController));
router.post('/otp/request', authController.otpRequest.bind(authController));
router.post('/otp/verify', authController.otpVerify.bind(authController));
router.get('/debug-search', authController.debugSearch.bind(authController));
router.post('/users/create-placeholder', authController.createPlaceholderUser.bind(authController));

// Protected routes
router.post('/logout', authMiddleware.authenticate(), authController.logout.bind(authController));
router.get('/me', authMiddleware.authenticate(), authController.getCurrentUser.bind(authController));
router.patch('/profile', authMiddleware.authenticate(), authController.updateProfile.bind(authController));
router.put('/profile', authMiddleware.authenticate(), authController.updateProfile.bind(authController));
router.post('/change-password', authMiddleware.authenticate(), authController.changePassword.bind(authController));
router.get('/admin/users', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getAdminUsers.bind(authController));
router.patch('/admin/users/:id', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.updateUser.bind(authController));
router.patch('/admin/users/:id/profile', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.updateProfile.bind(authController));
router.get('/users', authMiddleware.authenticate(), authController.getUsers.bind(authController));
router.get('/users/public', authMiddleware.optionalAuthenticate(), authController.getPublicUsers.bind(authController));
router.get('/users/search', authMiddleware.optionalAuthenticate(), authController.searchUsers.bind(authController));
router.get('/users/:id/followers', authController.getFollowers.bind(authController));
router.get('/users/:id/following', authController.getFollowing.bind(authController));
router.post('/users/:id/follow', authMiddleware.authenticate(), authController.followUser.bind(authController));
router.delete('/users/:id/follow', authMiddleware.authenticate(), authController.unfollowUser.bind(authController));
router.post('/users/:id/inbox', authMiddleware.authenticate(), authController.addInboxMessage.bind(authController));
router.patch('/users/:id/inbox/:messageId', authMiddleware.authenticate(), authController.updateInboxMessage.bind(authController));
router.get('/users/:id/inbox', authMiddleware.authenticate(), authController.getInbox.bind(authController));
router.get('/users/:id', authMiddleware.optionalAuthenticate(), authController.getUserById.bind(authController));
router.patch('/users/:id', authMiddleware.authenticate(), authController.updateUser.bind(authController));
router.delete('/users/:id', authMiddleware.authenticate(), authController.deleteUser.bind(authController));
router.patch('/users/:id/role', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.updateUserRole.bind(authController));
router.post('/users/:id/password', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.resetUserPassword.bind(authController));
router.post('/users', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.createUser.bind(authController));
router.get('/admin/login-logs', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getLoginLogs.bind(authController));
router.post('/admin/login-logs/:sessionId/revoke', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.revokeLoginLogSession.bind(authController));
router.get('/admin/audit-logs', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getAuditLogs.bind(authController));
router.get('/admin/guest-sessions', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getGuestSessions.bind(authController));
router.post('/admin/sms/send', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.adminSendSms.bind(authController));
router.get('/admin/sms/logs', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getAdminSmsLogs.bind(authController));
router.get('/admin/sms/config', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.getSmsConfig.bind(authController));
router.post('/admin/sms/config', authMiddleware.authenticate(), authMiddleware.requireRole('admin'), authController.setSmsConfig.bind(authController));
router.get('/users/me/assignments', authMiddleware.authenticate(), authController.getMyAssignments.bind(authController));
router.get('/users/me/sessions', authMiddleware.authenticate(), authController.getSessions.bind(authController));
router.delete('/users/me/sessions/:sessionId', authMiddleware.authenticate(), authController.revokeSession.bind(authController));
router.delete('/users/me/sessions', authMiddleware.authenticate(), authController.revokeAllSessions.bind(authController));
router.post('/users/me/disable', authMiddleware.authenticate(), authController.disableAccount.bind(authController));
router.post('/users/me/delete', authMiddleware.authenticate(), authController.deleteAccount.bind(authController));
router.get('/users/me/notifications', authMiddleware.authenticate(), authController.getNotificationPreferences.bind(authController));
router.put('/users/me/notifications', authMiddleware.authenticate(), authController.updateNotificationPreferences.bind(authController));
router.get('/users/me/privacy', authMiddleware.authenticate(), authController.getPrivacySettings.bind(authController));
router.put('/users/me/privacy', authMiddleware.authenticate(), authController.updatePrivacySettings.bind(authController));
router.get('/users/:id/following/check', authController.isFollowing.bind(authController));

// MFA routes
router.post('/mfa/setup', authMiddleware.authenticate(), authController.setupMFA.bind(authController));
router.post('/mfa/enable', authMiddleware.authenticate(), localeValidate(getMfaVerifySchema), authController.enableMFA.bind(authController));
router.post('/mfa/disable', authMiddleware.authenticate(), localeValidate(getMfaVerifySchema), authController.disableMFA.bind(authController));
router.post('/mfa/verify', authMiddleware.authenticate(), localeValidate(getMfaVerifySchema), authController.verifyMFA.bind(authController));

export default router;
