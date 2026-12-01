import { Router } from 'express';
import searchController from '../controllers/search.controller';

const router = Router();

// General search endpoint
router.get('/', searchController.search.bind(searchController));

// Type-specific search endpoints
router.get('/users', searchController.searchUsers.bind(searchController));
router.get('/projects', searchController.searchProjects.bind(searchController));
router.get('/activities', searchController.searchActivities.bind(searchController));
router.get('/resources', searchController.searchResources.bind(searchController));

// Suggestions and autocomplete
router.get('/suggestions', searchController.getSuggestions.bind(searchController));
router.get('/autocomplete', searchController.autocomplete.bind(searchController));
router.get('/recent', searchController.getRecentSearches.bind(searchController));
router.get('/popular', searchController.getPopularSearches.bind(searchController));
router.post('/recent', searchController.saveSearch.bind(searchController));

// Filters
router.get('/filters', searchController.getFilters.bind(searchController));

// Analytics (admin only in production)
router.get('/analytics', searchController.getAnalytics.bind(searchController));

export default router;
