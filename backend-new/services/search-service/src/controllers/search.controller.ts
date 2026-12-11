import { Request, Response, NextFunction } from 'express';
import searchService, { CONTENT_TYPES, SEARCH_TYPES, sanitizeSearchFilters } from '../services/search.service';
import searchFilterService from '../services/search-filter.service';
import searchAnalyticsService from '../services/search-analytics.service';
import suggestionService from '../services/search-suggestion.service';
import { SearchQuery, SearchTypeFilter } from '../types/search.types';
import { isUuid } from '../utils/normalize';

const MAX_QUERY_LENGTH = 200;
const STATUS_RE = /^[a-z][a-z_]{0,29}$/;
const RESOURCE_TYPE_RE = /^[a-z0-9][a-z0-9_-]{0,49}$/;

function badRequest(res: Response, message: string): void {
  res.status(400).json({ error: 'BAD_REQUEST', message });
}

function requesterIdOf(req: Request): string | undefined {
  const userId = (req as any).user?.userId;
  return isUuid(userId) ? userId : undefined;
}

function parseType(raw: unknown): SearchTypeFilter | null {
  if (raw === undefined || raw === null || raw === '') return 'all';
  if (typeof raw === 'string' && SEARCH_TYPES.includes(raw as SearchTypeFilter)) {
    return raw as SearchTypeFilter;
  }
  return null;
}

function parsePaging(req: Request): { limit: number; offset: number } | null {
  const rawLimit = parseInt(req.query.limit as string, 10);
  const rawOffset = parseInt(req.query.offset as string, 10);
  if (req.query.limit !== undefined && Number.isNaN(rawLimit)) return null;
  if (req.query.offset !== undefined && Number.isNaN(rawOffset)) return null;
  if (rawLimit > 1000 || rawOffset < 0 || rawOffset > 100000) return null;
  return {
    limit: Math.min(Math.max(rawLimit || 20, 1), 100),
    offset: Math.max(rawOffset || 0, 0)
  };
}

function validateRawFilters(raw: any): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'Invalid filters';
  if (raw.created_after !== undefined && (typeof raw.created_after !== 'string' || Number.isNaN(Date.parse(raw.created_after)))) {
    return 'Invalid created_after filter';
  }
  if (raw.created_before !== undefined && (typeof raw.created_before !== 'string' || Number.isNaN(Date.parse(raw.created_before)))) {
    return 'Invalid created_before filter';
  }
  if (raw.author_id !== undefined && !isUuid(raw.author_id)) {
    return 'Invalid author_id filter';
  }
  if (raw.status !== undefined && (typeof raw.status !== 'string' || !STATUS_RE.test(raw.status))) {
    return 'Invalid status filter';
  }
  const resourceType = raw.resource_type ?? raw.type;
  if (resourceType !== undefined && (typeof resourceType !== 'string' || !RESOURCE_TYPE_RE.test(resourceType))) {
    return 'Invalid resource type filter';
  }
  if (raw.tags !== undefined) {
    if (!Array.isArray(raw.tags) || raw.tags.length > 10 || raw.tags.some((tag: any) => typeof tag !== 'string' || tag.length > 50)) {
      return 'Invalid tags filter';
    }
  }
  return null;
}

function parseFiltersParam(req: Request): { filters: SearchQuery['filters']; error: string | null } {
  const rawFilters = req.query.filters as string | undefined;
  if (!rawFilters) return { filters: {}, error: null };
  let parsed: any;
  try {
    parsed = JSON.parse(rawFilters);
  } catch {
    return { filters: {}, error: 'Invalid filters parameter' };
  }
  const validationError = validateRawFilters(parsed);
  if (validationError) return { filters: {}, error: validationError };
  return { filters: sanitizeSearchFilters(parsed), error: null };
}

function parseQueryText(raw: unknown): string {
  return typeof raw === 'string' ? raw.slice(0, MAX_QUERY_LENGTH) : '';
}

class SearchController {
  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const queryText = parseQueryText(req.query.q);
      if (!queryText.trim()) {
        badRequest(res, 'Query parameter "q" is required');
        return;
      }
      const type = parseType(req.query.type);
      if (!type) {
        badRequest(res, `Invalid type. Allowed values: ${SEARCH_TYPES.join(', ')}`);
        return;
      }
      const paging = parsePaging(req);
      if (!paging) {
        badRequest(res, 'Invalid limit/offset');
        return;
      }
      const { filters, error } = parseFiltersParam(req);
      if (error) {
        badRequest(res, error);
        return;
      }

      const query: SearchQuery = {
        query: queryText,
        type,
        limit: paging.limit,
        offset: paging.offset,
        filters,
        requesterId: requesterIdOf(req)
      };

      const startTime = Date.now();
      const results = await searchService.search(query);
      const responseTime = Date.now() - startTime;

