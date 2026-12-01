import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  Box,
  InputBase,
  Typography,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Divider,
  Chip,
} from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import HistoryIcon from '@mui/icons-material/History';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { searchService, SearchSuggestion } from '../../features/search/services/search.service';

interface QuickSearchProps {
  open: boolean;
  onClose: () => void;
}

const typeIcon = (type?: string) => {
  switch (type) {
    case 'user': return <PersonRoundedIcon fontSize="small" />;
    case 'project': return <FolderRoundedIcon fontSize="small" />;
    case 'activity': return <TaskAltRoundedIcon fontSize="small" />;
    case 'resource': return <DescriptionRoundedIcon fontSize="small" />;
    default: return <ManageSearchRoundedIcon fontSize="small" />;
  }
};

const QuickSearch: React.FC<QuickSearchProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [recent, setRecent] = useState<SearchSuggestion[]>([]);
  const [popular, setPopular] = useState<SearchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSuggestions([]);
    setLoading(false);
    const load = async () => {
      try {
        const [r, p] = await Promise.all([
          searchService.getRecentSearches(6).catch(() => []),
          searchService.getPopularSearches(6).catch(() => []),
        ]);
        setRecent(r || []);
        setPopular(p || []);
      } catch {
        // ignore
      }
    };
    load();
    const tId = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(tId);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const res = await searchService.getSuggestions(q, undefined, 8);
        setSuggestions(res || []);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
  }, [query, open]);

  const goSearch = useCallback((q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    onClose();
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }, [navigate, onClose]);

  const onItemClick = useCallback((s: SearchSuggestion) => {
    const text = s.text || '';
    if (s.type === 'user' && s.id) { onClose(); navigate(`/users/${s.id}`); return; }
    if (s.type === 'project' && s.id) { onClose(); navigate(`/projects/${s.id}`); return; }
    if (s.type === 'activity' && s.id) { onClose(); navigate(`/activities/${s.id}`); return; }
    if (s.type === 'resource' && s.id) { onClose(); navigate(`/resources/${s.id}`); return; }
    goSearch(text);
  }, [goSearch, navigate, onClose]);

  const showQueryResults = query.trim().length >= 2;
  const sections = useMemo(() => {
    if (showQueryResults) {
      return suggestions.length ? [{ key: 'suggestions', label: t('search_suggestions') || 'Suggestions', items: suggestions, icon: <ManageSearchRoundedIcon fontSize="small" /> }] : [];
    }
    const s: { key: string; label: string; items: SearchSuggestion[]; icon: React.ReactNode }[] = [];
    if (recent.length) s.push({ key: 'recent', label: t('search_recent') || 'Recent', items: recent, icon: <HistoryIcon fontSize="small" /> });
    if (popular.length) s.push({ key: 'popular', label: t('search_popular') || 'Popular', items: popular, icon: <TrendingUpRoundedIcon fontSize="small" /> });
    return s;
  }, [showQueryResults, suggestions, recent, popular, t]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ sx: { mt: { xs: 0, sm: 8 }, borderRadius: 2, overflow: 'hidden' } }}
      sx={{ '& .MuiDialog-container': { alignItems: { xs: 'stretch', sm: 'flex-start' } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.25, gap: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
        {loading ? <CircularProgress size={20} /> : <ManageSearchRoundedIcon color="action" />}
        <InputBase
          inputRef={inputRef}
          autoFocus
          fullWidth
          placeholder={t('layout_search_placeholder') || 'ManageSearchRounded...'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') goSearch(query); }}
          sx={{ fontSize: '1rem' }}
        />
        <Chip label="Esc" size="small" variant="outlined" sx={{ height: 22, fontSize: '0.7rem' }} />
      </Box>
      <DialogContent sx={{ p: 0, maxHeight: { xs: '70vh', sm: 420 } }}>
        {sections.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {showQueryResults ? (loading ? (t('loading') || 'Loading...') : (t('search_no_results') || 'No suggestions')) : (t('search_type_to_search') || 'Type to search projects, activities, resources...')}
            </Typography>
          </Box>
        ) : (
          sections.map((sec, idx) => (
            <Box key={sec.key}>
              {idx > 0 && <Divider />}
              <Typography variant="caption" sx={{ px: 2, pt: 1.5, pb: 0.5, display: 'block', color: 'text.secondary', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {sec.label}
              </Typography>
              <List dense disablePadding sx={{ pb: 1 }}>
                {sec.items.map((s, i) => (
                  <ListItemButton key={`${sec.key}-${s.id || i}`} onClick={() => onItemClick(s)} sx={{ px: 2, py: 0.75 }}>
                    <ListItemIcon sx={{ minWidth: 36, color: 'text.secondary' }}>
                      {sec.key === 'recent' ? <HistoryIcon fontSize="small" /> : sec.key === 'popular' ? <TrendingUpRoundedIcon fontSize="small" /> : typeIcon(s.type)}
                    </ListItemIcon>
                    <ListItemText
                      primary={s.text}
                      secondary={s.type ? s.type : undefined}
                      primaryTypographyProps={{ fontSize: '0.925rem' }}
                      secondaryTypographyProps={{ fontSize: '0.75rem', textTransform: 'capitalize' }}
                    />
                  </ListItemButton>
                ))}
              </List>
            </Box>
          ))
        )}
        {showQueryResults && query.trim() && (
          <>
            <Divider />
            <ListItemButton onClick={() => goSearch(query)} sx={{ px: 2, py: 1 }}>
              <ListItemIcon sx={{ minWidth: 36 }}><ManageSearchRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText primary={`${t('search_all_results_for') || 'ManageSearchRounded for'} "${query.trim()}"`} primaryTypographyProps={{ fontSize: '0.925rem', color: 'primary.main' }} />
            </ListItemButton>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default QuickSearch;
