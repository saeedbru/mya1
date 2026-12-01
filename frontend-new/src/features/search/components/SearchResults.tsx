import React from 'react';
import { useTranslation } from 'react-i18next';
import { Box,
  List, ListItem,
  ListItemText, ListItemAvatar,
  Avatar, Typography,
  Chip, Divider } from '@mui/material';
import {
  PersonRounded as UserIcon,
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  Inventory2Rounded as ResourceIcon,
} from '@mui/icons-material';
import { SearchResult } from '../services/search.service';
import { toDisplayDate } from '@/utils/date';
import { useUserStore } from '@/features/users/store/user.store';

interface SearchResultsProps {
  results: SearchResult[];
  total: number;
  query: string;
  took: number;
  onResultClick?: (result: SearchResult) => void;
}

const highlightText = (text: string, query: string): string => {
  if (!text || !query) return text || '';
  const terms = query.split(/\s+/).filter(t => t.length > 0);
  let result = text;
  terms.forEach(term => {
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    result = result.replace(regex, '<mark>$1</mark>');
  });
  return result;
};

export const SearchResults: React.FC<SearchResultsProps> = ({ results, total, query, took, onResultClick }) => {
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

  if (results.length === 0) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          {t('search_no_results', { query })}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('search_no_results_subtitle')}
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          {t('search_results_count', { total, query, took })}
        </Typography>
      </Box>
      <List>
        {results.map((result, index) => (
          <React.Fragment key={result.id}>
            <ListItem
              button
              onClick={() => onResultClick?.(result)}
              alignItems="flex-start"
              sx={{ py: 2 }}
            >
              <ListItemAvatar>
                <Avatar sx={{ bgcolor: getTypeColor(result.type) + '.main' }}>
                  {getTypeIcon(result.type)}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                    <Typography variant="subtitle1" fontWeight="medium">
                      <span dangerouslySetInnerHTML={{ __html: highlightText(result.title, query) }} />
                    </Typography>
                    <Chip
                      label={result.type}
                      size="small"
                      color={getTypeColor(result.type) as any}
                      variant="outlined"
                    />
                      <Chip
                        label={t('search_match_percent', { percent: Math.round(result.relevance_score * 100) })}
                        size="small"
                        variant="outlined"
                      />
                  </Box>
                }
                secondary={
                  <Box>
                    {result.description && (
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                        <span dangerouslySetInnerHTML={{ __html: highlightText(result.description, query) }} />
                      </Typography>
                    )}
                    {result.metadata && Object.keys(result.metadata).length > 0 && (
                      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
                        {Object.entries(result.metadata).map(([key, value]) => (
                          <Chip key={key} label={`${key}: ${value}`} size="small" variant="outlined" />
                        ))}
                      </Box>
                    )}
                    <Typography variant="caption" color="text.secondary">
                      {result.created_at ? toDisplayDate(result.created_at, settings?.dateFormat) : ''}
                    </Typography>
                  </Box>
                }
              />
            </ListItem>
            {index < results.length - 1 && <Divider />}
          </React.Fragment>
        ))}
      </List>
    </Box>
  );
};

// intentionally empty
