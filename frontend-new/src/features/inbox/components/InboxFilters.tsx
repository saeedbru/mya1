import React from 'react';
import { Box, Tabs, Tab, TextField, InputAdornment } from '@mui/material';
import { ManageSearchRounded as ManageSearchRoundedIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

interface InboxFiltersProps {
  filter: 'all' | 'unread' | 'read';
  searchQuery: string;
  onFilterChange: (filter: 'all' | 'unread' | 'read') => void;
  onSearchChange: (query: string) => void;
}

const InboxFilters: React.FC<InboxFiltersProps> = ({
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
}) => {
  const { t } = useTranslation();

  return (
    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
      <TextField
        size="small"
        placeholder={t('search_inbox') || 'ManageSearchRounded messages...'}
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <ManageSearchRoundedIcon />
            </InputAdornment>
          ),
        }}
        sx={{ minWidth: 250 }}
      />
      <Tabs value={filter} onChange={(_, v) => onFilterChange(v)}>
        <Tab label={t('all') || 'All'} value="all" />
        <Tab label={t('unread') || 'Unread'} value="unread" />
        <Tab label={t('read') || 'Read'} value="read" />
      </Tabs>
    </Box>
  );
};

export default InboxFilters;
