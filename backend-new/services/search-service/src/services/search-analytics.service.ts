import { getRedis } from '@shared/database/redis.connection';
import { SearchAnalytics } from '../types/search.types';

const redis = getRedis();

class SearchAnalyticsService {
  async trackSearch(query: string, resultCount: number, responseTime: number): Promise<void> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const pipeline = redis.pipeline();

      pipeline.incr('search:total');
      pipeline.hincrby(`search:daily:${today}`, 'total', 1);
      pipeline.hincrby(`search:daily:${today}`, 'time', responseTime);
      pipeline.lpush('search:queries:recent', JSON.stringify({
        query,
        resultCount,
        responseTime,
        timestamp: Date.now()
      }));
      pipeline.ltrim('search:queries:recent', 0, 999);
      pipeline.expire('search:queries:recent', 86400 * 7);
      pipeline.expire(`search:daily:${today}`, 86400 * 30);

      if (resultCount === 0) {
        pipeline.incr('search:zero_results');
        pipeline.hincrby(`search:daily:${today}`, 'zero_results', 1);
        pipeline.zincrby('search:zero_queries', 1, query);
        pipeline.expire('search:zero_queries', 86400 * 30);
      }

      pipeline.zincrby('search:popular', 1, query);
      pipeline.expire('search:popular', 86400 * 30);

      await pipeline.exec();
    } catch (error) {
      console.error('Analytics track error:', error);
    }
  }

  async trackClick(query: string, resultId: string, resultType: string): Promise<void> {
    try {
      const key = `search:clicks:${query}:${resultType}:${resultId}`;
      await redis.incr(key);
      await redis.expire(key, 86400 * 30);
    } catch (error) {
      console.error('Analytics click error:', error);
    }
  }

  async getAnalytics(): Promise<SearchAnalytics> {
    try {
      const total = await redis.get('search:total');
      const zeroResults = await redis.get('search:zero_results');

      const popularRaw = await redis.zrevrange('search:popular', 0, 9);
      const popularQueries = popularRaw.map((item: string) => {
        try {
          const parsed = JSON.parse(item);
          return parsed;
        } catch {
          return { query: item, count: 0 };
        }
      });

      const dailyStats: any[] = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateKey = date.toISOString().split('T')[0];
        const stats = await redis.hgetall(`search:daily:${dateKey}`);
        dailyStats.push({
          date: dateKey,
          count: parseInt(stats.total || '0'),
          zeroResults: parseInt(stats.zero_results || '0')
        });
      }

      return {
        totalQueries: parseInt(total || '0'),
        zeroResultQueries: parseInt(zeroResults || '0'),
        averageResponseTime: 0,
        popularQueries,
        queriesByType: {},
        dailyStats
      };
    } catch (error) {
      console.error('Analytics get error:', error);
      return {
        totalQueries: 0,
        zeroResultQueries: 0,
        averageResponseTime: 0,
        popularQueries: [],
        queriesByType: {},
        dailyStats: []
      };
    }
  }

  async getPopularSearches(limit: number = 10): Promise<any[]> {
    try {
      const results = await redis.zrevrange('search:popular', 0, limit - 1, 'WITHSCORES');
      return results.map((item: any, _index: number) => {
        if (typeof item === 'string') {
          try {
            return JSON.parse(item);
          } catch {
            return { query: item, count: 0 };
          }
        }
        return { query: '', count: 0 };
      }).filter((item: any) => item.query);
    } catch (error) {
      console.error('Analytics popular error:', error);
      return [];
    }
  }
}

export default new SearchAnalyticsService();
