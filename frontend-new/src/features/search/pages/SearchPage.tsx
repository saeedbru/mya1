import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Container, Paper, Typography, Alert, CircularProgress, Button, Pagination, Grid, Chip, useMediaQuery, useTheme } from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import { SearchBar } from '../components/SearchBar';
import { SearchResults } from '../components/SearchResults';
import { SearchFilters } from '../components/SearchFilters';
import {
  searchService,
  SearchResult,
  SearchResponse,
  SearchFilters as SearchFiltersState,
  SearchTypeFilter,
  AvailableFilters,
  resultPath
} from '../services/search.service';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const PAGE_SIZE = 20;
const SEARCH_TYPES: SearchTypeFilter[] = ['all', 'user', 'project', 'activity', 'resource'];

function parseFilters(params: URLSearchParams): SearchFiltersState {
  const filters: SearchFiltersState = {};
  const createdAfter = params.get('after') || params.get('created_after');
  const createdBefore = params.get('before') || params.get('created_before');
  const authorId = params.get('author');
  const status = params.get('status');
  const resourceType = params.get('resource_type') || params.get('rtype');
  const tagsRaw = params.get('tags');
  if (createdAfter) filters.created_after = createdAfter;
  if (createdBefore) filters.created_before = createdBefore;
  if (authorId) filters.author_id = authorId;
  if (status) filters.status = status;
  if (resourceType) filters.resource_type = resourceType;
  if (tagsRaw) {
    const tags = tagsRaw.split(',').map((tag) => tag.trim()).filter(Boolean);
    if (tags.length > 0) filters.tags = tags;
  }
  return filters;
}

function filtersToParams(filters: SearchFiltersState): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.created_after) out.after = filters.created_after;
  if (filters.created_before) out.before = filters.created_before;
  if (filters.author_id) out.author = filters.author_id;
  if (filters.status) out.status = filters.status;
  if (filters.resource_type) out.resource_type = filters.resource_type;
  if (filters.tags && filters.tags.length > 0) out.tags = filters.tags.join(',');
  return out;
}

function hasFilters(filters: SearchFiltersState): boolean {
  return Object.values(filters).some((value) => {
    if (Array.isArray(value)) return value.length > 0;
    return Boolean(value);
  });
}

