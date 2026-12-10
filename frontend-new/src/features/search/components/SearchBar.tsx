import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  TextField,
  InputAdornment,
  IconButton,
  Paper,
  Chip,
  Popper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Typography
} from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import HistoryIcon from '@mui/icons-material/History';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import { useNavigate } from 'react-router-dom';
import { searchService, SearchSuggestion, SearchTypeFilter, resultPath } from '../services/search.service';

interface SearchBarProps {
  onSearch: (query: string, type?: SearchTypeFilter) => void;
  onTypeChange?: (type: SearchTypeFilter) => void;
  placeholder?: string;
  defaultValue?: string;
  defaultType?: SearchTypeFilter;
}

const typeIcon = (type?: string) => {
  switch (type) {
    case 'user': return <PersonRoundedIcon fontSize="small" />;
    case 'project': return <FolderRoundedIcon fontSize="small" />;
    case 'activity': return <TaskAltRoundedIcon fontSize="small" />;
    case 'resource': return <DescriptionRoundedIcon fontSize="small" />;
    default: return <HistoryIcon fontSize="small" />;
  }
};

export const SearchBar: React.FC<SearchBarProps> = ({ onSearch, onTypeChange, placeholder, defaultValue, defaultType }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState(defaultValue || '');
  const [searchType, setSearchType] = useState<SearchTypeFilter>(defaultType || 'all');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestionError, setSuggestionError] = useState(false);
  const [recentSearches, setRecentSearches] = useState<SearchSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<number | null>(null);
  const requestSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setQuery(defaultValue || '');
  }, [defaultValue]);

  useEffect(() => {
    if (defaultType) setSearchType(defaultType);
  }, [defaultType]);

  useEffect(() => {
    const controller = new AbortController();
    searchService
      .getRecentSearches(5, controller.signal)
      .then((recent) => setRecentSearches(recent || []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const fetchSuggestions = useCallback(
    async (searchQuery: string, type: SearchTypeFilter) => {
      if (!searchQuery || searchQuery.trim().length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        setSuggestionError(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeq.current;
      setLoading(true);
      setSuggestionError(false);
      try {
        const results = await searchService.getSuggestions(
          searchQuery.trim(),
          type === 'all' ? undefined : type,
          8,
          controller.signal
        );
        if (seq !== requestSeq.current) return;
        setSuggestions(results);
        setActiveIndex(results.length > 0 ? 0 : -1);
        setShowSuggestions(true);
      } catch {
        if (seq !== requestSeq.current) return;
        setSuggestions([]);
        setSuggestionError(true);
        setShowSuggestions(true);
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (query.trim().length >= 2) {
      debounceTimer.current = window.setTimeout(() => {
        fetchSuggestions(query.trim(), searchType);
      }, 300);
    } else {
      requestSeq.current += 1;
      abortRef.current?.abort();
      setSuggestions([]);
      setShowSuggestions(false);
      setSuggestionError(false);
      setLoading(false);
      setActiveIndex(-1);
    }

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [query, searchType, fetchSuggestions]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSearch = useCallback(
    (searchQuery: string, type: SearchTypeFilter = searchType) => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      requestSeq.current += 1;
      abortRef.current?.abort();
      setShowSuggestions(false);
      onSearch(searchQuery, type);
    },
    [onSearch, searchType]
  );

  const displaySuggestions = query.trim().length < 2 && recentSearches.length > 0 ? recentSearches : suggestions;
  const effectiveActiveIndex = activeIndex >= 0 && activeIndex < displaySuggestions.length ? activeIndex : -1;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (displaySuggestions.length === 0) return;
      setShowSuggestions(true);
      setActiveIndex((prev) => (prev + 1) % displaySuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (displaySuggestions.length === 0) return;
      setShowSuggestions(true);
      setActiveIndex((prev) => (prev <= 0 ? displaySuggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const active = effectiveActiveIndex >= 0 ? displaySuggestions[effectiveActiveIndex] : undefined;
      if (active && query.trim().length >= 2) {
        handleSuggestionPick(active);
      } else {
        handleSearch(query);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  };

  const handleClear = () => {
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
    onSearch('', searchType);
  };

  const handleSuggestionPick = (suggestion: SearchSuggestion) => {
    const text = suggestion.text || suggestion.title || '';
    if (
      suggestion.id &&
      (suggestion.type === 'user' || suggestion.type === 'project' || suggestion.type === 'activity' || suggestion.type === 'resource')
    ) {
      setShowSuggestions(false);
      navigate(resultPath(suggestion));
      return;
    }
    setQuery(text);
    handleSearch(text);
  };

  const handleTypeSelect = (value: SearchTypeFilter) => {
    setSearchType(value);
    if (onTypeChange) {
      onTypeChange(value);
    } else {
      onSearch(query, value);
    }
  };

  const typeOptions: Array<{ value: SearchTypeFilter; label: string }> = [
    { value: 'all', label: t('search_all') },
    { value: 'user', label: t('search_users') },
    { value: 'project', label: t('search_projects') },
    { value: 'activity', label: t('search_activities') },
    { value: 'resource', label: t('search_resources') }
  ];

  return (
    <Box ref={anchorRef} sx={{ mb: { xs: 2, sm: 3 }, position: 'relative' }}>
      <Paper
        sx={{
          p: { xs: 1.5, sm: 2 },
          display: 'flex',
          alignItems: 'center',
          gap: { xs: 1, sm: 2 },
          flexDirection: { xs: 'column', sm: 'row' }
        }}
      >
        <TextField
          inputRef={inputRef}
          size="medium"
          fullWidth
          placeholder={placeholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (displaySuggestions.length > 0 || suggestionError) {
              setShowSuggestions(true);
            }
          }}
          onBlur={() => {
            window.setTimeout(() => setShowSuggestions(false), 200);
          }}
          inputProps={{
            role: 'combobox',
            'aria-expanded': showSuggestions,
            'aria-controls': 'search-bar-suggestions',
            'aria-activedescendant':
              effectiveActiveIndex >= 0 ? `search-bar-suggestion-${effectiveActiveIndex}` : undefined,
            'aria-label': t('search_title')
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                {loading ? <CircularProgress size={20} /> : <ManageSearchRoundedIcon />}
              </InputAdornment>
            ),
            endAdornment: query ? (
              <InputAdornment position="end">
                <IconButton onClick={handleClear} size="small" aria-label={t('search_clear_query')} sx={{ minWidth: 44, minHeight: 44 }}>
                  <CloseRoundedIcon />
                </IconButton>
              </InputAdornment>
            ) : undefined
          }}
          sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
        />
        <Box
          sx={{
            display: 'flex',
            gap: { xs: 0.5, sm: 1 },
            flexWrap: 'wrap',
            justifyContent: { xs: 'center', sm: 'flex-start' },
            width: { xs: '100%', sm: 'auto' }
          }}
          role="group"
          aria-label={t('search_content_type')}
        >
          {typeOptions.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              onClick={() => handleTypeSelect(option.value)}
              color={searchType === option.value ? 'primary' : 'default'}
              variant={searchType === option.value ? 'filled' : 'outlined'}
              clickable
              sx={{ minHeight: 36 }}
            />
          ))}
        </Box>
      </Paper>

      {showSuggestions && (
        <Popper
          open={showSuggestions}
          anchorEl={anchorRef.current}
          placement="bottom-start"
          style={{ width: anchorRef.current?.offsetWidth, zIndex: 1300 }}
        >
          <Paper sx={{ maxHeight: 320, overflow: 'auto', mt: 0.5 }} elevation={4}>
            {suggestionError ? (
              <Box sx={{ p: 2 }}>
                <Typography variant="body2" color="error">
                  {t('search_suggestions_error')}
                </Typography>
                <Box
                  component="button"
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => fetchSuggestions(query.trim(), searchType)}
                  sx={{
                    mt: 1,
                    minHeight: 44,
                    px: 2,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'transparent',
                    color: 'primary.main',
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  {t('search_retry')}
                </Box>
              </Box>
            ) : displaySuggestions.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  {t('search_no_suggestions')}
                </Typography>
              </Box>
            ) : (
              <List dense id="search-bar-suggestions" role="listbox" aria-label={t('search_suggestions')}>
                {displaySuggestions.map((suggestion, index) => (
                  <ListItem
                    key={`${suggestion.type}-${suggestion.id || index}`}
                    button
                    id={`search-bar-suggestion-${index}`}
                    role="option"
                    aria-selected={index === effectiveActiveIndex}
                    selected={index === effectiveActiveIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSuggestionPick(suggestion)}
                    sx={{ minHeight: 48 }}
                  >
                    <ListItemIcon sx={{ minWidth: 36, color: 'text.secondary' }}>
                      {typeIcon(suggestion.type)}
                    </ListItemIcon>
                    <ListItemText
                      primary={suggestion.text || suggestion.title}
                      secondary={
                        suggestion.type && suggestion.type !== 'query'
                          ? (() => {
                              const key = `search_type_${suggestion.type}`;
                              const translated = t(key);
                              return translated === key ? suggestion.type : translated;
                            })()
                          : undefined
                      }
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Popper>
      )}
    </Box>
  );
};

export default SearchBar;
