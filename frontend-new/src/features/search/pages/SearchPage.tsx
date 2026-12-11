import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Container, Paper, Typography, Alert, CircularProgress, Button, Pagination, Chip, LinearProgress, useMediaQuery, useTheme } from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import { SearchBar } from '../components/SearchBar';
import { SearchResults } from '../components/SearchResults';
import {
  searchService,
  SearchResult,
  SearchResponse,
  SearchTypeFilter,
  resultPath
} from '../services/search.service';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const PAGE_SIZE = 20;
const SEARCH_TYPES: SearchTypeFilter[] = ['all', 'user', 'project', 'activity', 'resource'];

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

  const updateParams = useCallback(
    (patch: {
      q?: string;
      type?: SearchTypeFilter;
      page?: number;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);

          for (const key of ['after', 'before', 'created_after', 'created_before', 'author', 'author_id', 'status', 'resource_type', 'rtype', 'tags']) {
            next.delete(key);
          }

          if (patch.q !== undefined) {
            if (patch.q.trim()) next.set('q', patch.q.trim());
            else next.delete('q');
          }
          if (patch.type !== undefined) {
            if (patch.type === 'all') next.delete('type');
            else next.set('type', patch.type);
          }
          if (patch.page !== undefined) {
            if (patch.page <= 1) next.delete('page');
            else next.set('page', String(patch.page));
          } else if (patch.q !== undefined || patch.type !== undefined) {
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

    searchService
      .search({
        query: urlQuery,
        type: searchType,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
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
  }, [urlQuery, searchType, page, retryCounter, t]);

  const liveTimerRef = useRef<number | null>(null);

  const handleSearch = useCallback(
    (query: string, type?: SearchTypeFilter) => {
      if (liveTimerRef.current) {
        window.clearTimeout(liveTimerRef.current);
        liveTimerRef.current = null;
      }
      updateParams({ q: query, type: type || searchType, page: 1 });
    },
    [updateParams, searchType]
  );

  const handleLiveQuery = useCallback(
    (value: string) => {
      if (liveTimerRef.current) {
        window.clearTimeout(liveTimerRef.current);
      }
      liveTimerRef.current = window.setTimeout(() => {
        liveTimerRef.current = null;
        const trimmed = value.trim();
        if (trimmed.length >= 2 || trimmed.length === 0) {
          updateParams({ q: trimmed, page: 1 });
        }
      }, 350);
    },
    [updateParams]
  );

  useEffect(() => {
    return () => {
      if (liveTimerRef.current) {
        window.clearTimeout(liveTimerRef.current);
      }
    };
  }, []);

  const handleTypeChange = useCallback(
    (type: SearchTypeFilter) => {
      updateParams({ type, page: 1 });
    },
    [updateParams]
  );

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
        onTypeChange={handleTypeChange}
        onQueryChange={handleLiveQuery}
        placeholder={t('search_placeholder')}
        defaultValue={urlQuery}
        defaultType={searchType}
        loading={loading}
      />

      <Box sx={{ minWidth: 0 }}>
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

          {loading && results.length === 0 && (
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

          {urlQuery && (!loading || results.length > 0) && (
            <Paper sx={{ p: { xs: 1.5, sm: 2 }, position: 'relative', overflow: 'hidden' }} aria-busy={loading || undefined}>
              {loading && (
                <LinearProgress
                  sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3 }}
                  aria-label={t('search_searching')}
                />
              )}
              <SearchResults
                results={results}
                total={total}
                query={urlQuery}
                took={took}
                onResultClick={handleResultClick}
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
      </Box>
    </Container>
  );
};

export default SearchPage;
