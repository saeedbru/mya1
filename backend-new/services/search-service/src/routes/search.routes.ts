import { Router } from 'express';
import searchController from '../controllers/search.controller';
import { authenticate, optionalAuth, requireAdmin } from '../middleware/auth.middleware';

const router = Router();

router.use(optionalAuth());

router.get('/', searchController.search.bind(searchController));

router.get('/users', searchController.searchUsers.bind(searchController));
router.get('/projects', searchController.searchProjects.bind(searchController));
router.get('/activities', searchController.searchActivities.bind(searchController));
router.get('/resources', searchController.searchResources.bind(searchController));

router.get('/suggestions', searchController.getSuggestions.bind(searchController));
router.get('/autocomplete', searchController.autocomplete.bind(searchController));
router.get('/popular', searchController.getPopularSearches.bind(searchController));
router.get('/filters', searchController.getFilters.bind(searchController));

router.get('/recent', authenticate(), searchController.getRecentSearches.bind(searchController));
router.post('/recent', authenticate(), searchController.saveSearch.bind(searchController));

router.get('/analytics', authenticate(), requireAdmin(), searchController.getAnalytics.bind(searchController));

export default router;
