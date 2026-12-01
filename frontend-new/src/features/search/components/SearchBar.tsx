import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, TextField, InputAdornment, IconButton, Paper, Chip, Popper, List, ListItem, ListItemText, CircularProgress } from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { searchService, SearchSuggestion } from '../services/search.service';

interface SearchBarProps {
  onSearch: (query: string, type?: string) => void;
  placeholder?: string;
  defaultValue?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({ onSearch, placeholder, defaultValue }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState(defaultValue || '');
  const [searchType, setSearchType] = useState<string>('all');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recentSearches, setRecentSearches] = useState<SearchSuggestion[]>([]);
  const anchorRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<number | null>(null);

  const fetchSuggestions = useCallback(async (searchQuery: string) => {
    if (!searchQuery || searchQuery.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setLoading(true);
    try {
      const results = await searchService.getSuggestions(searchQuery, searchType === 'all' ? undefined : searchType, 8);
      setSuggestions(results);
      setShowSuggestions(results.length > 0);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, [searchType]);

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (query.trim().length >= 2) {
      debounceTimer.current = window.setTimeout(() => {
        fetchSuggestions(query.trim());
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [query, fetchSuggestions]);

  useEffect(() => {
    const loadRecent = async () => {
      try {
        const recent = await searchService.getRecentSearches(5);
        setRecentSearches(recent);
      } catch {
        // ignore
      }
    };
    loadRecent();
  }, []);

  const handleSearch = (searchQuery: string) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    setShowSuggestions(false);
    onSearch(searchQuery, searchType);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch(query);
    }
  };

  const handleClear = () => {
    setQuery('');
    onSearch('', searchType);
  };

  const handleSuggestionClick = (suggestion: SearchSuggestion) => {
    setQuery(suggestion.text);
    handleSearch(suggestion.text);
  };

  const typeOptions = [
    { value: 'all', label: t('search_all') },
    { value: 'user', label: t('search_users') },
    { value: 'project', label: t('search_projects') },
    { value: 'activity', label: t('search_activities') },
    { value: 'resource', label: t('search_resources') }
  ];

  const displaySuggestions = query.trim().length < 2 && recentSearches.length > 0
    ? recentSearches
    : suggestions;

  return (
    <Box ref={anchorRef} sx={{ mb: { xs: 2, sm: 3 }, position: 'relative' }}>
      <Paper sx={{ p: { xs: 1.5, sm: 2 }, display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, flexDirection: { xs: 'column', sm: 'row' } }}>
        <TextField
          size="small"
          fullWidth
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyPress={handleKeyPress}
          onFocus={() => {
            if (displaySuggestions.length > 0) {
              setShowSuggestions(true);
            }
          }}
          onBlur={() => {
            setTimeout(() => setShowSuggestions(false), 200);
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                {loading ? <CircularProgress size={20} /> : <ManageSearchRoundedIcon />}
              </InputAdornment>
            ),
            endAdornment: query && (
              <InputAdornment position="end">
                <IconButton onClick={handleClear} size="small">
                  <CloseRoundedIcon />
                </IconButton>
              </InputAdornment>
            )
          }}
        />
        <Box sx={{ display: 'flex', gap: { xs: 0.5, sm: 1 }, flexWrap: 'wrap', justifyContent: { xs: 'center', sm: 'flex-start' } }}>
          {typeOptions.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              onClick={() => {
                setSearchType(option.value);
                onSearch(query, option.value);
              }}
              color={searchType === option.value ? 'primary' : 'default'}
              variant={searchType === option.value ? 'filled' : 'outlined'}
              clickable
            />
          ))}
        </Box>
      </Paper>

      {showSuggestions && (
        <Popper open={showSuggestions} anchorEl={anchorRef.current} placement="bottom-start" style={{ width: anchorRef.current?.offsetWidth, zIndex: 1300 }}>
          <Paper sx={{ maxHeight: 300, overflow: 'auto', mt: 0.5 }}>
            <List dense>
              {displaySuggestions.map((suggestion, index) => (
                <ListItem
                  key={`${suggestion.type}-${suggestion.id || index}`}
                  button
                  onClick={() => handleSuggestionClick(suggestion)}
                >
                  <ListItemText
                    primary={suggestion.text}
                    secondary={suggestion.type}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Popper>
      )}
    </Box>
  );
};

export default SearchBar;
