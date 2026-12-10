export type SearchContentType = 'user' | 'project' | 'activity' | 'resource';
export type SearchTypeFilter = 'all' | SearchContentType;

export interface SearchResult {
  type: SearchContentType;
  id: string;
  title: string;
  description?: string;
  metadata?: Record<string, any>;
  relevance_score: number;
  created_at: Date;
}

export interface SearchQuery {
  query: string;
  type?: SearchTypeFilter;
  limit?: number;
  offset?: number;
  filters?: SearchFilters;
  requesterId?: string;
}

export interface SearchFilters {
  created_after?: string;
  created_before?: string;
  author_id?: string;
  tags?: string[];
  status?: string;
  resource_type?: string;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
  counts?: Record<SearchContentType, number>;
}

export interface SearchSuggestion {
  id: string;
  text: string;
  type: SearchContentType | 'query';
  count?: number;
}

export interface SearchFiltersResponse {
  types: Record<string, number>;
  dateRange: { from: string | null; to: string | null };
  authors: Array<{ id: string; name: string; count: number }>;
  tags: Array<{ name: string; count: number }>;
  statuses: Array<{ value: string; label: string; count: number }>;
}

export interface HighlightOptions {
  preTag?: string;
  postTag?: string;
  maxLength?: number;
}

export interface SearchAnalytics {
  totalQueries: number;
  zeroResultQueries: number;
  averageResponseTime: number;
  popularQueries: Array<{ query: string; count: number }>;
  queriesByType: Record<string, number>;
  dailyStats: Array<{ date: string; count: number }>;
}
