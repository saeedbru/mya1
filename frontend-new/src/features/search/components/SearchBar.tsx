import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  TextField,
  InputAdornment,
  IconButton,
  Paper,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { SearchTypeFilter } from '../services/search.service';

interface SearchBarProps {
  onSearch: (query: string, type?: SearchTypeFilter) => void;
  onTypeChange?: (type: SearchTypeFilter) => void;
  onQueryChange?: (query: string) => void;
  placeholder?: string;
  defaultValue?: string;
  defaultType?: SearchTypeFilter;
  loading?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  onSearch,
  onTypeChange,
  onQueryChange,
  placeholder,
  defaultValue,
  defaultType,
  loading = false
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState(defaultValue || '');
  const [searchType, setSearchType] = useState<SearchTypeFilter>(defaultType || 'all');
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);

  useEffect(() => {
    setSearchType(defaultType || 'all');
  }, [defaultType]);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setQuery(defaultValue || '');
    }
  }, [defaultValue]);

  const handleSearch = useCallback(
    (searchQuery: string, type: SearchTypeFilter = searchType) => {
      onSearch(searchQuery, type);
    },
    [onSearch, searchType]
  );

  const handleChange = (value: string) => {
    setQuery(value);
    if (!composingRef.current) {
      onQueryChange?.(value);
    }
  };

  const handleClear = () => {
    setQuery('');
    onQueryChange?.('');
    inputRef.current?.focus();
    onSearch('', searchType);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch(query);
    } else if (e.key === 'Escape' && query) {
      handleClear();
    }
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
    { value: 'user', label: t('search_type_user') },
    { value: 'project', label: t('search_type_project') },
    { value: 'activity', label: t('search_type_activity') },
    { value: 'resource', label: t('search_type_resource') }
  ];

  return (
    <Box sx={{ mb: { xs: 2, sm: 3 } }}>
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
          autoFocus
          placeholder={placeholder}
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(e) => {
            composingRef.current = false;
            handleChange((e.currentTarget as unknown as HTMLInputElement).value);
          }}
          inputProps={{
            'aria-label': t('search_title'),
            enterKeyHint: 'search'
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                {loading ? <CircularProgress size={20} /> : <ManageSearchRoundedIcon />}
              </InputAdornment>
            ),
            endAdornment: query ? (
              <InputAdornment position="end">
                <IconButton
                  onClick={handleClear}
                  size="small"
                  aria-label={t('search_clear_query')}
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <CloseRoundedIcon />
                </IconButton>
              </InputAdornment>
            ) : undefined
          }}
          sx={{ '& .MuiInputBase-root': { minHeight: 48 }, flexGrow: 1 }}
        />
        <FormControl
          size="medium"
          sx={{
            width: { xs: '100%', sm: 190 },
            flexShrink: 0,
            '& .MuiInputBase-root': { minHeight: 48 }
          }}
        >
          <InputLabel id="search-type-filter-label">{t('search_content_type')}</InputLabel>
          <Select
            labelId="search-type-filter-label"
            value={searchType}
            label={t('search_content_type')}
            onChange={(e) => handleTypeSelect(e.target.value as SearchTypeFilter)}
            aria-label={t('search_content_type')}
          >
            {typeOptions.map((option) => (
              <MenuItem key={option.value} value={option.value} sx={{ minHeight: 44 }}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Paper>
    </Box>
  );
};

export default SearchBar;
