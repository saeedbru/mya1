import { Router } from 'express';
import messagingController from '../controllers/messaging.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate());

router.post('/messages', messagingController.createMessage.bind(messagingController));
router.get('/conversations/:conversationId/messages', messagingController.getMessages.bind(messagingController));
router.get('/messages/:id', messagingController.getMessage.bind(messagingController));
router.put('/messages/:id', messagingController.updateMessage.bind(messagingController));
router.delete('/messages/:id', messagingController.deleteMessage.bind(messagingController));
router.post('/messages/:id/read', messagingController.markAsRead.bind(messagingController));
router.post('/conversations/:conversationId/read', messagingController.markConversationAsRead.bind(messagingController));
router.get('/conversations/:conversationId/unread', messagingController.getUnreadCount.bind(messagingController));
router.post('/messages/:id/attachments', messagingController.uploadAttachment.bind(messagingController));
router.get('/messages/search', messagingController.searchMessages.bind(messagingController));
router.get('/messages/history', messagingController.getMessageHistory.bind(messagingController));

export default router;
