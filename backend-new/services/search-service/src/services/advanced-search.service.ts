import { Pool } from 'pg';
import { SearchResult } from '../types/search.types';
import { getUserDisplayName } from '@shared/services/masking.service';

let pool: Pool | null = null;

function getDatabase(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000
    });
  }
  return pool;
}

class AdvancedSearchService {
  async phraseSearch(phrase: string): Promise<SearchResult[]> {
    const db = getDatabase();
    const results: SearchResult[] = [];

    const tables = [
      { name: 'users', type: 'user' as const, fields: ['name', 'display_name', 'username', 'email'] },
      { name: 'projects', type: 'project' as const, fields: ['title', 'description'] },
      { name: 'activities', type: 'activity' as const, fields: ['title', 'description'] },
      { name: 'resources', type: 'resource' as const, fields: ['title', 'description'] }
    ];

    for (const table of tables) {
      const whereClause = table.fields.map(f => `to_tsvector('english', ${f}) @@ phraseto_tsquery('english', $1)`).join(' OR ');
      const result = await db.query(`
        SELECT id, ${table.fields.join(', ')}, ts_rank(search_vector, phraseto_tsquery('english', $1)) as rank, created_at
        FROM ${table.name}
        WHERE deleted_at IS NULL AND (${whereClause})
        ORDER BY rank DESC LIMIT 50
      `, [phrase]);

      results.push(...result.rows.map((row: any) => ({
        type: table.type,
        id: row.id,
        title: row.title || getUserDisplayName({ ...row, id: undefined }, ''),
        description: row.description || row.email,
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      })));
    }

    return results;
  }

  async fieldSearch(field: string, query: string): Promise<SearchResult[]> {
    const db = getDatabase();
    const results: SearchResult[] = [];

    const fieldMap: Record<string, string> = {
      'title': 'title',
      'description': 'description',
      'name': 'name',
      'email': 'email',
      'username': 'username'
    };

    const column = fieldMap[field];
    if (!column) return results;

    const tables: Record<string, { table: string; type: 'user' | 'project' | 'activity' | 'resource' }> = {
      'name': { table: 'users', type: 'user' },
      'email': { table: 'users', type: 'user' },
      'username': { table: 'users', type: 'user' },
      'title': { table: 'projects', type: 'project' },
      'description': { table: 'projects', type: 'project' }
    };

    const target = tables[column];
    if (!target) return results;

    try {
      const result = await db.query(`
        SELECT id, ${column}, ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank, created_at
        FROM ${target.table}
        WHERE deleted_at IS NULL AND search_vector @@ websearch_to_tsquery('english', $1)
        ORDER BY rank DESC LIMIT 50
      `, [query]);

      results.push(...result.rows.map((row: any) => ({
        type: target.type,
        id: row.id,
        title: row[column] || '',
        description: '',
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      })));
    } catch (error) {
      console.error('Field search error:', error);
    }

    return results;
  }

  async fuzzySearch(query: string, _maxDistance: number = 1): Promise<SearchResult[]> {
    const db = getDatabase();
    const results: SearchResult[] = [];

    const words = query.split(/\s+/).filter(w => w.length > 0);
    
    for (const word of words) {
      const fuzzyWord = word + ':*';
      
      try {
        const projectResult = await db.query(`
          SELECT id, title, description, ts_rank(search_vector, websearch_to_tsquery('english', $1)) as rank, created_at
          FROM projects
          WHERE deleted_at IS NULL AND search_vector @@ websearch_to_tsquery('english', $1)
          ORDER BY rank DESC LIMIT 25
        `, [fuzzyWord]);

        results.push(...projectResult.rows.map((row: any) => ({
          type: 'project' as const,
          id: row.id,
          title: row.title,
          description: row.description,
          relevance_score: (row.rank || 0.1) * 0.9,
          created_at: row.created_at
        })));
      } catch (error) {
        console.error('Fuzzy search error:', error);
      }
    }

    return results;
  }

  async booleanSearch(query: string, operator: 'AND' | 'OR' | 'NOT'): Promise<SearchResult[]> {
    const db = getDatabase();
    const results: SearchResult[] = [];

    let tsQuery: string;
    switch (operator) {
      case 'AND':
        tsQuery = query.split(/\s+/).filter(w => w).map(w => w + ':*').join(' & ');
        break;
      case 'OR':
        tsQuery = query.split(/\s+/).filter(w => w).map(w => w + ':*').join(' | ');
        break;
      case 'NOT':
        tsQuery = '!' + query.split(/\s+/).filter(w => w).join(' & !');
        break;
      default:
        tsQuery = query;
    }

    try {
      const result = await db.query(`
        SELECT id, title, description, ts_rank(search_vector, to_tsquery('english', $1)) as rank, created_at
        FROM projects
        WHERE deleted_at IS NULL AND search_vector @@ to_tsquery('english', $1)
        ORDER BY rank DESC LIMIT 50
      `, [tsQuery]);

      results.push(...result.rows.map((row: any) => ({
        type: 'project' as const,
        id: row.id,
        title: row.title,
        description: row.description,
        relevance_score: row.rank || 0.1,
        created_at: row.created_at
      })));
    } catch (error) {
      console.error('Boolean search error:', error);
    }

    return results;
  }
}

export { AdvancedSearchService };
export default new AdvancedSearchService();
