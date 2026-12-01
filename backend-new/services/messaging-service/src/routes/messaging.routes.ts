import { Router } from 'express';
import conversationRoutes from './conversation.routes';
import messageRoutes from './message.routes';

const router = Router();

router.use(conversationRoutes);
router.use(messageRoutes);

export default router;