const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [took, setTook] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [availableFilters, setAvailableFilters] = useState<AvailableFilters | null>(null);
  const [popularSearches, setPopularSearches] = useState<string[]>([]);
  const [retryCounter, setRetryCounter] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const requestSeq = useRef(0);

  const urlQuery = searchParams.get('q') || '';
  const urlTypeRaw = searchParams.get('type') || 'all';
  const searchType: SearchTypeFilter = SEARCH_TYPES.includes(urlTypeRaw as SearchTypeFilter)
    ? (urlTypeRaw as SearchTypeFilter)
    : 'all';
  const page = Math.max(parseInt(searchParams.get('page') || '1', 10) || 1, 1);
  const filters = parseFilters(searchParams);
  const filtersKey = JSON.stringify(filters);
  const activeFilters = hasFilters(filters);

  const updateParams = useCallback(
    (patch: {
      q?: string;
      type?: SearchTypeFilter;
      filters?: SearchFiltersState;
      filterPatch?: Partial<SearchFiltersState>;
      page?: number;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);

          if (patch.q !== undefined) {
            if (patch.q.trim()) next.set('q', patch.q.trim());
            else next.delete('q');
          }
          if (patch.type !== undefined) {
            if (patch.type === 'all') next.delete('type');
            else next.set('type', patch.type);
          }
          if (patch.filters !== undefined || patch.filterPatch !== undefined) {
            const nextFilters: SearchFiltersState = patch.filterPatch
              ? { ...parseFilters(prev), ...patch.filterPatch }
              : { ...(patch.filters || {}) };
            if (patch.filterPatch) {
              const assignable = nextFilters as Record<string, string | string[] | undefined>;
              for (const [key, value] of Object.entries(patch.filterPatch)) {
                if (value === undefined || (Array.isArray(value) && value.length === 0) || value === '') {
                  delete assignable[key];
                }
              }
            }
            for (const key of ['after', 'before', 'created_after', 'created_before', 'author', 'author_id', 'status', 'resource_type', 'rtype', 'tags']) {
              next.delete(key);
            }
            const filterParams = filtersToParams(nextFilters);
            for (const [key, value] of Object.entries(filterParams)) {
              next.set(key, value);
            }
          }
          if (patch.page !== undefined) {
            if (patch.page <= 1) next.delete('page');
            else next.set('page', String(patch.page));
          } else if (patch.q !== undefined || patch.type !== undefined || patch.filters !== undefined || patch.filterPatch !== undefined) {
            next.delete('page');
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    const controller = new AbortController();
    searchService
      .getFilters(searchType, controller.signal, urlQuery)
      .then((data) => setAvailableFilters(data))
      .catch(() => {
        setAvailableFilters({
          types: {},
          dateRange: { from: null, to: null },
          authors: [],
          tags: [],
          statuses: []
        });
      });
    return () => controller.abort();
  }, [searchType, urlQuery]);

  useEffect(() => {
    if (urlQuery.trim()) return;
    const controller = new AbortController();
    searchService
      .getPopularSearches(6, controller.signal)
      .then((items) => setPopularSearches((items || []).map((item) => item.text).filter(Boolean)))
      .catch(() => {});
    return () => controller.abort();
  }, [urlQuery]);

  useEffect(() => {
    if (!urlQuery.trim()) {
      setResults([]);
      setTotal(0);
      setTook(0);
      setError('');
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');

    const currentFilters = JSON.parse(filtersKey) as SearchFiltersState;
    searchService
      .search({
        query: urlQuery,
        type: searchType,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
        filters: Object.keys(currentFilters).length > 0 ? currentFilters : undefined,
        signal: controller.signal
      })
      .then((response: SearchResponse) => {
        if (seq !== requestSeq.current) return;
        setResults(response.results || []);
        setTotal(response.total || 0);
        setTook(response.took || 0);
      })
      .catch(() => {
        if (seq !== requestSeq.current) return;
        setResults([]);
        setTotal(0);
        setError(t('search_failed'));
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [urlQuery, searchType, page, filtersKey, retryCounter, t]);

  const handleSearch = useCallback(
    (query: string, type?: SearchTypeFilter) => {
      updateParams({ q: query, type: type || searchType, page: 1 });
    },
    [updateParams, searchType]
  );

  const handleTypeChange = useCallback(
    (type: SearchTypeFilter) => {
      updateParams({ type, page: 1 });
    },
    [updateParams]
  );

  const handleFilterChange = useCallback(
    (patch: Partial<SearchFiltersState>) => {
      updateParams({ filterPatch: patch, page: 1 });
    },
    [updateParams]
  );

  const handleClearFilters = useCallback(() => {
    updateParams({ filters: {}, page: 1 });
  }, [updateParams]);

  const handleResultClick = (result: SearchResult) => {
    navigate(resultPath(result));
  };

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 2, sm: 4, md: 5 } }}>
      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }} gutterBottom>
          {t('search_title')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('search_hint_types')}
        </Typography>
      </Box>

      <SearchBar
        onSearch={handleSearch}
        placeholder={t('search_placeholder')}
        defaultValue={urlQuery}
        defaultType={searchType}
      />

      <Grid container spacing={{ xs: 2, md: 3 }} alignItems="flex-start">
        <Grid item xs={12} md={4} lg={3}>
          <Box sx={{ position: { md: 'sticky' }, top: { md: 16 } }}>
            <SearchFilters
              filters={filters}
              onFilterChange={handleFilterChange}
              onClearFilters={handleClearFilters}
              availableFilters={availableFilters}
              searchType={searchType}
              onTypeChange={handleTypeChange}
            />
          </Box>
        </Grid>

        <Grid item xs={12} md={8} lg={9} sx={{ minWidth: 0 }}>
          {error && (
            <Alert
              severity="error"
              sx={{ mb: { xs: 2, sm: 3 } }}
              action={
                <Button
                  color="inherit"
                  size="small"
                  startIcon={<RefreshRoundedIcon />}
                  onClick={() => {
                    setError('');
                    setRetryCounter((value) => value + 1);
                  }}
                  sx={{ minHeight: 36 }}
                >
                  {t('search_retry')}
                </Button>
              }
            >
              {error}
            </Alert>
          )}

          {loading && (
            <Box
              aria-busy="true"
              sx={{
                py: { xs: 4, sm: 6 },
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1.5
              }}
            >
              <CircularProgress size={28} />
              <Typography variant="body2" color="text.secondary">
                {t('search_searching')}
              </Typography>
            </Box>
          )}

          {!loading && urlQuery && (
            <Paper sx={{ p: { xs: 1.5, sm: 2 } }}>
              <SearchResults
                results={results}
                total={total}
                query={urlQuery}
                took={took}
                onResultClick={handleResultClick}
                hasActiveFilters={activeFilters}
                onClearFilters={handleClearFilters}
              />
              {total > PAGE_SIZE && (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, mt: 3, pb: 1 }}>
                  <Pagination
                    count={totalPages}
                    page={page}
                    onChange={(_event, value) => updateParams({ page: value })}
                    color="primary"
                    size={isSmallScreen ? 'small' : 'medium'}
                    aria-label={t('search_results')}
                    showFirstButton={!isSmallScreen}
                    showLastButton={!isSmallScreen}
                    sx={{ '& .MuiPagination-ul': { flexWrap: 'wrap', justifyContent: 'center' } }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {t('search_showing_range', {
                      from: total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1,
                      to: Math.min(page * PAGE_SIZE, total),
                      total
                    })}
                  </Typography>
                </Box>
              )}
            </Paper>
          )}

          {!loading && !urlQuery && (
            <Paper sx={{ py: { xs: 4, sm: 6 }, px: 2, textAlign: 'center' }}>
              <ManageSearchRoundedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="h6" sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' }, color: 'text.secondary', mb: 1 }}>
                {t('search_enter_query')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('search_hint_types')}
              </Typography>
              {popularSearches.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, fontWeight: 600 }}>
                    {t('search_popular')}
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, justifyContent: 'center' }}>
                    {popularSearches.map((term) => (
                      <Chip
                        key={term}
                        label={term}
                        variant="outlined"
                        clickable
                        onClick={() => handleSearch(term)}
                        sx={{ minHeight: 36, maxWidth: '100%' }}
                      />
                    ))}
                  </Box>
                </Box>
              )}
            </Paper>
          )}
        </Grid>
      </Grid>
    </Container>
  );
};

export default SearchPage;
