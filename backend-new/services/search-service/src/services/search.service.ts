import { Pool } from 'pg';
import { SearchResult, SearchQuery, SearchResponse, SearchSuggestion, SearchFilters } from '../types/search.types';
import searchCacheService from '../cache/search.cache';

let pool: Pool | null = null;

function getDatabase(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 5000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000
    });
  }
  return pool;
}

class SearchService {
  async search(query: SearchQuery): Promise<SearchResponse> {
    const startTime = Date.now();
    const db = getDatabase();
    const { query: searchQuery, type = 'all', limit = 50, offset = 0, filters = {}, requesterId } = query;

    if (!searchQuery || searchQuery.trim().length < 2) {
      return { results: [], total: 0, query: searchQuery, took: 0 };
    }

    const normalizedLimit = Math.min(limit, 100);
    const searchTerm = searchQuery.trim();

    const cachedResults = await searchCacheService.getCachedResults(searchTerm, type, filters);
    if (cachedResults && offset === 0) {
      return {
        results: cachedResults.slice(0, normalizedLimit),
        total: cachedResults.length,
        query: searchQuery,
        took: 0
      };
    }

    const results: SearchResult[] = [];

    if (type === 'all' || type === 'user') {
      const userResults = await this.searchUsers(db, searchTerm, normalizedLimit, offset, filters, requesterId);
      results.push(...userResults);
    }

    if (type === 'all' || type === 'project') {
      const projectResults = await this.searchProjects(db, searchTerm, normalizedLimit, offset, filters);
      results.push(...projectResults);
    }

    if (type === 'all' || type === 'activity') {
      const activityResults = await this.searchActivities(db, searchTerm, normalizedLimit, offset, filters);
      results.push(...activityResults);
    }

    if (type === 'all' || type === 'resource') {
      const resourceResults = await this.searchResources(db, searchTerm, normalizedLimit, offset, filters);
      results.push(...resourceResults);
    }

    results.sort((a, b) => b.relevance_score - a.relevance_score);

    const total = results.length;
    const paginatedResults = results.slice(offset, offset + normalizedLimit);

    if (offset === 0 && results.length > 0) {
      await searchCacheService.setCachedResults(searchTerm, type, filters, results, 300);
    }

    return {
      results: paginatedResults,
      total,
      query: searchQuery,
      took: Date.now() - startTime
    };
  }

  async autocomplete(query: string, type: string = 'all', limit: number = 8): Promise<SearchResult[]> {
    if (!query || query.trim().length < 2) {
      return [];
    }
    const response = await this.search({
      query: query.trim(),
      type: type as SearchQuery['type'],
      limit: Math.min(limit, 20),
      offset: 0
    });
    return response.results;
  }

  async getPopularSearches(limit: number = 10): Promise<SearchSuggestion[]> {
    try {
      return await searchCacheService.getPopularSearches(limit);
    } catch (error) {
      console.error('Get popular searches error:', error);
      return [];
    }
  }

  async getRecentSearches(userId: string, limit: number = 10): Promise<SearchSuggestion[]> {
    if (!userId) {
      return [];
    }
    try {
      return await searchCacheService.getRecentSearches(userId, limit);
    } catch (error) {
      console.error('Get recent searches error:', error);
      return [];
    }
  }

  async saveSearch(userId: string, query: string, type: string, resultCount: number): Promise<void> {
    if (!userId || !query) {
      return;
    }
    try {
      await searchCacheService.saveSearch(userId, query, type, resultCount);
    } catch (error) {
      console.error('Save search error:', error);
    }
  }

  async searchWithFilters(query: string, filters: SearchFilters, type: string = 'all', limit: number = 50, offset: number = 0): Promise<SearchResponse> {
    return this.search({
      query,
      type: type as SearchQuery['type'],
      limit,
      offset,
      filters
    });
  }

  private async searchUsers(db: Pool, query: string, limit: number, offset: number, _filters: any, requesterId?: string): Promise<SearchResult[]> {
    try {
      const isGuest = !requesterId;
      const visibilityCondition = isGuest ? "AND profile_visibility = 'public'" : "";
      const result = await db.query(`
        SELECT 
          id, 
          email, 
          username, 
          name,
          ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank,
          created_at
        FROM users
        WHERE deleted_at IS NULL
          AND status = 'active'
          ${visibilityCondition}
          AND search_vector @@ websearch_to_tsquery('english', $1)
        ORDER BY rank DESC
        LIMIT $2 OFFSET $3
      `, [query, limit, offset]);
      
      return result.rows.map((row: any) => ({
        type: 'user' as const,
        id: row.id,
        title: row.name || row.username,
        description: row.email,
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      }));
    } catch (error) {
      console.error('User search error:', error);
      return [];
    }
  }

  private async searchProjects(db: Pool, query: string, limit: number, offset: number, _filters: any): Promise<SearchResult[]> {
    try {
      const result = await db.query(`
        SELECT 
          id, 
          title, 
          description,
          visibility,
          status,
          ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank,
          created_at
        FROM projects
        WHERE deleted_at IS NULL
          AND status = 'active'
          AND search_vector @@ websearch_to_tsquery('english', $1)
        ORDER BY rank DESC
        LIMIT $2 OFFSET $3
      `, [query, limit, offset]);
      
      return result.rows.map((row: any) => ({
        type: 'project' as const,
        id: row.id,
        title: row.title,
        description: row.description,
        metadata: { visibility: row.visibility, status: row.status },
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      }));
    } catch (error) {
      console.error('Project search error:', error);
      return [];
    }
  }

  private async searchActivities(db: Pool, query: string, limit: number, offset: number, _filters: any): Promise<SearchResult[]> {
    try {
      const result = await db.query(`
        SELECT 
          id, 
          title, 
          description,
          visibility,
          status,
          ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank,
          created_at
        FROM activities
        WHERE deleted_at IS NULL
          AND status = 'active'
          AND search_vector @@ websearch_to_tsquery('english', $1)
        ORDER BY rank DESC
        LIMIT $2 OFFSET $3
      `, [query, limit, offset]);
      
      return result.rows.map((row: any) => ({
        type: 'activity' as const,
        id: row.id,
        title: row.title,
        description: row.description,
        metadata: { visibility: row.visibility, status: row.status },
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      }));
    } catch (error) {
      console.error('Activity search error:', error);
      return [];
    }
  }

  private async searchResources(db: Pool, query: string, limit: number, offset: number, filters: any): Promise<SearchResult[]> {
    try {
      const typeCondition = filters.type ? `AND type = $3` : '';
      const params = filters.type
        ? [query, limit, filters.type, offset]
        : [query, limit, offset];
      const typeParamIndex = filters.type ? 3 : 2;

      const result = await db.query(`
        SELECT 
          id, 
          title, 
          description,
          type,
          visibility,
          status,
          ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank,
          created_at
        FROM resources
        WHERE deleted_at IS NULL
          AND status = 'active'
          AND search_vector @@ websearch_to_tsquery('english', $1)
          ${typeCondition}
        ORDER BY rank DESC
        LIMIT $2 OFFSET $${typeParamIndex}
      `, params);
      
      return result.rows.map((row: any) => ({
        type: 'resource' as const,
        id: row.id,
        title: row.title,
        description: row.description,
        metadata: { type: row.type, visibility: row.visibility, status: row.status },
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      }));
    } catch (error) {
      console.error('Resource search error:', error);
      return [];
    }
  }

}

export { SearchService };
export default new SearchService();
