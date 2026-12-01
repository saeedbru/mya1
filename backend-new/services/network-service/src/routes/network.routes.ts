import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '@shared/middleware/validation.middleware';
import networkController from '../controllers/network.controller';
import { followUserSchema } from '../validators/network.validator';

const router = Router();

// Follow routes
router.post('/follow', authMiddleware.authenticate(), validate(followUserSchema), networkController.followUser.bind(networkController));
router.delete('/follow/:userId', authMiddleware.authenticate(), networkController.unfollowUser.bind(networkController));
router.get('/followers', authMiddleware.authenticate(), networkController.getFollowers.bind(networkController));
router.get('/following', authMiddleware.authenticate(), networkController.getFollowing.bind(networkController));
router.get('/followers/:userId', networkController.getFollowers.bind(networkController));
router.get('/following/:userId', networkController.getFollowing.bind(networkController));
router.get('/suggestions', authMiddleware.authenticate(), networkController.getSuggestions.bind(networkController));
router.get('/check/:userId', authMiddleware.optionalAuth(), networkController.isFollowing.bind(networkController));

// Profile routes
router.get('/profile/:userId', networkController.getProfile.bind(networkController));

export default router;
