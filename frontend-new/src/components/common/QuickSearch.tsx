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
  Button,
  useMediaQuery,
  useTheme
} from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import HistoryIcon from '@mui/icons-material/History';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import FolderRoundedIcon from '@mui/icons-material/FolderRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { searchService, SearchSuggestion, resultPath } from '../../features/search/services/search.service';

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

interface Section {
  key: string;
  label: string;
  items: SearchSuggestion[];
  icon: React.ReactNode;
}

const QuickSearch: React.FC<QuickSearchProps> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [recent, setRecent] = useState<SearchSuggestion[]>([]);
  const [popular, setPopular] = useState<SearchSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<number | null>(null);
  const requestSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const loadInitial = useCallback(async (signal?: AbortSignal) => {
    const [r, p] = await Promise.all([
      searchService.getRecentSearches(6, signal).catch(() => []),
      searchService.getPopularSearches(6, signal).catch(() => [])
    ]);
    setRecent(r || []);
    setPopular(p || []);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSuggestions([]);
    setError(false);
    setLoading(false);
    setActiveIndex(-1);
    const controller = new AbortController();
    abortRef.current = controller;
    loadInitial(controller.signal).catch(() => {});
    const tId = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      window.clearTimeout(tId);
      controller.abort();
    };
  }, [open, loadInitial]);

  const fetchSuggestions = useCallback(async (value: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(false);
    try {
      const res = await searchService.getSuggestions(value, undefined, 8, controller.signal);
      if (seq !== requestSeq.current) return;
      setSuggestions(res || []);
      setActiveIndex((res || []).length > 0 ? 0 : -1);
    } catch {
      if (seq !== requestSeq.current) return;
      setSuggestions([]);
      setError(true);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      requestSeq.current += 1;
      abortRef.current?.abort();
      setSuggestions([]);
      setError(false);
      setLoading(false);
      setActiveIndex(-1);
      return;
    }
    setLoading(true);
    debounceRef.current = window.setTimeout(() => {
      fetchSuggestions(q);
    }, 250);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, open, fetchSuggestions]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const goSearch = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      onClose();
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    },
    [navigate, onClose]
  );

  const onItemClick = useCallback(
    (s: SearchSuggestion) => {
      const text = s.text || s.title || '';
      if (s.id && (s.type === 'user' || s.type === 'project' || s.type === 'activity' || s.type === 'resource')) {
        onClose();
        navigate(resultPath(s));
        return;
      }
      goSearch(text);
    },
    [goSearch, navigate, onClose]
  );

  const showQueryResults = query.trim().length >= 2;
  const sections = useMemo<Section[]>(() => {
    if (showQueryResults) {
      return suggestions.length
        ? [{ key: 'suggestions', label: t('search_suggestions'), items: suggestions, icon: <ManageSearchRoundedIcon fontSize="small" /> }]
        : [];
    }
    const s: Section[] = [];
    if (recent.length) s.push({ key: 'recent', label: t('search_recent'), items: recent, icon: <HistoryIcon fontSize="small" /> });
    if (popular.length) s.push({ key: 'popular', label: t('search_popular'), items: popular, icon: <TrendingUpRoundedIcon fontSize="small" /> });
    return s;
  }, [showQueryResults, suggestions, recent, popular, t]);

  const flatItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const effectiveActiveIndex = activeIndex >= 0 && activeIndex < flatItems.length ? activeIndex : -1;

  useEffect(() => {
    setActiveIndex((prev) => {
      if (flatItems.length === 0) return -1;
      if (prev < 0) return showQueryResults ? 0 : -1;
      return Math.min(prev, flatItems.length - 1);
    });
  }, [flatItems.length, showQueryResults]);

  useEffect(() => {
    if (effectiveActiveIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-quick-index="${effectiveActiveIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [effectiveActiveIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const active = effectiveActiveIndex >= 0 ? flatItems[effectiveActiveIndex] : undefined;
      if (active) {
        onItemClick(active);
      } else {
        goSearch(query);
      }
    }
  };

  const typeLabel = (type?: string) => {
    if (!type || type === 'query') return undefined;
    const key = `search_type_${type}`;
    const translated = t(key);
    return translated === key ? type : translated;
  };

  let flatCursor = -1;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      fullScreen={isMobile}
      maxWidth="sm"
      PaperProps={{
        sx: {
          mt: { xs: 0, sm: 8 },
          borderRadius: { xs: 0, sm: 2 },
          overflow: 'hidden',
          height: { xs: '100%', sm: 'auto' },
          display: 'flex',
          flexDirection: 'column'
        }
      }}
      sx={{ '& .MuiDialog-container': { alignItems: { xs: 'stretch', sm: 'flex-start' } } }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          px: 2,
          py: 1.25,
          gap: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          minHeight: 56
        }}
      >
        {loading ? <CircularProgress size={20} aria-label={t('search_searching')} /> : <ManageSearchRoundedIcon color="action" />}
        <InputBase
          inputRef={inputRef}
          autoFocus
          fullWidth
          placeholder={t('search_hint_types')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          inputProps={{
            role: 'combobox',
            'aria-expanded': flatItems.length > 0,
            'aria-controls': 'quick-search-list',
            'aria-activedescendant': effectiveActiveIndex >= 0 ? `quick-search-item-${effectiveActiveIndex}` : undefined,
            'aria-label': t('search_hint_types')
          }}
          sx={{ fontSize: '1rem', '& input': { py: 1 } }}
        />
        <Chip label="Esc" size="small" variant="outlined" sx={{ height: 22, fontSize: '0.7rem', flexShrink: 0 }} />
      </Box>

      <DialogContent sx={{ p: 0, flex: 1, maxHeight: { xs: 'none', sm: 420 }, overflowY: 'auto' }}>
        <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          {loading ? t('search_searching') : ''}
        </Box>

        {sections.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            {error ? (
              <>
                <Typography variant="body2" color="error" gutterBottom>
                  {t('search_suggestions_error')}
                </Typography>
                <Button
                  variant="outlined"
                  size="large"
                  startIcon={<RefreshRoundedIcon />}
                  onClick={() => fetchSuggestions(query.trim())}
                  sx={{ mt: 1, minHeight: 44 }}
                >
                  {t('search_retry')}
                </Button>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {showQueryResults
                  ? loading
                    ? t('search_searching')
                    : t('search_no_suggestions')
                  : t('search_hint_types')}
              </Typography>
            )}
          </Box>
        ) : (
          sections.map((sec, idx) => (
            <Box key={sec.key}>
              {idx > 0 && <Divider />}
              <Typography
                variant="caption"
                sx={{
                  px: 2,
                  pt: 1.5,
                  pb: 0.5,
                  display: 'block',
                  color: 'text.secondary',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em'
                }}
              >
                {sec.label}
              </Typography>
              <List dense disablePadding sx={{ pb: 1 }} ref={idx === 0 ? listRef : undefined} id={idx === 0 ? 'quick-search-list' : undefined} role="listbox" aria-label={sec.label}>
                {sec.items.map((s) => {
                  flatCursor += 1;
                  const itemIndex = flatCursor;
                  return (
                    <ListItemButton
                      key={`${sec.key}-${s.id || itemIndex}`}
                      id={`quick-search-item-${itemIndex}`}
                      data-quick-index={itemIndex}
                      role="option"
                      aria-selected={itemIndex === effectiveActiveIndex}
                      selected={itemIndex === effectiveActiveIndex}
                      onMouseEnter={() => setActiveIndex(itemIndex)}
                      onClick={() => onItemClick(s)}
                      sx={{ px: 2, py: 1, minHeight: 48 }}
                    >
                      <ListItemIcon sx={{ minWidth: 36, color: 'text.secondary' }}>
                        {sec.key === 'recent' ? <HistoryIcon fontSize="small" /> : sec.key === 'popular' ? <TrendingUpRoundedIcon fontSize="small" /> : typeIcon(s.type)}
                      </ListItemIcon>
                      <ListItemText
                        primary={s.text || s.title}
                        secondary={typeLabel(s.type)}
                        primaryTypographyProps={{ fontSize: '0.925rem', noWrap: false }}
                        secondaryTypographyProps={{ fontSize: '0.75rem', textTransform: 'capitalize' }}
                      />
                    </ListItemButton>
                  );
                })}
              </List>
            </Box>
          ))
        )}
        {showQueryResults && query.trim() && (
          <>
            <Divider />
            <ListItemButton
              onClick={() => goSearch(query)}
              selected={effectiveActiveIndex < 0}
              sx={{ px: 2, py: 1, minHeight: 48 }}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>
                <ManageSearchRoundedIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary={`${t('search_all_results_for')} "${query.trim()}"`}
                primaryTypographyProps={{ fontSize: '0.925rem', color: 'primary.main' }}
              />
            </ListItemButton>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default QuickSearch;
