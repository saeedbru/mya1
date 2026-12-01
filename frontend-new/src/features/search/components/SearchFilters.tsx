import React from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Paper, Typography, Chip, TextField, MenuItem, Select, FormControl, InputLabel, Button, Grid } from '@mui/material';

interface SearchFiltersProps {
  filters: {
    type?: string;
    created_after?: string;
    created_before?: string;
    author_id?: string;
    tags?: string[];
    visibility?: string;
    status?: string;
  };
  onFilterChange: (filters: any) => void;
  availableFilters?: {
    types: Record<string, number>;
    dateRange: { from: Date; to: Date };
    authors: Array<{ id: string; name: string; count: number }>;
    tags: Array<{ name: string; count: number }>;
    statuses: Array<{ value: string; label: string; count: number }>;
  };
}

export const SearchFilters: React.FC<SearchFiltersProps> = ({ filters, onFilterChange, availableFilters }) => {
  const { t } = useTranslation();

  const clearFilters = () => {
    onFilterChange({
      type: undefined,
      created_after: undefined,
      created_before: undefined,
      author_id: undefined,
      tags: [],
      visibility: undefined,
      status: undefined
    });
  };

  const activeFilterCount = Object.values(filters).filter(v => v !== undefined && v !== null && v !== '').length;

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6">
          {t('search_filters')}
          {activeFilterCount > 0 && (
            <Chip label={activeFilterCount} size="small" color="primary" sx={{ ml: 1 }} />
          )}
        </Typography>
        {activeFilterCount > 0 && (
          <Button size="small" onClick={clearFilters}>
            {t('search_clear_all')}
          </Button>
        )}
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <TextField
            label={t('search_created_after')}
            type="date"
            size="small"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={filters.created_after || ''}
            onChange={(e) => onFilterChange({ ...filters, created_after: e.target.value || undefined })}
          />
        </Grid>

        <Grid item xs={12}>
          <TextField
            label={t('search_created_before')}
            type="date"
            size="small"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={filters.created_before || ''}
            onChange={(e) => onFilterChange({ ...filters, created_before: e.target.value || undefined })}
          />
        </Grid>

        {availableFilters?.authors && availableFilters.authors.length > 0 && (
          <Grid item xs={12}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t('search_author')}</InputLabel>
              <Select
                value={filters.author_id || ''}
                label={t('search_author')}
                onChange={(e) => onFilterChange({ ...filters, author_id: e.target.value || undefined })}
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

        {availableFilters?.types && Object.keys(availableFilters.types).length > 0 && (
          <Grid item xs={12}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t('resources_type')}</InputLabel>
              <Select
                value={filters.type || ''}
                label={t('resources_type')}
                onChange={(e) => onFilterChange({ ...filters, type: e.target.value || undefined })}
              >
                <MenuItem value="">{t('resources_all_types')}</MenuItem>
                {Object.entries(availableFilters.types).map(([typeValue, count]) => (
                  <MenuItem key={typeValue} value={typeValue}>
                    {t(`resource_type_${typeValue}`) || typeValue} ({count})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        )}

        {availableFilters?.statuses && availableFilters.statuses.length > 0 && (
          <Grid item xs={12}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t('search_status')}</InputLabel>
              <Select
                value={filters.status || ''}
                label={t('search_status')}
                onChange={(e) => onFilterChange({ ...filters, status: e.target.value || undefined })}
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
          <Grid item xs={12}>
            <FormControl size="small" fullWidth>
              <InputLabel>{t('search_tags')}</InputLabel>
              <Select
                multiple
                value={filters.tags || []}
                label={t('search_tags')}
                onChange={(e) => onFilterChange({ ...filters, tags: e.target.value as string[] })}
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
    </Paper>
  );
};

// intentionally empty trailing lines


