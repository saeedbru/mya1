import { Pool } from 'pg';
import { SEARCH_TYPES } from './search.service';
import { SearchFiltersResponse } from '../types/search.types';
import { isUuid, normalizeText, escapeLike, sqlNormalizeExpr } from '../utils/normalize';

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

interface FilterOptions {
  created_after?: string;
  created_before?: string;
  author_id?: string;
  tags?: string[];
  status?: string;
}

const columnCache = new Map<string, Promise<Set<string>>>();

function getColumns(db: Pool, table: string): Promise<Set<string>> {
  let pending = columnCache.get(table);
  if (!pending) {
    pending = db
      .query(`SELECT column_name FROM information_schema.columns WHERE table_name = $1`, [table])
      .then((res) => new Set(res.rows.map((row: any) => String(row.column_name))))
      .catch(() => new Set<string>());
    columnCache.set(table, pending);
  }
  return pending;
}

function contentAcl(table: string, uidUuid: string, uidText: string, columns: Set<string>): string {
  if (table === 'users') {
    return uidUuid
      ? `(
          COALESCE(
            (SELECT COALESCE(us.value->'privacy'->>'profileVisibility', ps.value->>'profileVisibility', us.value->'privacy'->>'profile_visibility', ps.value->>'profile_visibility')
             FROM settings us LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
             WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings' LIMIT 1),
            (SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility') FROM settings ps
             WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings' LIMIT 1),
            CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
            'public'
          ) = 'public'
          OR id = ${uidUuid}::uuid
          OR (
            COALESCE(
              (SELECT COALESCE(us.value->'privacy'->>'profileVisibility', ps.value->>'profileVisibility', us.value->'privacy'->>'profile_visibility', ps.value->>'profile_visibility')
               FROM settings us LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
               WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings' LIMIT 1),
              (SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility') FROM settings ps
               WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings' LIMIT 1),
              CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
              'public'
            ) = 'contacts_only'
            AND EXISTS (
              SELECT 1 FROM follows f
              WHERE (f.follower_id = ${uidUuid}::uuid AND f.following_id = users.id)
                 OR (f.follower_id = users.id AND f.following_id = ${uidUuid}::uuid)
            )
          )
        )`
      : `COALESCE(
          (SELECT COALESCE(us.value->'privacy'->>'profileVisibility', ps.value->>'profileVisibility', us.value->'privacy'->>'profile_visibility', ps.value->>'profile_visibility')
           FROM settings us LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
           WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings' LIMIT 1),
          (SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility') FROM settings ps
           WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings' LIMIT 1),
          CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
          'public'
        ) = 'public'`;
  }
  const parts: string[] = [`visibility = 'public'`];
  if (uidUuid) {
    parts.push(`creator_id = ${uidUuid}::uuid`);
    if (table === 'projects' && columns.has('team')) {
      parts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(team) = 'array' THEN team ELSE '[]'::jsonb END) elem WHERE (elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText}) AND COALESCE(elem->'assignment'->>'masking', elem->>'masking', 'private') NOT IN ('rejected', 'hidden'))`);
    }
    if ((table === 'activities' || table === 'resources') && columns.has('acl')) {
      parts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(acl->'view') = 'array' THEN acl->'view' ELSE '[]'::jsonb END) elem WHERE elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText} OR elem#>>'{}' = ${uidText})`);
    }
    if (table === 'resources' && columns.has('users')) {
      parts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(users) = 'array' THEN users ELSE '[]'::jsonb END) elem WHERE (elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText} OR elem#>>'{}' = ${uidText}) AND COALESCE(elem->'assignment'->>'masking', elem->>'masking', 'private') NOT IN ('rejected', 'hidden'))`);
    }
    if (table === 'activities' || table === 'resources') {
      parts.push(`project_id IN (SELECT id FROM projects WHERE deleted_at IS NULL AND (visibility = 'public' OR creator_id = ${uidUuid}::uuid))`);
    }
  }
  return `(${parts.join(' OR ')})`;
}

function matchCondition(table: string, params: any[], normalizedQuery: string): string {
  if (!normalizedQuery) return '';
  const qParam = `$${params.push(normalizedQuery)}`;
  const likeParam = `$${params.push(`%${escapeLike(normalizedQuery)}%`)}`;
  if (table === 'users') {
    return `AND (${sqlNormalizeExpr('name')} ILIKE ${likeParam} OR ${sqlNormalizeExpr('username')} ILIKE ${likeParam} OR ${sqlNormalizeExpr('bio')} ILIKE ${likeParam} OR search_vector @@ websearch_to_tsquery('simple', ${qParam}))`;
  }
  return `AND (search_vector @@ websearch_to_tsquery('simple', ${qParam}) OR search_vector @@ websearch_to_tsquery('english', ${qParam}) OR ${sqlNormalizeExpr('title')} ILIKE ${likeParam} OR ${sqlNormalizeExpr('description')} ILIKE ${likeParam})`;
}

