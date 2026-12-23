import { Pool } from 'pg';
import { SearchResult, SearchQuery, SearchResponse, SearchSuggestion, SearchFilters, SearchContentType, SearchTypeFilter } from '../types/search.types';
import searchCacheService from '../cache/search.cache';
import { normalizeText, escapeLike, sqlNormalizeExpr, isUuid } from '../utils/normalize';
import { getUserDisplayName } from '@shared/services/masking.service';

let pool: Pool | null = null;

function getDatabase(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      max: 20,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 5000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000
    });
  }
  return pool;
}

export const SEARCH_TYPES: SearchTypeFilter[] = ['all', 'user', 'project', 'activity', 'resource'];
export const CONTENT_TYPES: SearchContentType[] = ['user', 'project', 'activity', 'resource'];

const STATUS_RE = /^[a-z][a-z_]{0,29}$/;
const RESOURCE_TYPE_RE = /^[a-z0-9][a-z0-9_-]{0,49}$/;

export function sanitizeSearchFilters(raw: any): SearchFilters {
  const filters: SearchFilters = {};
  if (!raw || typeof raw !== 'object') return filters;

  if (typeof raw.created_after === 'string' && !Number.isNaN(Date.parse(raw.created_after))) {
    filters.created_after = new Date(raw.created_after).toISOString();
  }
  if (typeof raw.created_before === 'string' && !Number.isNaN(Date.parse(raw.created_before))) {
    filters.created_before = /^\d{4}-\d{2}-\d{2}$/.test(raw.created_before)
      ? `${raw.created_before}T23:59:59.999Z`
      : new Date(raw.created_before).toISOString();
  }
  if (isUuid(raw.author_id)) {
    filters.author_id = raw.author_id;
  }
  if (Array.isArray(raw.tags)) {
    const tags = raw.tags
      .filter((tag: any) => typeof tag === 'string')
      .map((tag: string) => tag.trim().slice(0, 50))
      .filter((tag: string) => tag.length > 0)
      .slice(0, 10);
    if (tags.length > 0) filters.tags = tags;
  }
  if (typeof raw.status === 'string' && STATUS_RE.test(raw.status)) {
    filters.status = raw.status;
  }
  const resourceType = raw.resource_type ?? raw.type;
  if (typeof resourceType === 'string' && RESOURCE_TYPE_RE.test(resourceType)) {
    filters.resource_type = resourceType;
  }
  return filters;
}

class ParamBuilder {
  params: any[] = [];
  add(value: any): string {
    this.params.push(value);
    return `$${this.params.length}`;
  }
}

const columnCache = new Map<string, Promise<Set<string>>>();

function getColumns(db: Pool, table: string): Promise<Set<string>> {
  const key = table;
  let pending = columnCache.get(key);
  if (!pending) {
    pending = db
      .query(`SELECT column_name FROM information_schema.columns WHERE table_name = $1`, [table])
      .then((res) => new Set(res.rows.map((row: any) => String(row.column_name))))
      .catch(() => new Set<string>());
    columnCache.set(key, pending);
  }
  return pending;
}

interface TypeSearchOutcome {
  results: SearchResult[];
  total: number;
}

