import { createHash } from 'crypto';
import { getRedis } from '@shared/database/redis.connection';
import { SearchSuggestion } from '../types/search.types';

const redis = getRedis();

export interface CachedSearchPayload {
  results: any[];
  total: number;
  counts?: Record<string, number>;
}

const SUGGESTION_TYPES = ['user', 'project', 'activity', 'resource', 'query'];

function toSuggestionType(value: unknown): SearchSuggestion['type'] {
  return typeof value === 'string' && SUGGESTION_TYPES.includes(value)
    ? (value as SearchSuggestion['type'])
    : 'query';
}

class SearchCacheService {
  private defaultTTL = 300;

  async getCachedResults(
    query: string,
    type: string,
    filters: any,
    requesterId?: string,
    limit?: number,
    offset?: number
  ): Promise<CachedSearchPayload | null> {
    try {
      const key = this.buildKey(query, type, filters, requesterId, limit, offset);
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

  async setCachedResults(
    query: string,
    type: string,
    filters: any,
    payload: CachedSearchPayload,
    requesterId?: string,
    limit?: number,
    offset?: number,
    ttl?: number
  ): Promise<void> {
    try {
      const key = this.buildKey(query, type, filters, requesterId, limit, offset);
      await redis.setex(key, ttl || this.defaultTTL, JSON.stringify(payload));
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
      const capped = Math.max(1, Math.min(limit, 50));
      const raw = await redis.zrevrange('search:popular', 0, capped - 1, 'WITHSCORES');
      const suggestions: SearchSuggestion[] = [];
      for (let i = 0; i + 1 < raw.length; i += 2) {
        const member = String(raw[i]);
        const score = Number(raw[i + 1]);
        let text = member;
        try {
          const parsed = JSON.parse(member);
          if (parsed && typeof parsed.text === 'string') {
            text = parsed.text;
          }
        } catch {
          text = member;
        }
        if (text) {
          suggestions.push({
            id: `popular-${suggestions.length}`,
            text,
            type: 'query',
            count: Number.isFinite(score) ? score : undefined
          });
        }
      }
      return suggestions;
    } catch (error) {
      console.error('Cache get popular error:', error);
      return [];
    }
  }

  async saveSearch(userId: string, query: string, type: string, resultCount: number): Promise<void> {
    try {
      await this.saveSearchQuery(userId, query, type);
      await this.recordSearch(query, resultCount);
    } catch (error) {
      console.error('Cache save search error:', error);
    }
  }

  async saveSearchQuery(userId: string, query: string, type: string): Promise<void> {
    try {
      const key = `search:recent:${userId}`;
      const existing = await redis.lrange(key, 0, -1);
      const kept: string[] = [];
      for (const item of existing) {
        let same = false;
        try {
          const parsed = JSON.parse(item);
          same = typeof parsed.text === 'string' && parsed.text.toLowerCase() === query.toLowerCase();
        } catch {
          same = item.toLowerCase() === query.toLowerCase();
        }
        if (!same) kept.push(item);
      }
      const suggestion = JSON.stringify({ text: query, type, timestamp: Date.now() });
      const next = [suggestion, ...kept].slice(0, 20);
      await redis.del(key);
      if (next.length > 0) {
        await redis.rpush(key, ...next.slice().reverse());
      }
      await redis.expire(key, 86400 * 7);
    } catch (error) {
      console.error('Cache save search error:', error);
    }
  }

  async getRecentSearches(userId: string, limit: number = 10): Promise<SearchSuggestion[]> {
    try {
      const capped = Math.max(1, Math.min(limit, 50));
      const results = await redis.lrange(`search:recent:${userId}`, 0, capped - 1);
      return results.map((item: string, index: number) => {
        try {
          const parsed = JSON.parse(item);
          return {
            id: `recent-${index}`,
            text: typeof parsed.text === 'string' ? parsed.text : String(item),
            type: toSuggestionType(parsed.type)
          };
        } catch {
          return { id: `recent-${index}`, text: item, type: 'query' as const };
        }
      });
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

  private buildKey(query: string, type: string, filters: any, requesterId?: string, limit?: number, offset?: number): string {
    const scope = requesterId || 'guest';
    const filterHash = JSON.stringify(filters || {});
    const hash = createHash('sha256')
      .update(`${scope}|${query}|${type}|${filterHash}|${limit ?? ''}|${offset ?? ''}`)
      .digest('hex');
    return `search:v2:${scope}:${hash}`;
  }
}

export default new SearchCacheService();
