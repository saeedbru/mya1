export interface SearchResult {
  type: 'user' | 'project' | 'activity' | 'resource';
  id: string;
  title: string;
  description?: string;
  metadata?: Record<string, any>;
  relevance_score: number;
  created_at: Date;
}

export interface SearchQuery {
  query: string;
  type?: 'all' | 'user' | 'project' | 'activity' | 'resource';
  limit?: number;
  offset?: number;
  filters?: SearchFilters;
  requesterId?: string;
}

export interface SearchFilters {
  created_after?: Date;
  created_before?: Date;
  author_id?: string;
  tags?: string[];
  visibility?: string;
  status?: string;
  project_domain?: string;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
}

export interface SearchSuggestion {
  id: string;
  text: string;
  type: 'user' | 'project' | 'activity' | 'resource';
  count?: number;
}

export interface SearchFiltersResponse {
  types: Record<string, number>;
  dateRange: { from: Date; to: Date };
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