import { Pool } from 'pg';
import searchCache from '../cache/search.cache';
import { SearchSuggestion } from '../types/search.types';

let pool: Pool | null = null;

function getDatabase(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000
    });
  }
  return pool;
}

class SearchSuggestionService {
  async getSuggestions(query: string, type?: string, limit: number = 10): Promise<SearchSuggestion[]> {
    if (!query || query.length < 2) return [];

    const suggestions: SearchSuggestion[] = [];
    const db = getDatabase();
    const searchTerm = query.trim();

    try {
      const tables = type === 'all' || !type
        ? [
            { table: 'users', type: 'user' as const, field: 'name', fallback: 'username' },
            { table: 'projects', type: 'project' as const, field: 'title', fallback: 'title' },
            { table: 'activities', type: 'activity' as const, field: 'title', fallback: 'title' },
            { table: 'resources', type: 'resource' as const, field: 'title', fallback: 'title' }
          ]
        : [{ table: type + 's', type: type as any, field: 'title', fallback: 'title' }];

      for (const table of tables) {
        const result = await db.query(`
          SELECT id, ${table.field} as text, count(*) as count
          FROM ${table.table}
          WHERE deleted_at IS NULL 
            AND (${table.field} ILIKE $1 OR ${table.fallback} ILIKE $1)
          GROUP BY id, ${table.field}
          ORDER BY count DESC
          LIMIT $2
        `, [`%${searchTerm}%`, Math.ceil(limit / tables.length)]);

        suggestions.push(...result.rows.map((row: any) => ({
          id: row.id,
          text: row.text,
          type: table.type,
          count: row.count
        })));
      }
    } catch (error) {
      console.error('Suggestions error:', error);
    }

    return suggestions.slice(0, limit);
  }

  async getRecentSearches(userId: string, limit: number = 10): Promise<SearchSuggestion[]> {
    return searchCache.getRecentSearches(userId, limit);
  }

  async saveSearch(userId: string, query: string, type: string): Promise<void> {
    if (query && query.trim().length >= 2) {
      await searchCache.saveSearchQuery(userId, query.trim(), type);
    }
  }

  async getPopularSearches(limit: number = 10): Promise<SearchSuggestion[]> {
    return searchCache.getPopularSearches(limit);
  }

  async getRelatedSearches(query: string, limit: number = 5): Promise<SearchSuggestion[]> {
    const suggestions: SearchSuggestion[] = [];
    
    try {
      const popularSearches = await searchCache.getPopularSearches(50);
      const queryLower = query.toLowerCase();
      
      const related = popularSearches
        .filter(s => s.text.toLowerCase().includes(queryLower) || queryLower.includes(s.text.toLowerCase()))
        .slice(0, limit);

      suggestions.push(...related);
    } catch (error) {
      console.error('Related searches error:', error);
    }

    return suggestions;
  }
}

export { SearchSuggestionService };
export default new SearchSuggestionService();
