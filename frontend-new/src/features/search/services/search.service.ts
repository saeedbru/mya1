import { apiClient } from '@/utils/api';

export interface SearchResult {
  type: 'user' | 'project' | 'activity' | 'resource';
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
}

export interface SearchQuery {
  query: string;
  type?: 'all' | 'user' | 'project' | 'activity' | 'resource';
  limit?: number;
  offset?: number;
  filters?: {
    created_after?: string;
    created_before?: string;
    author_id?: string;
    tags?: string[];
    visibility?: string;
    status?: string;
    project_domain?: string;
  };
}

export interface SearchSuggestion {
  id: string;
  text: string;
  type: 'user' | 'project' | 'activity' | 'resource';
  count?: number;
}

export const searchService = {
  async search(query: SearchQuery): Promise<SearchResponse> {
    const response = await apiClient.get('/search', {
      params: {
        q: query.query,
        type: query.type,
        limit: query.limit,
        offset: query.offset,
        filters: query.filters ? JSON.stringify(query.filters) : undefined
      }
    });
    return response.data;
  },

  async searchUsers(query: string, limit = 50, offset = 0): Promise<SearchResponse> {
    const response = await apiClient.get('/search/users', {
      params: { q: query, limit, offset }
    });
    return response.data;
  },

  async searchProjects(query: string, limit = 50, offset = 0): Promise<SearchResponse> {
    const response = await apiClient.get('/search/projects', {
      params: { q: query, limit, offset }
    });
    return response.data;
  },

  async searchActivities(query: string, limit = 50, offset = 0): Promise<SearchResponse> {
    const response = await apiClient.get('/search/activities', {
      params: { q: query, limit, offset }
    });
    return response.data;
  },

  async searchResources(query: string, limit = 50, offset = 0): Promise<SearchResponse> {
    const response = await apiClient.get('/search/resources', {
      params: { q: query, limit, offset }
    });
    return response.data;
  },

  async getSuggestions(query: string, type?: string, limit = 10): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/suggestions', {
      params: { q: query, type, limit }
    });
    return response.data.suggestions || [];
  },

  async getRecentSearches(limit = 10): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/recent', { params: { limit } });
    return response.data.searches || [];
  },

  async getPopularSearches(limit = 10): Promise<SearchSuggestion[]> {
    const response = await apiClient.get('/search/popular', { params: { limit } });
    return response.data.searches || [];
  },

  async saveSearch(query: string, type: string): Promise<void> {
    try {
      await apiClient.post('/search/recent', { query, type });
    } catch {
      // silently fail
    }
  },

  async getFilters(type: string = 'all'): Promise<any> {
    const response = await apiClient.get('/search/filters', { params: { type } });
    return response.data;
  },

  async getAnalytics(): Promise<any> {
    const response = await apiClient.get('/search/analytics');
    return response.data;
  }
};