class SearchFilterService {
  async getFilters(type: string, requesterId?: string, queryText?: string): Promise<SearchFiltersResponse> {
    const db = getDatabase();
    const safeType = SEARCH_TYPES.includes(type as any) ? type : 'all';
    const uid = isUuid(requesterId) ? requesterId : undefined;
    const normalizedQuery = queryText ? normalizeText(queryText) : '';
    const facetQuery = normalizedQuery.length >= 2 ? normalizedQuery : '';

    const filters: SearchFiltersResponse = {
      types: {},
      dateRange: { from: null, to: null },
      authors: [],
      tags: [],
      statuses: []
    };

    const statusCounts = new Map<string, number>();
    const authorCounts = new Map<string, { id: string; name: string; count: number }>();
    const tagCounts = new Map<string, number>();
    let minDate: Date | null = null;
    let maxDate: Date | null = null;

    const allEntries: Array<{ table: string; kind: 'user' | 'project' | 'activity' | 'resource' }> = [
      { table: 'users', kind: 'user' },
      { table: 'projects', kind: 'project' },
      { table: 'activities', kind: 'activity' },
      { table: 'resources', kind: 'resource' }
    ];
    const wanted = allEntries.filter((entry) => safeType === 'all' || safeType === entry.kind);
    for (const entry of wanted) {
      const columns = await getColumns(db, entry.table);
      const params: any[] = [];
      const uidUuid = uid ? `$${params.push(uid)}` : '';
      const uidText = uid ? `$${params.push(uid)}` : '';
      const acl = contentAcl(entry.table, uidUuid, uidText, columns);
      const statusAcl = entry.table === 'users'
        ? `status = 'active'`
        : (uid ? `(status NOT IN ('draft', 'archived') OR creator_id = ${uidUuid}::uuid)` : `status NOT IN ('draft', 'archived')`);
      const match = matchCondition(entry.table, params, facetQuery);
      const where = `deleted_at IS NULL AND ${acl} AND ${statusAcl} ${match}`;

      try {
        const statusResult = await db.query(
          `SELECT status, COUNT(*)::int AS count FROM ${entry.table} WHERE ${where} GROUP BY status`,
          params
        );
        for (const row of statusResult.rows) {
          if (row.status) {
            statusCounts.set(String(row.status), (statusCounts.get(String(row.status)) || 0) + Number(row.count || 0));
          }
        }
      } catch (error) {
        console.error('Filter status error:', error);
      }

      try {
        const rangeResult = await db.query(
          `SELECT MIN(created_at) AS min_date, MAX(created_at) AS max_date FROM ${entry.table} WHERE ${where}`,
          params
        );
        const row = rangeResult.rows[0];
        if (row?.min_date && (!minDate || new Date(row.min_date) < minDate)) minDate = new Date(row.min_date);
        if (row?.max_date && (!maxDate || new Date(row.max_date) > maxDate)) maxDate = new Date(row.max_date);
      } catch (error) {
        console.error('Filter date range error:', error);
      }

      if (entry.table !== 'users') {
        try {
          const authorResult = await db.query(
            `WITH visible AS (
               SELECT id, creator_id FROM ${entry.table}
               WHERE deleted_at IS NULL AND ${acl} AND ${statusAcl} ${match}
             )
             SELECT v.creator_id AS id, COALESCE(u.name, u.username, '') AS name, COUNT(*)::int AS count
             FROM visible v
             LEFT JOIN users u ON u.id = v.creator_id
             WHERE v.creator_id IS NOT NULL
             GROUP BY v.creator_id, u.name, u.username
             LIMIT 50`,
            params
          );
          for (const row of authorResult.rows) {
            const existing = authorCounts.get(String(row.id));
            const name = row.name ? String(row.name) : '—';
            if (existing) {
              existing.count += Number(row.count || 0);
            } else {
              authorCounts.set(String(row.id), { id: String(row.id), name, count: Number(row.count || 0) });
            }
          }
        } catch (error) {
          console.error('Filter authors error:', error);
        }

        try {
          if (entry.table === 'resources' && columns.has('tags')) {
            const tagResult = await db.query(
              `SELECT tag AS name, COUNT(*)::int AS count FROM resources, unnest(tags) AS tag
               WHERE deleted_at IS NULL AND ${acl} AND ${statusAcl} ${match} GROUP BY tag ORDER BY count DESC LIMIT 50`,
              params
            );
            for (const row of tagResult.rows) {
              tagCounts.set(String(row.name), (tagCounts.get(String(row.name)) || 0) + Number(row.count || 0));
            }
          }
          const metaTagResult = await db.query(
            `SELECT tag AS name, COUNT(*)::int AS count FROM ${entry.table}, jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(metadata->'tags') = 'array' THEN metadata->'tags' ELSE '[]'::jsonb END
             ) AS tag
             WHERE deleted_at IS NULL AND ${acl} AND ${statusAcl} ${match} GROUP BY tag ORDER BY count DESC LIMIT 50`,
            params
          );
          for (const row of metaTagResult.rows) {
            tagCounts.set(String(row.name), (tagCounts.get(String(row.name)) || 0) + Number(row.count || 0));
          }
        } catch (error) {
          console.error('Filter tags error:', error);
        }
      }

      if (entry.table === 'resources') {
        try {
          const resourceTypeResult = await db.query(
            `SELECT type, COUNT(*)::int AS count FROM resources
             WHERE deleted_at IS NULL AND type IS NOT NULL AND type != '' AND ${acl} AND ${statusAcl} ${match}
             GROUP BY type`,
            params
          );
          for (const row of resourceTypeResult.rows) {
            filters.types[String(row.type)] = Number(row.count || 0);
          }
        } catch (error) {
          console.error('Filter resource types error:', error);
        }
      }
    }

    filters.statuses = Array.from(statusCounts.entries())
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => b.count - a.count);
    filters.authors = Array.from(authorCounts.values()).sort((a, b) => b.count - a.count).slice(0, 20);
    filters.tags = Array.from(tagCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 50);
    filters.dateRange = {
      from: minDate ? minDate.toISOString() : null,
      to: maxDate ? maxDate.toISOString() : null
    };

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

    if (filters.author_id) {
      conditions.push(`creator_id = $${paramIndex++}`);
      params.push(filters.author_id);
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
