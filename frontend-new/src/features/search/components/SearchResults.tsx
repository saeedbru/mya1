import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Typography,
  Chip,
  Divider,
  Button
} from '@mui/material';
import {
  PersonRounded as UserIcon,
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  Inventory2Rounded as ResourceIcon
} from '@mui/icons-material';
import { SearchResult } from '../services/search.service';
import { Highlight } from '../utils/highlight';
import { toDisplayDate } from '@/utils/date';
import { useUserStore } from '@/features/users/store/user.store';

interface SearchResultsProps {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
  onResultClick?: (result: SearchResult) => void;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
}

const META_LABEL_KEYS: Record<string, string> = {
  status: 'search_status',
  resource_type: 'resources_type',
  username: 'search_username'
};

export const SearchResults: React.FC<SearchResultsProps> = ({
  results,
  total,
  query,
  took,
  onResultClick,
  hasActiveFilters,
  onClearFilters
}) => {
  const { t } = useTranslation();
  const { settings } = useUserStore();

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'user': return 'primary';
      case 'project': return 'secondary';
      case 'activity': return 'success';
      case 'resource': return 'warning';
      default: return 'default';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'user': return <UserIcon />;
      case 'project': return <ProjectIcon />;
      case 'activity': return <ActivityIcon />;
      case 'resource': return <ResourceIcon />;
      default: return <ActivityIcon />;
    }
  };

  const typeLabel = (type: string) => {
    const key = `search_type_${type}`;
    const translated = t(key);
    return translated === key ? type : translated;
  };

  const metaValueLabel = (key: string, value: unknown) => {
    const text = String(value);
    if (key === 'status' || key === 'resource_type') {
      const prefix = key === 'status' ? 'status_' : 'resource_type_';
      const translated = t(`${prefix}${text.replace(/-/g, '_')}`);
      return translated.startsWith(prefix) ? text : translated;
    }
    return text;
  };

  if (results.length === 0) {
    return (
      <Box sx={{ p: { xs: 3, sm: 4 }, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary" gutterBottom>
          {t('search_no_results_title', { query })}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('search_no_results_hint')}
        </Typography>
        {hasActiveFilters && onClearFilters && (
          <Button variant="outlined" size="large" onClick={onClearFilters} sx={{ mt: 2, minHeight: 44 }}>
            {t('search_clear_filters')}
          </Button>
        )}
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2" color="text.secondary" role="status" aria-live="polite">
          {t('search_results_count', { total, query, took })}
        </Typography>
      </Box>
      <List disablePadding>
        {results.map((result, index) => {
          const metadataEntries = result.metadata
            ? Object.entries(result.metadata).filter(([key, value]) => {
                if (key === 'email' || key === 'visibility') return false;
                return value !== null && value !== undefined && value !== '' && typeof value !== 'object';
              })
            : [];
          return (
            <React.Fragment key={`${result.type}-${result.id}`}>
              <ListItem
                button
                onClick={() => onResultClick?.(result)}
                alignItems="flex-start"
                sx={{ py: 1.5, px: { xs: 0.5, sm: 1 }, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
              >
                <ListItemAvatar sx={{ minWidth: { xs: 44, sm: 56 } }}>
                  <Avatar sx={{ bgcolor: getTypeColor(result.type) + '.main' }}>
                    {getTypeIcon(result.type)}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle1" fontWeight="medium" sx={{ wordBreak: 'break-word' }}>
                        <Highlight text={result.title || ''} query={query} />
                      </Typography>
                      <Chip
                        label={typeLabel(result.type)}
                        size="small"
                        color={getTypeColor(result.type) as any}
                        variant="outlined"
                      />
                    </Box>
                  }
                  secondary={
                    <Box>
                      {result.description && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, wordBreak: 'break-word' }}>
                          <Highlight text={result.description} query={query} />
                        </Typography>
                      )}
                      {metadataEntries.length > 0 && (
                        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.5 }}>
                          {metadataEntries.map(([key, value]) => {
                            const labelKey = META_LABEL_KEYS[key];
                            const label = labelKey ? `${t(labelKey)}: ${metaValueLabel(key, value)}` : `${key}: ${String(value)}`;
                            return <Chip key={key} label={label} size="small" variant="outlined" sx={{ maxWidth: '100%' }} />;
                          })}
                        </Box>
                      )}
                      {result.created_at && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                          {toDisplayDate(result.created_at, settings?.dateFormat)}
                        </Typography>
                      )}
                    </Box>
                  }
                />
              </ListItem>
              {index < results.length - 1 && <Divider />}
            </React.Fragment>
          );
        })}
      </List>
    </Box>
  );
};
