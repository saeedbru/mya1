import searchCache from '../cache/search.cache';
import searchService, { SEARCH_TYPES } from './search.service';
import { SearchSuggestion, SearchContentType } from '../types/search.types';

class SearchSuggestionService {
  async getSuggestions(query: string, type?: string, limit: number = 10, requesterId?: string): Promise<SearchSuggestion[]> {
    if (!query || query.trim().length < 2) return [];

    const safeType = type && SEARCH_TYPES.includes(type as any) ? type : 'all';
    const cappedLimit = Math.max(1, Math.min(limit || 10, 20));

    const results = await searchService.autocomplete(query, safeType, cappedLimit, requesterId);
    return results.map((result) => ({
      id: result.id,
      text: result.title,
      type: result.type as SearchContentType,
      count: undefined
    }));
  }

  async getRecentSearches(userId: string, limit: number = 10): Promise<SearchSuggestion[]> {
    return searchCache.getRecentSearches(userId, limit);
  }

  async saveSearch(userId: string, query: string, type: string): Promise<void> {
    if (query && query.trim().length >= 2) {
      const safeType = type && SEARCH_TYPES.includes(type as any) ? type : 'all';
      await searchCache.saveSearchQuery(userId, query.trim(), safeType);
    }
  }

  async getPopularSearches(limit: number = 10): Promise<SearchSuggestion[]> {
    return searchCache.getPopularSearches(limit);
  }

  async getRelatedSearches(query: string, limit: number = 5): Promise<SearchSuggestion[]> {
    try {
      const popularSearches = await searchCache.getPopularSearches(50);
      const queryLower = query.toLowerCase();

      return popularSearches
        .filter(s => s.text.toLowerCase().includes(queryLower) || queryLower.includes(s.text.toLowerCase()))
        .slice(0, limit);
    } catch (error) {
      console.error('Related searches error:', error);
      return [];
    }
  }
}

export { SearchSuggestionService };
export default new SearchSuggestionService();
