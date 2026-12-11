import { apiClient } from '@/utils/api';

export type SearchContentType = 'user' | 'project' | 'activity' | 'resource';
export type SearchTypeFilter = 'all' | SearchContentType;

export interface SearchResult {
  type: SearchContentType;
  id: string;
  title: string;
  description?: string;
  metadata?: Record<string, any>;
  relevance_score: number;
  created_at: string;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
  counts?: Record<SearchContentType, number>;
}

export interface SearchFilters {
  created_after?: string;
  created_before?: string;
  author_id?: string;
  tags?: string[];
  status?: string;
  resource_type?: string;
}

export interface SearchQuery {
  query: string;
  type?: SearchTypeFilter;
  limit?: number;
  offset?: number;
  filters?: SearchFilters;
  signal?: AbortSignal;
}

export interface SearchSuggestion {
  id: string;
  text: string;
  title?: string;
  type: SearchContentType | 'query';
  count?: number;
}

export interface AvailableFilters {
  types: Record<string, number>;
  dateRange: { from: string | null; to: string | null };
  authors: Array<{ id: string; name: string; count: number }>;
  tags: Array<{ name: string; count: number }>;
  statuses: Array<{ value: string; label: string; count: number }>;
}

export function resultPath(result: { type: string; id: string }): string {
  switch (result.type) {
    case 'user':
      return `/users/${result.id}`;
    case 'project':
      return `/projects/${result.id}`;
    case 'activity':
      return `/activities/${result.id}`;
    case 'resource':
      return `/resources/${result.id}`;
    default:
      return '/search';
  }
}

export const searchService = {
  async search(query: SearchQuery): Promise<SearchResponse> {
    const response = await apiClient.get('/search', {
      params: {
        q: query.query,
        type: query.type,
        limit: query.limit,
        offset: query.offset,
        filters: query.filters && Object.keys(query.filters).length > 0 ? JSON.stringify(query.filters) : undefined
      },
      signal: query.signal
    });
    return response.data;
  },

  async searchUsers(query: string, limit = 50, offset = 0, signal?: AbortSignal): Promise<SearchResponse> {
    const response = await apiClient.get('/search/users', {
      params: { q: query, limit, offset },
      signal
    });
    return response.data;
  },

  async searchProjects(query: string, limit = 50, offset = 0, signal?: AbortSignal): Promise<SearchResponse> {
    const response = await apiClient.get('/search/projects', {
      params: { q: query, limit, offset },
      signal
    });
    return response.data;
  },

  async searchActivities(query: string, limit = 50, offset = 0, signal?: AbortSignal): Promise<SearchResponse> {
    const response = await apiClient.get('/search/activities', {
      params: { q: query, limit, offset },
      signal
    });
    return response.data;
  },

  async searchResources(query: string, limit = 50, offset = 0, signal?: AbortSignal): Promise<SearchResponse> {
    const response = await apiClient.get('/search/resources', {
      params: { q: query, limit, offset },
      signal
    });
    return response.data;
  },

  async getSuggestions(query: string, type?: string, limit = 10, signal?: AbortSignal): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/suggestions', {
      params: { q: query, type, limit },
      signal
    });
    const raw = response.data.suggestions || [];
    return raw.map((item: any) => ({
      id: item.id || '',
      text: item.text || item.title || '',
      title: item.title,
      type: item.type,
      count: item.count
    }));
  },

  async getRecentSearches(limit = 10, signal?: AbortSignal): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/recent', { params: { limit }, signal });
    return response.data.searches || [];
  },

  async getPopularSearches(limit = 10, signal?: AbortSignal): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/popular', { params: { limit }, signal });
    return response.data.searches || [];
  },

  async saveSearch(query: string, type: string): Promise<void> {
    try {
      await apiClient.post('/search/recent', { query, type });
    } catch {
      // silently fail
    }
  },

  async getFilters(type: string = 'all', signal?: AbortSignal, queryText?: string): Promise<AvailableFilters> {
    const response = await apiClient.get('/search/filters', {
      params: { type, q: queryText && queryText.trim().length >= 2 ? queryText.trim() : undefined },
      signal
    });
    return response.data;
  },

  async getAnalytics(signal?: AbortSignal): Promise<any> {
    const response = await apiClient.get('/search/analytics', { signal });
    return response.data;
  }
};