class SearchService {
  async search(query: SearchQuery): Promise<SearchResponse> {
    const startTime = Date.now();
    const db = getDatabase();
    const type: SearchTypeFilter = SEARCH_TYPES.includes(query.type as SearchTypeFilter)
      ? (query.type as SearchTypeFilter)
      : 'all';
    const limit = Math.min(Math.max(Math.floor(query.limit || 20), 1), 100);
    const offset = Math.max(Math.floor(query.offset || 0), 0);
    const filters = sanitizeSearchFilters(query.filters);
    const requesterId = isUuid(query.requesterId) ? query.requesterId : undefined;
    const normalizedQuery = normalizeText(query.query || '');

    if (normalizedQuery.length < 2) {
      return { results: [], total: 0, query: query.query, took: 0, counts: { user: 0, project: 0, activity: 0, resource: 0 } };
    }

    const cached = await searchCacheService.getCachedResults(normalizedQuery, type, filters, requesterId, limit, offset);
    if (cached) {
      return {
        results: cached.results,
        total: cached.total,
        query: query.query,
        took: 0,
        counts: cached.counts as SearchResponse['counts']
      };
    }

    const fetchLimit = offset + limit;
    const outcomes = new Map<SearchContentType, TypeSearchOutcome>();

    const jobs: Array<Promise<void>> = [];
    if (type === 'all' || type === 'user') {
      jobs.push(this.searchUsers(db, normalizedQuery, fetchLimit, filters, requesterId).then((o) => { outcomes.set('user', o); }));
    }
    if (type === 'all' || type === 'project') {
      jobs.push(this.searchProjects(db, normalizedQuery, fetchLimit, filters, requesterId).then((o) => { outcomes.set('project', o); }));
    }
    if (type === 'all' || type === 'activity') {
      jobs.push(this.searchActivities(db, normalizedQuery, fetchLimit, filters, requesterId).then((o) => { outcomes.set('activity', o); }));
    }
    if (type === 'all' || type === 'resource') {
      jobs.push(this.searchResources(db, normalizedQuery, fetchLimit, filters, requesterId).then((o) => { outcomes.set('resource', o); }));
    }
    await Promise.all(jobs);

    const counts: Record<SearchContentType, number> = { user: 0, project: 0, activity: 0, resource: 0 };
    const merged: SearchResult[] = [];
    for (const contentType of CONTENT_TYPES) {
      const outcome = outcomes.get(contentType);
      if (outcome) {
        counts[contentType] = outcome.total;
        merged.push(...outcome.results);
      }
    }

    merged.sort((a, b) => {
      if (b.relevance_score !== a.relevance_score) return b.relevance_score - a.relevance_score;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    const total = CONTENT_TYPES.reduce((sum, t) => sum + counts[t], 0);
    const paginatedResults = merged.slice(offset, offset + limit);

    await searchCacheService.setCachedResults(
      normalizedQuery,
      type,
      filters,
      { results: paginatedResults, total, counts },
      requesterId,
      limit,
      offset,
      300
    );

    return {
      results: paginatedResults,
      total,
      query: query.query,
      took: Date.now() - startTime,
      counts
    };
  }

  async autocomplete(query: string, type: string = 'all', limit: number = 8, requesterId?: string): Promise<SearchResult[]> {
    if (!query || normalizeText(query).length < 2) {
      return [];
    }
    const response = await this.search({
      query: query.trim(),
      type: type as SearchQuery['type'],
      limit: Math.min(limit, 20),
      offset: 0,
      requesterId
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

  async searchWithFilters(query: string, filters: SearchFilters, type: string = 'all', limit: number = 50, offset: number = 0, requesterId?: string): Promise<SearchResponse> {
    return this.search({
      query,
      type: type as SearchQuery['type'],
      limit,
      offset,
      filters,
      requesterId
    });
  }

  private applyCommonFilters(conditions: string[], builder: ParamBuilder, filters: SearchFilters, creatorColumn: string): void {
    if (filters.created_after) {
      conditions.push(`created_at >= ${builder.add(filters.created_after)}::timestamptz`);
    }
    if (filters.created_before) {
      conditions.push(`created_at <= ${builder.add(filters.created_before)}::timestamptz`);
    }
    if (filters.author_id) {
      conditions.push(`${creatorColumn} = ${builder.add(filters.author_id)}::uuid`);
    }
  }

  private matchAndRank(builder: ParamBuilder, normalizedQuery: string, titleCol: string, descCol: string) {
    const qParam = builder.add(normalizedQuery);
    const likeParam = builder.add(`%${escapeLike(normalizedQuery)}%`);
    const titleNorm = sqlNormalizeExpr(titleCol);
    const descNorm = sqlNormalizeExpr(descCol);
    const match = `(
      search_vector @@ websearch_to_tsquery('simple', ${qParam})
      OR search_vector @@ websearch_to_tsquery('english', ${qParam})
      OR ${titleNorm} ILIKE ${likeParam}
      OR ${descNorm} ILIKE ${likeParam}
    )`;
    const rank = `(
      ts_rank(search_vector, websearch_to_tsquery('simple', ${qParam}))
      + ts_rank(search_vector, websearch_to_tsquery('english', ${qParam}))
      + (CASE WHEN ${titleNorm} ILIKE ${likeParam} THEN 0.5 ELSE 0 END)
      + (CASE WHEN ${descNorm} ILIKE ${likeParam} THEN 0.2 ELSE 0 END)
    )`;
    return { match, rank, qParam, likeParam };
  }

  private async runTypeQuery(
    db: Pool,
    table: string,
    selectSql: string,
    conditions: string[],
    builder: ParamBuilder,
    rankSql: string,
    fetchLimit: number,
    mapRow: (row: any) => SearchResult
  ): Promise<TypeSearchOutcome> {
    try {
      const whereClause = conditions.join(' AND ');
      const limitParam = builder.add(fetchLimit);
      const countPromise = db.query(
        `SELECT COUNT(*)::int AS total FROM ${table} WHERE ${whereClause}`,
        builder.params.slice(0, builder.params.length - 1)
      );
      const fetchPromise = db.query(
        `SELECT ${selectSql}, ${rankSql} AS rank FROM ${table} WHERE ${whereClause} ORDER BY rank DESC, created_at DESC LIMIT ${limitParam}`,
        builder.params
      );
      const [countRes, fetchRes] = await Promise.all([countPromise, fetchPromise]);
      return {
        results: fetchRes.rows.map(mapRow),
        total: Number(countRes.rows[0]?.total || 0)
      };
    } catch (error) {
      console.error(`${table} search error:`, error);
      return { results: [], total: 0 };
    }
  }

  private async searchUsers(db: Pool, normalizedQuery: string, fetchLimit: number, filters: SearchFilters, requesterId?: string): Promise<TypeSearchOutcome> {
    const builder = new ParamBuilder();
    const qParam = builder.add(normalizedQuery);
    const likeParam = builder.add(`%${escapeLike(normalizedQuery)}%`);
    const nameNorm = sqlNormalizeExpr('name');
    const displayNameNorm = sqlNormalizeExpr('display_name');
    const usernameNorm = sqlNormalizeExpr('username');
    const bioNorm = sqlNormalizeExpr('bio');

    const conditions: string[] = ['deleted_at IS NULL'];
    if (filters.status) {
      conditions.push(`status = ${builder.add(filters.status)}`);
    } else {
      conditions.push(`status = 'active'`);
    }

    let uidUuidParam = '';
    if (requesterId) {
      uidUuidParam = builder.add(requesterId);
      conditions.push(`(
        COALESCE(
          (
            SELECT COALESCE(
              us.value->'privacy'->>'profileVisibility',
              ps.value->>'profileVisibility',
              us.value->'privacy'->>'profile_visibility',
              ps.value->>'profile_visibility'
            )
            FROM settings us
            LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
            WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings'
            LIMIT 1
          ),
          (
            SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility')
            FROM settings ps
            WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings'
            LIMIT 1
          ),
          CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
          'public'
        ) = 'public'
        OR id = ${uidUuidParam}::uuid
        OR (
          COALESCE(
            (
              SELECT COALESCE(
                us.value->'privacy'->>'profileVisibility',
                ps.value->>'profileVisibility',
                us.value->'privacy'->>'profile_visibility',
                ps.value->>'profile_visibility'
              )
              FROM settings us
              LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
              WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings'
              LIMIT 1
            ),
            (
              SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility')
              FROM settings ps
              WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings'
              LIMIT 1
            ),
            CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
            'public'
          ) = 'contacts_only'
          AND EXISTS (
            SELECT 1 FROM follows f
            WHERE (f.follower_id = ${uidUuidParam}::uuid AND f.following_id = users.id)
               OR (f.follower_id = users.id AND f.following_id = ${uidUuidParam}::uuid)
          )
        )
      )`);
    } else {
      conditions.push(`(
        COALESCE(
          (
            SELECT COALESCE(
              us.value->'privacy'->>'profileVisibility',
              ps.value->>'profileVisibility',
              us.value->'privacy'->>'profile_visibility',
              ps.value->>'profile_visibility'
            )
            FROM settings us
            LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = us.user_id AND ps.key = 'privacy_settings'
            WHERE us.scope = 'user' AND us.user_id = users.id AND us.key = 'user_settings'
            LIMIT 1
          ),
          (
            SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility')
            FROM settings ps
            WHERE ps.scope = 'user' AND ps.user_id = users.id AND ps.key = 'privacy_settings'
            LIMIT 1
          ),
          CASE WHEN users.profile_visibility = 'friends' THEN 'contacts_only' ELSE users.profile_visibility END,
          'public'
        ) = 'public'
      )`);
    }

    const selfEmailMatch = requesterId
      ? `OR (id = ${uidUuidParam}::uuid AND ${sqlNormalizeExpr('email')} ILIKE ${likeParam})`
      : '';
    conditions.push(`(
      ${nameNorm} ILIKE ${likeParam}
      OR ${displayNameNorm} ILIKE ${likeParam}
      OR ${usernameNorm} ILIKE ${likeParam}
      OR ${bioNorm} ILIKE ${likeParam}
      OR search_vector @@ websearch_to_tsquery('simple', ${qParam})
      ${selfEmailMatch}
    )`);

    this.applyCommonFilters(conditions, builder, { ...filters, author_id: filters.author_id }, 'id');

    const rank = `(
      (CASE WHEN ${nameNorm} ILIKE ${likeParam} THEN 0.6 ELSE 0 END)
      + (CASE WHEN ${displayNameNorm} ILIKE ${likeParam} THEN 0.5 ELSE 0 END)
      + (CASE WHEN ${usernameNorm} ILIKE ${likeParam} THEN 0.4 ELSE 0 END)
      + (CASE WHEN ${bioNorm} ILIKE ${likeParam} THEN 0.1 ELSE 0 END)
      + ts_rank(search_vector, websearch_to_tsquery('simple', ${qParam})) * 0.5
    )`;

    return this.runTypeQuery(
      db,
      'users',
      `id, name, display_name, username, email, bio, profile_visibility, created_at`,
      conditions,
      builder,
      rank,
      fetchLimit,
      (row: any) => {
        const isSelf = Boolean(requesterId && row.id === requesterId);
        return {
          type: 'user' as const,
          id: row.id,
          title: getUserDisplayName({ ...row, id: undefined }, ''),
          description: isSelf ? row.email : (row.bio ? String(row.bio).slice(0, 300) : undefined),
          metadata: { username: row.username },
          relevance_score: Number(row.rank) || 0.1,
          created_at: row.created_at
        };
      }
    );
  }

  private async searchProjects(db: Pool, normalizedQuery: string, fetchLimit: number, filters: SearchFilters, requesterId?: string): Promise<TypeSearchOutcome> {
    const columns = await getColumns(db, 'projects');
    const builder = new ParamBuilder();
    const { match, rank } = this.matchAndRank(builder, normalizedQuery, 'title', 'description');

    const conditions: string[] = ['deleted_at IS NULL', match];
    let uidUuid = '';
    let uidText = '';
    if (requesterId) {
      uidUuid = builder.add(requesterId);
      uidText = builder.add(requesterId);
    }
    const aclParts: string[] = [`visibility = 'public'`];
    if (requesterId) {
      aclParts.push(`creator_id = ${uidUuid}::uuid`);
      if (columns.has('team')) {
        aclParts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(team) = 'array' THEN team ELSE '[]'::jsonb END) elem WHERE (elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText}) AND COALESCE(elem->'assignment'->>'masking', elem->>'masking', 'private') NOT IN ('rejected', 'hidden'))`);
      }
    }
    conditions.push(`(${aclParts.join(' OR ')})`);
    if (filters.status) {
      conditions.push(`status = ${builder.add(filters.status)}`);
    }
    conditions.push(requesterId
      ? `(status NOT IN ('draft', 'archived') OR creator_id = ${uidUuid}::uuid)`
      : `status NOT IN ('draft', 'archived')`);
    this.applyCommonFilters(conditions, builder, filters, 'creator_id');
    if (filters.tags && filters.tags.length > 0) {
      const tagsParam = builder.add(filters.tags);
      conditions.push(`(jsonb_typeof(metadata->'tags') IN ('array', 'object') AND metadata->'tags' ?| ${tagsParam})`);
    }

    return this.runTypeQuery(
      db,
      'projects',
      `id, title, description, visibility, status, created_at`,
      conditions,
      builder,
      rank,
      fetchLimit,
      (row: any) => ({
        type: 'project' as const,
        id: row.id,
        title: row.title,
        description: row.description ? String(row.description).slice(0, 300) : undefined,
        metadata: { status: row.status },
        relevance_score: Number(row.rank) || 0.1,
        created_at: row.created_at
      })
    );
  }

  private async searchActivities(db: Pool, normalizedQuery: string, fetchLimit: number, filters: SearchFilters, requesterId?: string): Promise<TypeSearchOutcome> {
    const columns = await getColumns(db, 'activities');
    const builder = new ParamBuilder();
    const { match, rank } = this.matchAndRank(builder, normalizedQuery, 'title', 'description');

    const conditions: string[] = ['deleted_at IS NULL', match];
    let uidUuid = '';
    let uidText = '';
    if (requesterId) {
      uidUuid = builder.add(requesterId);
      uidText = builder.add(requesterId);
    }
    const aclParts: string[] = [`visibility = 'public'`];
    if (requesterId) {
      aclParts.push(`creator_id = ${uidUuid}::uuid`);
      if (columns.has('acl')) {
        aclParts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(acl->'view') = 'array' THEN acl->'view' ELSE '[]'::jsonb END) elem WHERE elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText} OR elem#>>'{}' = ${uidText})`);
      }
      aclParts.push(`project_id IN (SELECT id FROM projects WHERE deleted_at IS NULL AND (visibility = 'public' OR creator_id = ${uidUuid}::uuid))`);
    }
    conditions.push(`(${aclParts.join(' OR ')})`);
    if (filters.status) {
      conditions.push(`status = ${builder.add(filters.status)}`);
    }
    conditions.push(requesterId
      ? `(status NOT IN ('draft', 'archived') OR creator_id = ${uidUuid}::uuid)`
      : `status NOT IN ('draft', 'archived')`);
    this.applyCommonFilters(conditions, builder, filters, 'creator_id');
    if (filters.tags && filters.tags.length > 0) {
      const tagsParam = builder.add(filters.tags);
      conditions.push(`(jsonb_typeof(metadata->'tags') IN ('array', 'object') AND metadata->'tags' ?| ${tagsParam})`);
    }

    return this.runTypeQuery(
      db,
      'activities',
      `id, title, description, visibility, status, created_at`,
      conditions,
      builder,
      rank,
      fetchLimit,
      (row: any) => ({
        type: 'activity' as const,
        id: row.id,
        title: row.title,
        description: row.description ? String(row.description).slice(0, 300) : undefined,
        metadata: { status: row.status },
        relevance_score: Number(row.rank) || 0.1,
        created_at: row.created_at
      })
    );
  }

  private async searchResources(db: Pool, normalizedQuery: string, fetchLimit: number, filters: SearchFilters, requesterId?: string): Promise<TypeSearchOutcome> {
    const columns = await getColumns(db, 'resources');
    const builder = new ParamBuilder();
    const { match, rank } = this.matchAndRank(builder, normalizedQuery, 'title', 'description');

    const conditions: string[] = ['deleted_at IS NULL', match];
    let uidUuid = '';
    let uidText = '';
    if (requesterId) {
      uidUuid = builder.add(requesterId);
      uidText = builder.add(requesterId);
    }
    const aclParts: string[] = [`visibility = 'public'`];
    if (requesterId) {
      aclParts.push(`creator_id = ${uidUuid}::uuid`);
      if (columns.has('acl')) {
        aclParts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(acl->'view') = 'array' THEN acl->'view' ELSE '[]'::jsonb END) elem WHERE elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText} OR elem#>>'{}' = ${uidText})`);
      }
      if (columns.has('users')) {
        aclParts.push(`EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(users) = 'array' THEN users ELSE '[]'::jsonb END) elem WHERE (elem->>'id' = ${uidText} OR elem->>'userId' = ${uidText} OR elem->>'user_id' = ${uidText} OR elem#>>'{}' = ${uidText}) AND COALESCE(elem->'assignment'->>'masking', elem->>'masking', 'private') NOT IN ('rejected', 'hidden'))`);
      }
      aclParts.push(`project_id IN (SELECT id FROM projects WHERE deleted_at IS NULL AND (visibility = 'public' OR creator_id = ${uidUuid}::uuid))`);
    }
    conditions.push(`(${aclParts.join(' OR ')})`);
    if (filters.status) {
      conditions.push(`status = ${builder.add(filters.status)}`);
    }
    conditions.push(requesterId
      ? `(status NOT IN ('draft', 'archived') OR creator_id = ${uidUuid}::uuid)`
      : `status NOT IN ('draft', 'archived')`);
    if (filters.resource_type) {
      conditions.push(`type = ${builder.add(filters.resource_type)}`);
    }
    this.applyCommonFilters(conditions, builder, filters, 'creator_id');
    if (filters.tags && filters.tags.length > 0) {
      if (columns.has('tags')) {
        conditions.push(`tags && ${builder.add(filters.tags)}::varchar[]`);
      } else {
        const tagsParam = builder.add(filters.tags);
        conditions.push(`(jsonb_typeof(metadata->'tags') IN ('array', 'object') AND metadata->'tags' ?| ${tagsParam})`);
      }
    }

    return this.runTypeQuery(
      db,
      'resources',
      `id, title, description, type, visibility, status, created_at`,
      conditions,
      builder,
      rank,
      fetchLimit,
      (row: any) => ({
        type: 'resource' as const,
        id: row.id,
        title: row.title,
        description: row.description ? String(row.description).slice(0, 300) : undefined,
        metadata: { status: row.status, ...(row.type ? { resource_type: row.type } : {}) },
        relevance_score: Number(row.rank) || 0.1,
        created_at: row.created_at
      })
    );
  }
}

export { SearchService };
export default new SearchService();
