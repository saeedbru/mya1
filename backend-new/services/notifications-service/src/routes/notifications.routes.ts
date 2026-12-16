import { Router } from 'express';
import notificationsController from '../controllers/notifications.controller';
import authMiddleware from '../middleware/auth.middleware';

const router = Router();

router.use(authMiddleware.authenticate());

router.get('/health', notificationsController.getHealth.bind(notificationsController));

router.get('/inbox', notificationsController.getInbox.bind(notificationsController));
router.post('/inbox', notificationsController.createInboxItem.bind(notificationsController));
router.post('/inbox/read-all', notificationsController.markAllAsRead.bind(notificationsController));
router.put('/inbox/read-all', notificationsController.markAllAsRead.bind(notificationsController));
router.get('/inbox/unread-count', notificationsController.getUnreadCount.bind(notificationsController));
router.get('/inbox/stats', notificationsController.getInboxStats.bind(notificationsController));
router.post('/inbox/cleanup', notificationsController.cleanupStaleItems.bind(notificationsController));
router.get('/inbox/:id', notificationsController.getInboxItem.bind(notificationsController));
router.patch('/inbox/:id', notificationsController.updateInboxItem.bind(notificationsController));
router.delete('/inbox/:id', notificationsController.deleteInboxItem.bind(notificationsController));
router.post('/inbox/:id/read', notificationsController.markAsRead.bind(notificationsController));
router.put('/inbox/:id/read', notificationsController.markAsRead.bind(notificationsController));

router.get('/push/vapid-public-key', notificationsController.getPushPublicKey.bind(notificationsController));
router.post('/push/subscriptions', notificationsController.subscribePush.bind(notificationsController));
router.delete('/push/subscriptions', notificationsController.unsubscribePush.bind(notificationsController));
router.post('/network/follow', notificationsController.followUser.bind(notificationsController));
router.delete('/network/follow/:userId', notificationsController.unfollowUser.bind(notificationsController));
router.get('/network/followers', notificationsController.getFollowers.bind(notificationsController));
router.get('/network/following', notificationsController.getFollowing.bind(notificationsController));
router.get('/network/suggestions', notificationsController.getSuggestions.bind(notificationsController));
router.get('/network/:userId/profile', notificationsController.getUserProfile.bind(notificationsController));
router.post('/admin/email/send', notificationsController.adminSendEmail.bind(notificationsController));
router.get('/admin/email/logs', notificationsController.getAdminEmailLogs.bind(notificationsController));
router.get('/admin/email/smtp', notificationsController.getSmtpConfig.bind(notificationsController));
router.post('/admin/email/smtp', notificationsController.setSmtpConfig.bind(notificationsController));

export default router;
