import { Request, Response, NextFunction } from 'express';
import searchService from '../services/search.service';
import searchFilterService from '../services/search-filter.service';
import searchAnalyticsService from '../services/search-analytics.service';
import suggestionService from '../services/search-suggestion.service';
import { SearchQuery } from '../types/search.types';

class SearchController {
  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query: SearchQuery = {
        query: req.query.q as string || '',
        type: (req.query.type as any) || 'all',
        limit: Math.min(parseInt(req.query.limit as string) || 50, 100),
        offset: parseInt(req.query.offset as string) || 0,
        filters: req.query.filters ? JSON.parse(req.query.filters as string) : {}
      };

      if (!query.query) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'Query parameter "q" is required' });
        return;
      }

      const userId = (req as any).user?.userId;
      if (userId) {
        query.requesterId = userId;
      }

      const startTime = Date.now();
      const results = await searchService.search(query);
      const responseTime = Date.now() - startTime;

      if (userId) {
        suggestionService.saveSearch(userId, query.query, query.type || 'all').catch(() => {});
      }
      searchAnalyticsService.trackSearch(query.query, results.total, responseTime).catch(() => {});

      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      const userId = (req as any).user?.userId;

      const results = await searchService.search({ query, type: 'user', limit, offset, requesterId: userId });
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async searchProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = parseInt(req.query.offset as string) || 0;

      const results = await searchService.search({ query, type: 'project', limit, offset });
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async searchActivities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = parseInt(req.query.offset as string) || 0;

      const results = await searchService.search({ query, type: 'activity', limit, offset });
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async searchResources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = parseInt(req.query.offset as string) || 0;

      const results = await searchService.search({ query, type: 'resource', limit, offset });
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async getSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const type = req.query.type as string | undefined;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!query || query.length < 2) {
        res.json({ suggestions: [] });
        return;
      }

      const suggestions = await suggestionService.getSuggestions(query, type, limit);
      res.json({ suggestions });
    } catch (error) {
      next(error);
    }
  }

  async getRecentSearches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 10;
      const searches = await suggestionService.getRecentSearches(userId, limit);
      res.json({ searches });
    } catch (error) {
      next(error);
    }
  }

  async getPopularSearches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const searches = await suggestionService.getPopularSearches(limit);
      res.json({ searches });
    } catch (error) {
      next(error);
    }
  }

  async saveSearch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { query, type } = req.body;

      if (!query || query.trim().length < 2) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'Query must be at least 2 characters' });
        return;
      }

      if (userId) {
        await suggestionService.saveSearch(userId, query, type || 'all');
      }

      res.status(201).json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const type = req.query.type as string || 'all';
      const filters = await searchFilterService.getFilters(type);
      res.json(filters);
    } catch (error) {
      next(error);
    }
  }

  async autocomplete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.query.q as string || '';
      const limit = Math.min(parseInt(req.query.limit as string) || 10, 20);

      if (!query || query.trim().length < 2) {
        res.json({ suggestions: [] });
        return;
      }

      const results = await searchService.search({ query: query.trim(), type: 'all', limit, offset: 0 });
      const suggestions = results.results.map((result) => ({
        id: result.id,
        type: result.type,
        title: result.title,
        description: result.description,
        relevance_score: result.relevance_score,
      }));

      res.json({ suggestions });
    } catch (error) {
      next(error);
    }
  }

  async getAnalytics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const analytics = await searchAnalyticsService.getAnalytics();
      res.json(analytics);
    } catch (error) {
      next(error);
    }
  }
}

export default new SearchController();
