import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SearchResult, SearchSuggestion } from '../services/search.service';

interface SearchState {
  results: SearchResult[];
  currentQuery: string;
  suggestions: SearchSuggestion[];
  recentSearches: SearchSuggestion[];
  popularSearches: SearchSuggestion[];
  availableFilters: any;
  searchType: string;
  total: number;
  took: number;
  isLoading: boolean;
  error: string | null;
  setResults: (results: SearchResult[]) => void;
  setCurrentQuery: (query: string) => void;
  setSuggestions: (suggestions: SearchSuggestion[]) => void;
  setRecentSearches: (searches: SearchSuggestion[]) => void;
  setPopularSearches: (searches: SearchSuggestion[]) => void;
  setAvailableFilters: (filters: any) => void;
  setSearchType: (type: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearSearch: () => void;
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      results: [],
      currentQuery: '',
      suggestions: [],
      recentSearches: [],
      popularSearches: [],
      availableFilters: null,
      searchType: 'all',
      total: 0,
      took: 0,
      isLoading: false,
      error: null,

      setResults: (results) =>
        set({
          results,
          error: null,
        }),

      setCurrentQuery: (currentQuery) =>
        set({
          currentQuery,
        }),

      setSuggestions: (suggestions) =>
        set({
          suggestions,
        }),

      setRecentSearches: (recentSearches) =>
        set({
          recentSearches,
        }),

      setPopularSearches: (popularSearches) =>
        set({
          popularSearches,
        }),

      setAvailableFilters: (availableFilters) =>
        set({
          availableFilters,
        }),

      setSearchType: (searchType) =>
        set({
          searchType,
        }),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setError: (error) =>
        set({
          error,
        }),

      clearSearch: () =>
        set({
          results: [],
          currentQuery: '',
          suggestions: [],
          total: 0,
          took: 0,
          isLoading: false,
          error: null,
        }),
    }),
    {
      name: 'search-storage',
      partialize: (state) => ({
        recentSearches: state.recentSearches,
        searchType: state.searchType,
      }),
    }
  )
);