      if (query.requesterId) {
        suggestionService.saveSearch(query.requesterId, query.query, query.type || 'all').catch(() => {});
      }
      searchAnalyticsService.trackSearch(query.query, results.total, responseTime).catch(() => {});

      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  private async searchByType(req: Request, res: Response, next: NextFunction, type: SearchQuery['type']): Promise<void> {
    try {
      const queryText = parseQueryText(req.query.q);
      if (!queryText.trim()) {
        badRequest(res, 'Query parameter "q" is required');
        return;
      }
      const paging = parsePaging(req);
      if (!paging) {
        badRequest(res, 'Invalid limit/offset');
        return;
      }
      const { filters, error } = parseFiltersParam(req);
      if (error) {
        badRequest(res, error);
        return;
      }

      const results = await searchService.search({
        query: queryText,
        type,
        limit: paging.limit,
        offset: paging.offset,
        filters,
        requesterId: requesterIdOf(req)
      });
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.searchByType(req, res, next, 'user');
  }

  async searchProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.searchByType(req, res, next, 'project');
  }

  async searchActivities(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.searchByType(req, res, next, 'activity');
  }

  async searchResources(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.searchByType(req, res, next, 'resource');
  }

  async getSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const queryText = parseQueryText(req.query.q);
      if (!queryText || queryText.trim().length < 2) {
        res.json({ suggestions: [] });
        return;
      }
      const typeParam = parseType(req.query.type);
      if (!typeParam) {
        badRequest(res, `Invalid type. Allowed values: ${SEARCH_TYPES.join(', ')}`);
        return;
      }
      const paging = parsePaging(req);
      if (!paging) {
        badRequest(res, 'Invalid limit');
        return;
      }

      const suggestions = await suggestionService.getSuggestions(
        queryText.trim(),
        typeParam,
        Math.min(paging.limit, 20),
        requesterIdOf(req)
      );
      res.json({ suggestions });
    } catch (error) {
      next(error);
    }
  }

  async getRecentSearches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = requesterIdOf(req);
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const paging = parsePaging(req);
      const limit = paging ? Math.min(paging.limit, 20) : 10;
      const searches = await suggestionService.getRecentSearches(userId, limit);
      res.json({ searches });
    } catch (error) {
      next(error);
    }
  }

  async getPopularSearches(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const paging = parsePaging(req);
      const limit = paging ? Math.min(paging.limit, 20) : 10;
      const requesterId = requesterIdOf(req);
      const candidates = await suggestionService.getPopularSearches(limit * 3);

      const visible: typeof candidates = [];
      for (const candidate of candidates) {
        if (visible.length >= limit) break;
        if (!candidate.text || candidate.text.trim().length < 2) continue;
        const check = await searchService.search({
          query: candidate.text,
          type: 'all',
          limit: 1,
          offset: 0,
          requesterId
        });
        if (check.total > 0) {
          visible.push(candidate);
        }
      }
      res.json({ searches: visible });
    } catch (error) {
      next(error);
    }
  }

  async saveSearch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = requesterIdOf(req);
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const { query, type } = req.body || {};
      if (typeof query !== 'string' || query.trim().length < 2 || query.length > MAX_QUERY_LENGTH) {
        badRequest(res, 'Query must be between 2 and 200 characters');
        return;
      }
      const parsedType = parseType(type);
      if (!parsedType) {
        badRequest(res, `Invalid type. Allowed values: ${SEARCH_TYPES.join(', ')}`);
        return;
      }

      await suggestionService.saveSearch(userId, query.trim(), parsedType);

      res.status(201).json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async getFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const type = parseType(req.query.type);
      if (!type) {
        badRequest(res, `Invalid type. Allowed values: ${SEARCH_TYPES.join(', ')}`);
        return;
      }
      const queryText = parseQueryText(req.query.q);
      const filters = await searchFilterService.getFilters(type, requesterIdOf(req), queryText || undefined);
      res.json(filters);
    } catch (error) {
      next(error);
    }
  }

  async autocomplete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const queryText = parseQueryText(req.query.q);
      if (!queryText || queryText.trim().length < 2) {
        res.json({ suggestions: [] });
        return;
      }
      const paging = parsePaging(req);
      if (!paging) {
        badRequest(res, 'Invalid limit');
        return;
      }

      const results = await searchService.search({
        query: queryText.trim(),
        type: 'all',
        limit: Math.min(paging.limit, 20),
        offset: 0,
        requesterId: requesterIdOf(req)
      });
      const suggestions = results.results.map((result) => ({
        id: result.id,
        type: result.type,
        title: result.title,
        text: result.title,
        description: result.description,
        relevance_score: result.relevance_score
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

export const ALLOWED_CONTENT_TYPES = CONTENT_TYPES;
export default new SearchController();
