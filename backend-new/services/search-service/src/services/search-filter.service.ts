import { Pool } from 'pg';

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

interface FilterOptions {
  created_after?: Date;
  created_before?: Date;
  author_id?: string;
  tags?: string[];
  visibility?: string;
  status?: string;
  project_domain?: string;
}

class SearchFilterService {
  async getFilters(type: string): Promise<any> {
    const db = getDatabase();
    const filters: any = {
      types: {},
      dateRange: { from: new Date(), to: new Date() },
      authors: [],
      tags: [],
      statuses: []
    };

    if (type === 'all' || type === 'project') {
      const projectResult = await db.query(`
        SELECT status, COUNT(*) as count FROM projects 
        WHERE deleted_at IS NULL GROUP BY status
      `);
      filters.statuses = projectResult.rows.map((row: any) => ({
        value: row.status,
        label: row.status,
        count: parseInt(row.count)
      }));

      const authorResult = await db.query(`
        SELECT creator_id as id, creator_email as name, COUNT(*) as count 
        FROM projects 
        WHERE deleted_at IS NULL AND creator_id IS NOT NULL 
        GROUP BY creator_id, creator_email
        LIMIT 20
      `);
      filters.authors = authorResult.rows;
    }

    if (type === 'all' || type === 'user') {
      const userResult = await db.query(`
        SELECT status, COUNT(*) as count FROM users 
        WHERE deleted_at IS NULL GROUP BY status
      `);
      filters.statuses.push(...userResult.rows.map((row: any) => ({
        value: row.status,
        label: row.status,
        count: parseInt(row.count)
      })));
    }

    if (type === 'all' || type === 'resource') {
      const resourceTypeResult = await db.query(`
        SELECT type, COUNT(*) as count FROM resources 
        WHERE deleted_at IS NULL AND type IS NOT NULL AND type != ''
        GROUP BY type
      `);
      filters.types = resourceTypeResult.rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.type] = parseInt(row.count);
        return acc;
      }, {});
    }

    return filters;
  }

  applyFilters(_query: string, filters: FilterOptions): { conditions: string[]; params: any[]; paramIndex: number } {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.created_after) {
      conditions.push(`created_at >= $${paramIndex++}`);
      params.push(filters.created_after);
    }

    if (filters.created_before) {
      conditions.push(`created_at <= $${paramIndex++}`);
      params.push(filters.created_before);
    }

    if (filters.visibility) {
      conditions.push(`visibility = $${paramIndex++}`);
      params.push(filters.visibility);
    }

    if (filters.status) {
      conditions.push(`status = $${paramIndex++}`);
      params.push(filters.status);
    }

    return { conditions, params, paramIndex };
  }
}

export { SearchFilterService };
export default new SearchFilterService();