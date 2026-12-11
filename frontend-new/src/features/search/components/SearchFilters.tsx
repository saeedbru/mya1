import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Paper,
  Typography,
  Chip,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Button,
  Collapse,
  useMediaQuery,
  useTheme,
  CircularProgress
} from '@mui/material';
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { AvailableFilters, SearchFilters as SearchFiltersState, SearchTypeFilter } from '../services/search.service';

interface SearchFiltersProps {
  filters: SearchFiltersState;
  onFilterChange: (patch: Partial<SearchFiltersState>) => void;
  onClearFilters: () => void;
  availableFilters?: AvailableFilters | null;
  searchType?: SearchTypeFilter;
  onTypeChange?: (type: SearchTypeFilter) => void;
}

const KNOWN_STATUSES = ['active', 'pending', 'in_progress', 'completed', 'draft', 'planned', 'done', 'archived', 'inactive', 'suspended', 'blocked'];
const KNOWN_RESOURCE_TYPES = ['material', 'equipment', 'service'];
const SEARCH_TYPE_OPTIONS: SearchTypeFilter[] = ['all', 'user', 'project', 'activity', 'resource'];

export const SearchFilters: React.FC<SearchFiltersProps> = ({
  filters,
  onFilterChange,
  onClearFilters,
  availableFilters,
  searchType = 'all',
  onTypeChange
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const collapsible = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [afterDraft, setAfterDraft] = useState(filters.created_after || '');
  const [beforeDraft, setBeforeDraft] = useState(filters.created_before || '');

  useEffect(() => {
    setAfterDraft(filters.created_after || '');
  }, [filters.created_after]);

  useEffect(() => {
    setBeforeDraft(filters.created_before || '');
  }, [filters.created_before]);

  const statusLabel = (value: string) => {
    const key = `status_${value.replace(/-/g, '_')}`;
    const translated = t(key);
    return translated === key ? value : translated;
  };

  const resourceTypeLabel = (value: string) => {
    const key = `resource_type_${value.replace(/-/g, '_')}`;
    const translated = t(key);
    return translated === key ? value : translated;
  };

  const searchTypeLabel = (value: SearchTypeFilter) => {
    const key = value === 'all' ? 'search_all' : `search_type_${value}`;
    const translated = t(key);
    return translated === key ? value : translated;
  };

  const activeEntries: Array<{ key: string; label: string; clear: () => void }> = [];
  if (onTypeChange && searchType !== 'all') {
    activeEntries.push({
      key: 'search_type',
      label: `${t('search_content_type')}: ${searchTypeLabel(searchType)}`,
      clear: () => onTypeChange('all')
    });
  }
  if (filters.created_after) {
    activeEntries.push({
      key: 'created_after',
      label: `${t('search_created_after')}: ${filters.created_after}`,
      clear: () => onFilterChange({ created_after: undefined })
    });
  }
  if (filters.created_before) {
    activeEntries.push({
      key: 'created_before',
      label: `${t('search_created_before')}: ${filters.created_before}`,
      clear: () => onFilterChange({ created_before: undefined })
    });
  }
  if (filters.author_id) {
    const author = availableFilters?.authors?.find((item) => item.id === filters.author_id);
    activeEntries.push({
      key: 'author_id',
      label: `${t('search_author')}: ${author ? author.name : filters.author_id}`,
      clear: () => onFilterChange({ author_id: undefined })
    });
  }
  if (filters.status) {
    activeEntries.push({
      key: 'status',
      label: `${t('search_status')}: ${statusLabel(filters.status)}`,
      clear: () => onFilterChange({ status: undefined })
    });
  }
  if (filters.resource_type) {
    activeEntries.push({
      key: 'resource_type',
      label: `${t('resources_type')}: ${resourceTypeLabel(filters.resource_type)}`,
      clear: () => onFilterChange({ resource_type: undefined })
    });
  }
  if (filters.tags && filters.tags.length > 0) {
    for (const tag of filters.tags) {
      activeEntries.push({
        key: `tag-${tag}`,
        label: `${t('search_tags')}: ${tag}`,
        clear: () => onFilterChange({ tags: (filters.tags || []).filter((item) => item !== tag) })
      });
    }
  }

  const activeCount = activeEntries.length;
  const loadingFilters = !availableFilters;
  const authors = availableFilters?.authors || [];
  const statuses = availableFilters?.statuses || [];
  const tags = availableFilters?.tags || [];
  const resourceTypes = availableFilters?.types || {};

  const showAuthor = searchType !== 'user' && (loadingFilters || authors.length > 0 || Boolean(filters.author_id));
  const showTags = !loadingFilters && tags.length > 0;

  const authorOptions = [...authors];
  if (filters.author_id && !authorOptions.some((item) => item.id === filters.author_id)) {
    authorOptions.unshift({ id: filters.author_id, name: filters.author_id, count: 0 });
  }

  const statusOptions = [...statuses];
  if (filters.status && !statusOptions.some((item) => item.value === filters.status)) {
    statusOptions.unshift({ value: filters.status, label: filters.status, count: 0 });
  }
  for (const known of KNOWN_STATUSES) {
    if (!statusOptions.some((item) => item.value.replace(/-/g, '_') === known)) {
      statusOptions.push({ value: known, label: known, count: 0 });
    }
  }

  const resourceTypeOptions = Object.entries(resourceTypes).map(([value, count]) => ({ value, count }));
  if (filters.resource_type && !resourceTypeOptions.some((item) => item.value === filters.resource_type)) {
    resourceTypeOptions.unshift({ value: filters.resource_type, count: 0 });
  }
  for (const known of KNOWN_RESOURCE_TYPES) {
    if (!resourceTypeOptions.some((item) => item.value === known)) {
      resourceTypeOptions.push({ value: known, count: 0 });
    }
  }

  const showResourceTypes = (searchType === 'all' || searchType === 'resource') && resourceTypeOptions.length > 0;
  const showStatus = statusOptions.length > 0;

  const tagOptions = [...tags];
  for (const selectedTag of filters.tags || []) {
    if (!tagOptions.some((item) => item.name === selectedTag)) {
      tagOptions.unshift({ name: selectedTag, count: 0 });
    }
  }

  const commitAfter = () => {
    if (afterDraft !== (filters.created_after || '')) {
      onFilterChange({ created_after: afterDraft || undefined });
    }
  };

  const commitBefore = () => {
    if (beforeDraft !== (filters.created_before || '')) {
      onFilterChange({ created_before: beforeDraft || undefined });
    }
  };

  const body = (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {onTypeChange && (
        <FormControl size="medium" fullWidth>
          <InputLabel id="search-content-type-label">{t('search_content_type')}</InputLabel>
          <Select
            labelId="search-content-type-label"
            value={searchType}
            label={t('search_content_type')}
            onChange={(e) => onTypeChange(e.target.value as SearchTypeFilter)}
            sx={{ minHeight: 48 }}
          >
            {SEARCH_TYPE_OPTIONS.map((option) => (
              <MenuItem key={option} value={option}>
                {searchTypeLabel(option)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      <TextField
        label={t('search_created_after')}
        type="date"
        size="medium"
        fullWidth
        InputLabelProps={{ shrink: true }}
        value={afterDraft}
        onChange={(e) => setAfterDraft(e.target.value)}
        onBlur={commitAfter}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitAfter();
        }}
        sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
      />

      <TextField
        label={t('search_created_before')}
        type="date"
        size="medium"
        fullWidth
        InputLabelProps={{ shrink: true }}
        value={beforeDraft}
        onChange={(e) => setBeforeDraft(e.target.value)}
        onBlur={commitBefore}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitBefore();
        }}
        inputProps={{ max: afterDraft || undefined, min: undefined }}
        sx={{ '& .MuiInputBase-root': { minHeight: 48 } }}
      />

      {showAuthor && (
        <FormControl size="medium" fullWidth disabled={loadingFilters}>
          <InputLabel id="search-author-label">{t('search_author')}</InputLabel>
          <Select
            labelId="search-author-label"
            value={filters.author_id || ''}
            label={t('search_author')}
            onChange={(e) => onFilterChange({ author_id: e.target.value || undefined })}
            sx={{ minHeight: 48 }}
          >
            <MenuItem value="">{t('search_all_authors')}</MenuItem>
            {authorOptions.map((author) => (
              <MenuItem key={author.id} value={author.id}>
                {author.name}
                {author.count > 0 ? ` (${author.count})` : ''}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {showResourceTypes && (
        <FormControl size="medium" fullWidth>
          <InputLabel id="search-resource-type-label">{t('resources_type')}</InputLabel>
          <Select
            labelId="search-resource-type-label"
            value={filters.resource_type || ''}
            label={t('resources_type')}
            onChange={(e) => onFilterChange({ resource_type: e.target.value || undefined })}
            sx={{ minHeight: 48 }}
          >
            <MenuItem value="">{t('resources_all_types')}</MenuItem>
            {resourceTypeOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {resourceTypeLabel(option.value)}
                {option.count > 0 ? ` (${option.count})` : ''}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {showStatus && (
        <FormControl size="medium" fullWidth>
          <InputLabel id="search-status-label">{t('search_status')}</InputLabel>
          <Select
            labelId="search-status-label"
            value={filters.status || ''}
            label={t('search_status')}
            onChange={(e) => onFilterChange({ status: e.target.value || undefined })}
            sx={{ minHeight: 48 }}
          >
            <MenuItem value="">{t('search_all_statuses')}</MenuItem>
            {statusOptions.map((status) => (
              <MenuItem key={status.value} value={status.value}>
                {statusLabel(status.value)}
                {status.count > 0 ? ` (${status.count})` : ''}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {showTags && (
        <FormControl size="medium" fullWidth>
          <InputLabel id="search-tags-label">{t('search_tags')}</InputLabel>
          <Select
            labelId="search-tags-label"
            multiple
            value={filters.tags || []}
            label={t('search_tags')}
            onChange={(e) => onFilterChange({ tags: e.target.value as string[] })}
            sx={{ minHeight: 48 }}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {(selected as string[]).map((value) => (
                  <Chip key={value} label={value} size="small" />
                ))}
              </Box>
            )}
          >
            {tagOptions.map((tag) => (
              <MenuItem key={tag.name} value={tag.name}>
                {tag.name}
                {tag.count > 0 ? ` (${tag.count})` : ''}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {loadingFilters && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <CircularProgress size={16} />
          <Typography variant="caption">{t('loading')}</Typography>
        </Box>
      )}
    </Box>
  );

  const chips = activeEntries.length > 0 && (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5 }}>
      {activeEntries.map((entry) => (
        <Chip
          key={entry.key}
          label={entry.label}
          size="small"
          color="primary"
          variant="outlined"
          onDelete={entry.clear}
          sx={{ maxWidth: '100%' }}
        />
      ))}
    </Box>
  );

  if (collapsible) {
    return (
      <Paper sx={{ p: 2, mb: 2 }} component="section" aria-label={t('search_filters')}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
          <Button
            onClick={() => setMobileOpen((value) => !value)}
            startIcon={<FilterListRoundedIcon />}
            endIcon={
              <ExpandMoreRoundedIcon
                sx={{ transform: mobileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            }
            aria-expanded={mobileOpen}
            sx={{ minHeight: 48, textTransform: 'none', fontWeight: 600, px: 1 }}
          >
            {t('search_filters')}
            {activeCount > 0 && <Chip label={activeCount} size="small" color="primary" sx={{ ml: 1 }} />}
          </Button>
          {activeCount > 0 && (
            <Button size="small" onClick={onClearFilters} sx={{ minHeight: 48, whiteSpace: 'nowrap' }}>
              {t('search_clear_all')}
            </Button>
          )}
        </Box>
        {chips}
        <Collapse in={mobileOpen} timeout="auto" unmountOnExit>
          <Box sx={{ pt: 2 }}>{body}</Box>
        </Collapse>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2.5 }} component="section" aria-label={t('search_filters')}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5, gap: 1 }}>
        <Typography variant="subtitle1" sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
          <FilterListRoundedIcon fontSize="small" />
          {t('search_filters')}
          {activeCount > 0 && <Chip label={activeCount} size="small" color="primary" />}
        </Typography>
        {activeCount > 0 && (
          <Button size="small" onClick={onClearFilters} sx={{ minHeight: 40, whiteSpace: 'nowrap' }}>
            {t('search_clear_all')}
          </Button>
        )}
      </Box>
      {chips}
      <Box sx={{ mt: activeEntries.length ? 2 : 1 }}>{body}</Box>
    </Paper>
  );
};
