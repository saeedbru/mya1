import React, { useState } from 'react';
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
  Grid,
  Collapse,
  useMediaQuery,
  useTheme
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
}

export const SearchFilters: React.FC<SearchFiltersProps> = ({
  filters,
  onFilterChange,
  onClearFilters,
  availableFilters,
  searchType = 'all'
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeEntries: Array<{ key: string; label: string; clear: () => void }> = [];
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
      label: `${t('search_status')}: ${filters.status}`,
      clear: () => onFilterChange({ status: undefined })
    });
  }
  if (filters.resource_type) {
    activeEntries.push({
      key: 'resource_type',
      label: `${t('resources_type')}: ${filters.resource_type}`,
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
  const showResourceTypes =
    (searchType === 'all' || searchType === 'resource') &&
    availableFilters?.types &&
    Object.keys(availableFilters.types).length > 0;

  const body = (
    <Grid container spacing={2}>
      <Grid item xs={12} sm={6}>
        <TextField
          label={t('search_created_after')}
          type="date"
          size="medium"
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={filters.created_after || ''}
          onChange={(e) => onFilterChange({ created_after: e.target.value || undefined })}
          sx={{ '& .MuiInputBase-root': { minHeight: 44 } }}
        />
      </Grid>

      <Grid item xs={12} sm={6}>
        <TextField
          label={t('search_created_before')}
          type="date"
          size="medium"
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={filters.created_before || ''}
          onChange={(e) => onFilterChange({ created_before: e.target.value || undefined })}
          sx={{ '& .MuiInputBase-root': { minHeight: 44 } }}
        />
      </Grid>

      {availableFilters?.authors && availableFilters.authors.length > 0 && (
        <Grid item xs={12} sm={6}>
          <FormControl size="medium" fullWidth>
            <InputLabel id="search-author-label">{t('search_author')}</InputLabel>
            <Select
              labelId="search-author-label"
              value={filters.author_id || ''}
              label={t('search_author')}
              onChange={(e) => onFilterChange({ author_id: e.target.value || undefined })}
              sx={{ minHeight: 44 }}
            >
              <MenuItem value="">{t('search_all_authors')}</MenuItem>
              {availableFilters.authors.map((author) => (
                <MenuItem key={author.id} value={author.id}>
                  {author.name} ({author.count})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      )}

      {showResourceTypes && (
        <Grid item xs={12} sm={6}>
          <FormControl size="medium" fullWidth>
            <InputLabel id="search-resource-type-label">{t('resources_type')}</InputLabel>
            <Select
              labelId="search-resource-type-label"
              value={filters.resource_type || ''}
              label={t('resources_type')}
              onChange={(e) => onFilterChange({ resource_type: e.target.value || undefined })}
              sx={{ minHeight: 44 }}
            >
              <MenuItem value="">{t('resources_all_types')}</MenuItem>
              {Object.entries(availableFilters.types).map(([typeValue, count]) => (
                <MenuItem key={typeValue} value={typeValue}>
                  {typeValue} ({count})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      )}

      {availableFilters?.statuses && availableFilters.statuses.length > 0 && (
        <Grid item xs={12} sm={6}>
          <FormControl size="medium" fullWidth>
            <InputLabel id="search-status-label">{t('search_status')}</InputLabel>
            <Select
              labelId="search-status-label"
              value={filters.status || ''}
              label={t('search_status')}
              onChange={(e) => onFilterChange({ status: e.target.value || undefined })}
              sx={{ minHeight: 44 }}
            >
              <MenuItem value="">{t('search_all_statuses')}</MenuItem>
              {availableFilters.statuses.map((status) => (
                <MenuItem key={status.value} value={status.value}>
                  {status.label} ({status.count})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      )}

      {availableFilters?.tags && availableFilters.tags.length > 0 && (
        <Grid item xs={12} sm={6}>
          <FormControl size="medium" fullWidth>
            <InputLabel id="search-tags-label">{t('search_tags')}</InputLabel>
            <Select
              labelId="search-tags-label"
              multiple
              value={filters.tags || []}
              label={t('search_tags')}
              onChange={(e) => onFilterChange({ tags: e.target.value as string[] })}
              sx={{ minHeight: 44 }}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(selected as string[]).map((value) => (
                    <Chip key={value} label={value} size="small" />
                  ))}
                </Box>
              )}
            >
              {availableFilters.tags.map((tag) => (
                <MenuItem key={tag.name} value={tag.name}>
                  {tag.name} ({tag.count})
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      )}
    </Grid>
  );

  if (isMobile) {
    return (
      <Paper sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button
            onClick={() => setMobileOpen((value) => !value)}
            startIcon={<FilterListRoundedIcon />}
            endIcon={
              <ExpandMoreRoundedIcon
                sx={{ transform: mobileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            }
            aria-expanded={mobileOpen}
            sx={{ minHeight: 44, textTransform: 'none', fontWeight: 600 }}
          >
            {t('search_filters')}
            {activeCount > 0 && <Chip label={activeCount} size="small" color="primary" sx={{ ml: 1 }} />}
          </Button>
          {activeCount > 0 && (
            <Button size="small" onClick={onClearFilters} sx={{ minHeight: 44 }}>
              {t('search_clear_all')}
            </Button>
          )}
        </Box>
        {activeEntries.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
            {activeEntries.map((entry) => (
              <Chip key={entry.key} label={entry.label} size="small" color="primary" variant="outlined" onDelete={entry.clear} />
            ))}
          </Box>
        )}
        <Collapse in={mobileOpen} timeout="auto" unmountOnExit>
          <Box sx={{ pt: 2 }}>{body}</Box>
        </Collapse>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FilterListRoundedIcon fontSize="small" />
          {t('search_filters')}
          {activeCount > 0 && <Chip label={activeCount} size="small" color="primary" />}
        </Typography>
        {activeCount > 0 && (
          <Button size="small" onClick={onClearFilters} sx={{ minHeight: 36 }}>
            {t('search_clear_all')}
          </Button>
        )}
      </Box>
      {activeEntries.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 2 }}>
          {activeEntries.map((entry) => (
            <Chip key={entry.key} label={entry.label} size="small" color="primary" variant="outlined" onDelete={entry.clear} />
          ))}
        </Box>
      )}
      {body}
    </Paper>
  );
};
