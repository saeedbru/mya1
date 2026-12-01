import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Container, Paper, Typography, Alert, CircularProgress } from '@mui/material';
import { SearchBar } from '../components/SearchBar';
import { SearchResults } from '../components/SearchResults';
import { SearchFilters } from '../components/SearchFilters';
import { searchService, SearchResult, SearchResponse } from '../services/search.service';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [took, setTook] = useState(0);
  const [currentQuery, setCurrentQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<any>({});
  const [availableFilters, setAvailableFilters] = useState<any>(null);
  const [searchType, setSearchType] = useState('all');

  const urlQuery = searchParams.get('q') || '';
  const searchedUrlQueryRef = useRef<string | null>(null);

  useEffect(() => {
    const loadFilters = async () => {
      try {
        const data = await searchService.getFilters(searchType);
        setAvailableFilters(data);
      } catch {
        // ignore
      }
    };
    loadFilters();
  }, [searchType]);

  const handleSearch = useCallback(async (query: string, type?: string) => {
    if (!query.trim()) {
      setResults([]);
      setTotal(0);
      setCurrentQuery('');
      setError('');
      return;
    }

    if (type) {
      setSearchType(type);
    }

    setLoading(true);
    setCurrentQuery(query);
    setError('');

    try {
      const response: SearchResponse = await searchService.search({
        query,
        type: (type || searchType) as any,
        limit: 50,
        offset: 0,
        filters: Object.keys(filters).length > 0 ? filters : undefined
      });

      setResults(response.results || []);
      setTotal(response.total || 0);
      setTook(response.took || 0);
    } catch (error) {
      console.error('ManageSearchRounded error:', error);
      setResults([]);
      setTotal(0);
      setError(t('search_failed'));
    } finally {
      setLoading(false);
    }
  }, [filters, searchType, t]);

  const handleFilterChange = (newFilters: any) => {
    setFilters(newFilters);
    if (currentQuery) {
      handleSearch(currentQuery, searchType);
    }
  };

  const handleResultClick = (result: SearchResult) => {
    switch (result.type) {
      case 'user':
        navigate(`/users/${result.id}`);
        break;
      case 'project':
        navigate(`/projects/${result.id}`);
        break;
      case 'resource':
        navigate(`/resources/${result.id}`);
        break;
      default:
        navigate('/home');
    }
  };

  useEffect(() => {
    if (urlQuery && urlQuery !== searchedUrlQueryRef.current) {
      searchedUrlQueryRef.current = urlQuery;
      handleSearch(urlQuery);
    }
  }, [urlQuery, handleSearch]);

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 3, sm: 4, md: 5 } }}>
      <Box sx={{ mb: { xs: 2, sm: 3, md: 4 } }}>
        <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }} gutterBottom>
          {t('search_title')}
        </Typography>
      </Box>

      <SearchBar key={urlQuery} onSearch={handleSearch} placeholder={t('search_placeholder')} defaultValue={urlQuery} />

      <SearchFilters filters={filters} onFilterChange={handleFilterChange} availableFilters={availableFilters} />

      {error && (
        <Alert severity="error" sx={{ mb: { xs: 2, sm: 3 } }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {loading && (
        <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
          <CircularProgress size={24} />
          <Typography variant="body2" color="text.secondary">
            {t('search_searching')}
          </Typography>
        </Box>
      )}

      {!loading && currentQuery && (
        <Paper sx={{ mt: { xs: 2, sm: 3 }, p: { xs: 1.5, sm: 2 } }}>
          <SearchResults results={results} total={total} query={currentQuery} took={took} onResultClick={handleResultClick} />
        </Paper>
      )}

      {!loading && !currentQuery && (
        <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' }, color: 'text.secondary', mb: 1 }}>
            {t('search_enter_query')}
          </Typography>
        </Box>
      )}
    </Container>
  );
};

export default SearchPage;
