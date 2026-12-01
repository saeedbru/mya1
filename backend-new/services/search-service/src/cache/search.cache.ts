import { getRedis } from '@shared/database/redis.connection';
import { SearchResult, SearchSuggestion } from '../types/search.types';

const redis = getRedis();

class SearchCacheService {
  private defaultTTL = 300;

  async getCachedResults(query: string, type: string, filters: any): Promise<SearchResult[] | null> {
    try {
      const key = this.buildKey(query, type, filters);
      const cached = await redis.get(key);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      return null;
    }
  }

  async setCachedResults(query: string, type: string, filters: any, results: SearchResult[], ttl?: number): Promise<void> {
    try {
      const key = this.buildKey(query, type, filters);
      await redis.setex(key, ttl || this.defaultTTL, JSON.stringify(results));
    } catch (error) {
      console.error('Cache set error:', error);
    }
  }

  async invalidateCache(pattern: string): Promise<void> {
    try {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (error) {
      console.error('Cache invalidate error:', error);
    }
  }

  async getPopularSearches(limit: number = 10): Promise<SearchSuggestion[]> {
    try {
      const results = await redis.zrevrange('search:popular', 0, limit - 1);
      return results.map((item: string) => JSON.parse(item));
    } catch (error) {
      console.error('Cache get popular error:', error);
      return [];
    }
  }

  async saveSearch(userId: string, query: string, type: string, resultCount: number): Promise<void> {
    try {
      const key = `search:recent:${userId}`;
      const suggestion = JSON.stringify({ text: query, type: type as any, timestamp: Date.now() });
      await redis.lpush(key, suggestion);
      await redis.ltrim(key, 0, 19);
      await redis.expire(key, 86400 * 7);
      await this.recordSearch(query, resultCount);
    } catch (error) {
      console.error('Cache save search error:', error);
    }
  }

  async saveSearchQuery(userId: string, query: string, type: string): Promise<void> {
    try {
      const key = `search:recent:${userId}`;
      const suggestion = JSON.stringify({ text: query, type: type as any, timestamp: Date.now() });
      await redis.lpush(key, suggestion);
      await redis.ltrim(key, 0, 19);
      await redis.expire(key, 86400 * 7);
    } catch (error) {
      console.error('Cache save search error:', error);
    }
  }

  async getRecentSearches(userId: string, limit: number = 10): Promise<SearchSuggestion[]> {
    try {
      const results = await redis.lrange(`search:recent:${userId}`, 0, limit - 1);
      return results.map((item: string) => JSON.parse(item));
    } catch (error) {
      console.error('Cache get recent error:', error);
      return [];
    }
  }

  async recordSearch(query: string, _resultCount: number): Promise<void> {
    try {
      await redis.zincrby('search:popular', 1, query);
      await redis.expire('search:popular', 86400 * 30);
    } catch (error) {
      console.error('Cache record search error:', error);
    }
  }

  private buildKey(query: string, type: string, filters: any): string {
    const filterHash = JSON.stringify(filters || {});
    const hash = Buffer.from(query + type + filterHash).toString('base64').slice(0, 32);
    return `search:${type}:${hash}`;
  }
}

export default new SearchCacheService();
