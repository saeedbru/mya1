import { Router } from 'express';
import messagingController from '../controllers/messaging.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate());

router.post('/conversations', messagingController.createConversation.bind(messagingController));
router.get('/conversations', messagingController.getConversations.bind(messagingController));
router.get('/conversations/:id', messagingController.getConversation.bind(messagingController));
router.get('/conversations/:id/participants', messagingController.getConversationWithParticipants.bind(messagingController));
router.put('/conversations/:id', messagingController.updateConversation.bind(messagingController));
router.post('/conversations/:id/participants', messagingController.addParticipant.bind(messagingController));
router.delete('/conversations/:id/participants', messagingController.removeParticipant.bind(messagingController));
router.delete('/conversations/:id', messagingController.deleteConversation.bind(messagingController));
router.post('/conversations/direct', messagingController.getOrCreateDirectConversation.bind(messagingController));
router.get('/conversations/search', messagingController.searchConversations.bind(messagingController));

export default router;
