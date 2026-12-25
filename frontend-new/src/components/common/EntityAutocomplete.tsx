import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import StandardDialog from './StandardDialog';
import ReactDOM from 'react-dom';
import { TextField, CircularProgress, Button, InputAdornment, Box, Typography, Avatar, List, ListItem, ListItemAvatar, ListItemText, Card } from '@mui/material';
import { ManageSearchRounded,
  PersonAdd, CheckCircle } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { apiClient, normalizeAvatarUrl } from '../../utils/api';
import { getUserDisplayName } from '../../utils/userDisplayName';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type EntityKind = 'user' | 'project' | 'activity' | 'resource';

export interface EntityItem {
  id: string;
  name?: string;
  title?: string;
  username?: string;
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  display_name?: string;
  privacy?: {
    showEmail?: boolean;
    showPhone?: boolean;
    showLocation?: boolean;
    showOnlineStatus?: boolean;
  };
  showEmail?: boolean;
  showPhone?: boolean;
  projectname?: string;
  resourcename?: string;
  avatar?: string;
  avatar_url?: string;
  avatarUrl?: string;
  avatarThumb?: string;
  role?: string;
  status?: string;
}

export interface EntityAutocompleteProps<T extends EntityItem = EntityItem> {
  /** Type of entity to search/select */
  entityType: EntityKind;
  /** Called with selected entity */
  onSelect: (item: T | null) => void;
  /** Called with display string whenever input value changes */
  onValueChange?: (value: string) => void;
  /** Pre-filled display value */
  initialValue?: string;
  /** Pre-selected item id (used for controlled mode) */
  selectedItemId?: string;
  /** All items to search against (optional � component will fetch if omitted) */
  items?: T[];
  /** Fetch items from this endpoint when `items` is not provided */
  fetchEndpoint?: string;
  /** Create-new endpoint (POST) � only used when `allowCreate` is true */
  createEndpoint?: string;
  /** Extra payload sent to `createEndpoint` */
  createPayload?: Record<string, unknown>;
  /** Whether user can create a new entity when not found */
  allowCreate?: boolean;
  /** Label shown above the input */
  label?: string;
  /** Placeholder text */
  placeholder?: string;
  /** Input name (for autocomplete off) */
  inputName?: string;
  /** Disable the input */
  disabled?: boolean;
  /** Show a loading spinner */
  loading?: boolean;
  /** Compact mode � smaller font / padding */
  size?: 'small' | 'medium';
  /** Which field to use as the main display in the input */
  displayField?: keyof T | ((item: T) => string);
  /** Which field(s) to show as secondary text in dropdown */
  secondaryFields?: (keyof T)[];
  /** Which field to use as the unique identifier */
  valueField?: keyof T;
  /** Debounce ms for search (default 150) */
  debounceMs?: number;
  /** Max dropdown height in px */
  maxDropdownHeight?: number;
  /** Max visible items */
  maxVisibleItems?: number;
  /** Show all items on focus when empty */
  showAllOnFocus?: boolean;
  /** Match by name only (ignore email/username) */
  matchByNameOnly?: boolean;
  /** Prefer name-only matching/search */
  preferNameOnly?: boolean;
  /** Show secondary text in dropdown options (email/username for users) */
  showSecondaryText?: boolean;
  /** All users list (legacy compatibility) */
  allUsers?: T[];
  /** IDs to exclude from suggestions (e.g. current user in messaging pickers) */
  excludeIds?: string[];
  /** Role / context label for creation dialog */
  roleLabel?: string;
  /** Helper text for the email/mobile field in the user creation dialog */
  createEmailHelperText?: string;
  /** Normalize Iranian mobile numbers when creating a user */
  normalizeIranianPhoneOnCreate?: boolean;
  /** Custom class name for root */
  className?: string;
  /** Custom style for root */
  style?: React.CSSProperties;
  /** TextField variant */
  variant?: 'standard' | 'outlined' | 'filled';
  /** Additional content rendered inside the root Box */
  children?: React.ReactNode;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const DEFAULT_DISPLAY: Record<EntityKind, (item: EntityItem) => string> = {
  user: (u) => getUserDisplayName(u),
  project: (p) => p.projectname || p.name || p.title || '',
  activity: (a) => a.name || a.title || '',
  resource: (r) => r.resourcename || r.name || r.title || '',
};

const SECONDARY_DEFAULT: Record<EntityKind, (item: EntityItem) => string> = {
  user: (_u) => {
    const parts: string[] = [];
    // Contact information is never appended as secondary text; it may be the
    // primary fallback only when the user's privacy setting permits it.
    return parts.join(' � ') || '';
  },
  project: (p) => p.id || '',
  activity: (a) => a.id || '',
  resource: (r) => r.id || '',
};

function resolveDisplay<T extends EntityItem>(item: T, field?: keyof T | ((item: T) => string), entityType: EntityKind = 'user'): string {
  if (!field) return DEFAULT_DISPLAY[entityType](item);
  if (typeof field === 'function') return field(item);
  return String((item as any)[field] ?? '');
}

function resolveSecondary<T extends EntityItem>(item: T, fields: (keyof T)[] = [], entityType: EntityKind = 'user'): string {
  if (fields.length === 0) return SECONDARY_DEFAULT[entityType](item);
  return fields.map((f) => String((item as any)[f] ?? '')).filter(Boolean).join(' � ') || '';
}

function resolveAvatar(item: EntityItem): string | undefined {
  const raw = (item as any).avatar || (item as any).avatar_url || (item as any).avatarUrl || (item as any).avatarThumb || undefined;
  return normalizeAvatarUrl(raw, (item as any).id);
}

function scoreMatch(item: EntityItem, term: string, matchByNameOnly: boolean): number {
  const s = term.toLowerCase().trim();
  if (!s) return -1;
  const uname = String(item.username || '').toLowerCase();
  const name = String(item.name || '').toLowerCase();
  const first = String(item.firstName || '').toLowerCase();
  const last = String(item.lastName || '').toLowerCase();
  const displayName = String(item.displayName || (item as any).display_name || '').toLowerCase();
  const fullName = `${first} ${last}`.trim().toLowerCase();
  const mail = String(item.email || '').toLowerCase();
  const phone = String((item as any).phone || '').toLowerCase();
  const title = String(
    item.projectname || item.resourcename || item.title || item.name || ''
  ).toLowerCase();

  let score = -1;
  if (matchByNameOnly) {
    if (name.startsWith(s)) score = Math.max(score, 3);
    else if (name.includes(s)) score = Math.max(score, 1);
    if (uname.startsWith(s)) score = Math.max(score, 2);
    else if (uname.includes(s)) score = Math.max(score, 0.5);
    if (fullName.startsWith(s)) score = Math.max(score, 2);
    else if (fullName.includes(s)) score = Math.max(score, 0.5);
  } else {
    if (displayName.startsWith(s)) score = Math.max(score, 4);
    else if (displayName.includes(s)) score = Math.max(score, 2);
    if (uname.startsWith(s)) score = Math.max(score, 2);
    else if (uname.includes(s)) score = Math.max(score, 0.5);
    if (name.startsWith(s)) score = Math.max(score, 3);
    else if (name.includes(s)) score = Math.max(score, 1);
    if (first.startsWith(s)) score = Math.max(score, 2);
    else if (first.includes(s)) score = Math.max(score, 0.5);
    if (last.startsWith(s)) score = Math.max(score, 2);
    else if (last.includes(s)) score = Math.max(score, 0.5);
    if (fullName.startsWith(s)) score = Math.max(score, 2);
    else if (fullName.includes(s)) score = Math.max(score, 0.5);
    if (mail.startsWith(s)) score = Math.max(score, 1);
    else if (mail.includes(s)) score = Math.max(score, 0.5);
    if (phone.startsWith(s)) score = Math.max(score, 1);
    else if (phone.includes(s)) score = Math.max(score, 0.5);
    if (title.startsWith(s)) score = Math.max(score, 1);
    else if (title.includes(s)) score = Math.max(score, 0.5);
  }
  return score;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const PERSIAN_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ENGLISH_USERNAME_RE = /^[A-Za-z0-9._-]+$/;

function hasPersianChars(value: string): boolean {
  return PERSIAN_CHAR_RE.test(value);
}

function randomEnglishLetters(length: number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function extractLast4Digits(value: string): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length >= 4) return digits.slice(-4);
  const fallback = String(Math.floor(1000 + Math.random() * 9000));
  return (digits + fallback).slice(-4);
}

function buildAutoUsername(phoneOrMobileValue: string): string {
  return `${randomEnglishLetters(4)}${extractLast4Digits(phoneOrMobileValue)}`;
}

function EntityAutocomplete<T extends EntityItem = EntityItem>({
  entityType = 'user',
  onSelect,
  onValueChange,
  initialValue = '',
  selectedItemId,
  items: itemsProp,
  fetchEndpoint,
  createEndpoint,
  createPayload = {},
  allowCreate = false,
  label,
  placeholder,
  inputName = `entity-autocomplete-${entityType}`,
  disabled = false,
  loading: loadingProp = false,
  size = 'small',
  displayField,
  secondaryFields,
  valueField = 'id',
  debounceMs = 150,
  maxDropdownHeight: _maxDropdownHeight = 280,
  maxVisibleItems = 6,
  showAllOnFocus = false,
  matchByNameOnly = false,
  preferNameOnly = false,
  showSecondaryText = true,
  roleLabel = '',
  createEmailHelperText,
  normalizeIranianPhoneOnCreate = false,
  className,
  style,
  allUsers,
  excludeIds,
  variant = 'outlined',
  children,
}: EntityAutocompleteProps<T>) {
  const { t } = useTranslation();

  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [items, setItems] = useState<T[]>(Array.isArray(itemsProp) ? itemsProp : (Array.isArray(allUsers) ? allUsers : []));
  const [loading, setLoading] = useState(false);
  const [userSearchResults, setUserSearchResults] = useState<T[]>([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [userSearchLoading, setUserSearchLoading] = useState(false);
  const [userSearchError, setUserSearchError] = useState('');
  const [_creating, setCreating] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createName, setCreateName] = useState(initialValue);
  const [createEmail, setCreateEmail] = useState('');
  const [selectedValue, setSelectedValue] = useState<string | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const closeTimer = useRef<number | null>(null);
  const instanceId = useRef(`ea-${Math.random().toString(36).slice(2)}`);
  const listboxId = `${instanceId.current}-listbox`;
  const antiFillName = `${inputName}-${instanceId.current}`;
  const [dropdownRect, setDropdownRect] = useState({ top: 0, left: 0, width: 0, bottom: 0 });

  const visibleItems = useMemo(() => {
    if (!excludeIds?.length) return items;
    const excludeSet = new Set(excludeIds.map(String));
    return items.filter((it: any) => !excludeSet.has(String((it as any)?.id ?? (it as any)?.[valueField] ?? '')));
  }, [items, excludeIds, valueField]);

  /* ---- controlled initial value ---- */
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  /* ---- sync external items ---- */
  useEffect(() => {
    if (Array.isArray(itemsProp) && itemsProp.length > 0) {
      setItems(itemsProp);
    } else if (Array.isArray(allUsers) && allUsers.length > 0) {
      setItems(allUsers);
    }
  }, [itemsProp, allUsers]);

  /* ---- prefill from selectedItemId ---- */
  useEffect(() => {
    if (!selectedItemId || !items.length) return;
    const found = items.find((it) => String((it as any)[valueField] ?? it.id) === String(selectedItemId));
    if (found) {
      const display = resolveDisplay(found, displayField, entityType);
      setValue(display);
    }
  }, [selectedItemId, items, valueField, displayField, entityType]);

  const prevShowCreateDialog = useRef(showCreateDialog);

  useEffect(() => {
    if (showCreateDialog && !prevShowCreateDialog.current) {
      setCreateName(value);
      setCreateEmail('');
      setLocalErrors({});
      setSaving(false);
    }
    prevShowCreateDialog.current = showCreateDialog;
  }, [showCreateDialog, value]);

  /* ---- fetch items ---- */
  useEffect(() => {
    if (Array.isArray(itemsProp) && itemsProp.length > 0) return;
    if (!fetchEndpoint) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('access_token') || localStorage.getItem('token');
        const res = await fetch(fetchEndpoint, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error(`Failed to fetch ${entityType}s`);
        const data = await res.json().catch(() => ({}));
        const list = (Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : []) as T[];
        if (!cancelled) {
          setItems((prev) => {
            if (!prev.length) return list;
            const seen = new Set(list.map((it: any) => String(it?.id || '')));
            const extras = prev.filter((it: any) => it?.id && !seen.has(String(it.id)));
            return extras.length ? [...extras, ...list] : list;
          });
        }
      } catch {
        if (!cancelled) setItems((prev) => (prev.length > 0 ? prev : []));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [fetchEndpoint, entityType, itemsProp]);

  useEffect(() => {
    const term = value.trim();
    if (entityType !== 'user' || !term) {
      setUserSearchResults([]);
      setUserSearchTerm('');
      setUserSearchLoading(false);
      setUserSearchError('');
      return;
    }

    let cancelled = false;
    const timeout = window.setTimeout(async () => {
      setUserSearchLoading(true);
      setUserSearchError('');
      try {
        const response = await apiClient.get('/users/search', { params: { q: term } });
        const data = response.data;
        const results = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        if (!cancelled) {
          setUserSearchResults(results as T[]);
          setUserSearchTerm(term);
        }
      } catch (error) {
        if (!cancelled) {
          setUserSearchResults([]);
          setUserSearchTerm(term);
          setUserSearchError(error instanceof Error ? error.message : t('user_search_failed'));
        }
      } finally {
        if (!cancelled) setUserSearchLoading(false);
      }
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [value, entityType, debounceMs, t]);

  const effectiveMatchByNameOnly = preferNameOnly || matchByNameOnly;

  /* ---- search logic ---- */
  const localSuggestions = useMemo(() => {
    const term = value.toLowerCase().trim();
    if (!term) return [];
    const scored = (visibleItems || [])
      .map((item) => ({ item, score: scoreMatch(item, term, effectiveMatchByNameOnly) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 50).map((x) => x.item);
  }, [value, visibleItems, effectiveMatchByNameOnly]);
  const suggestions = useMemo(() => {
    if (entityType === 'user' && value.trim()) {
      const excludeSet = new Set((excludeIds || []).map(String));
      const serverRaw = userSearchTerm === value.trim() ? userSearchResults : [];
      const server = excludeSet.size ? serverRaw.filter((it: any) => !excludeSet.has(String(it?.id ?? (it as any)?.[valueField] ?? ''))) : serverRaw;
      const local = localSuggestions;
      if (server.length === 0) return local;
      const seen = new Set(server.map((it: any) => String(it?.id || '')));
      const extras = local.filter((it: any) => it?.id && !seen.has(String(it.id)));
      return extras.length ? [...server, ...extras] : server;
    }
    return localSuggestions;
  }, [entityType, value, userSearchTerm, userSearchResults, localSuggestions, excludeIds, valueField]);
  const activeUserSearchError = userSearchTerm === value.trim() ? userSearchError : '';
  const isUserSearchPending = entityType === 'user' && !!value.trim() &&
    (userSearchLoading || userSearchTerm !== value.trim()) && !activeUserSearchError;

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const el = inputRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setDropdownRect({ top: r.top, left: r.left, width: r.width, bottom: r.bottom });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, value, suggestions.length, visibleItems.length]);

  /* ---- keyboard nav ---- */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    const list = (showAllOnFocus && !value.trim()) ? visibleItems : suggestions;
    const maxIdx = list.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((p) => (p < maxIdx ? p + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((p) => (p > 0 ? p - 1 : maxIdx));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (list.length > 0 && activeIdx >= 0) {
        const item = list[activeIdx];
        selectItem(item);
      } else if (allowCreate && value.trim()) {
        setShowCreateDialog(true);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIdx(-1);
    }
  };

  /* ---- blur ---- */
  const handleBlur = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setOpen(false);
      setActiveIdx(-1);
      resolveAndSelect(value);
    }, 150);
  };

  /* ---- focus ---- */
  const handleFocus = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
    setActiveIdx(0);
    if (showAllOnFocus && !value.trim() && visibleItems.length > 0) {
      /* dropdown will show all items via `showAllOnFocus` render logic */
    }
  };

  /* ---- select item ---- */
  const selectItem = (item: T) => {
    const display = resolveDisplay(item, displayField, entityType);
    setValue(display);
    setSelectedValue(display);
    onValueChange?.(display);
    onSelect(item);
    setOpen(false);
    setActiveIdx(-1);
    setShowCreateDialog(false);
    inputRef.current?.blur();
  };

  /* ---- resolve typed value to an existing item ---- */
  const resolveAndSelect = (raw: string) => {
    if (!raw) {
      onSelect(null);
      return;
    }
    const term = raw.toLowerCase().trim();
    const exact = items.find(
      (it) => resolveDisplay(it, displayField, entityType).toLowerCase() === term
    );
    if (exact) {
      selectItem(exact);
    } else if (allowCreate && createEndpoint) {
      /* if create-on-blur is desired, enable here */
    }
  };

  /* ---- create new entity ---- */
  const handleCreate = async (payload?: Record<string, unknown>) => {
    if (!createEndpoint) return;
    setCreating(true);
    setErrors({});
    try {
      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      const body = {
        ...createPayload,
        ...(roleLabel ? { roleLabel } : {}),
        ...(payload || {}),
      };
      const res = await fetch(createEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = data?.error || data?.message || `Failed to create ${entityType}`;
        setErrors({ general: String(errMsg) });
        return;
      }
      const raw = data.data ?? data.item ?? data.user ?? data;
      const created = (raw as any)?.user ? (raw as any).user : raw;
      if (!created || !created.id) {
        setErrors({ general: t('failedToCreateUser') || '????? ????? ?????? ???' });
        return;
      }
      setItems((prev) => {
        const exists = prev.some((it) => String((it as any)[valueField] ?? it.id) === String((created as any)[valueField] ?? created.id));
        return exists ? prev : [...prev, created];
      });
      const createdUser = entityType === 'user'
        ? {
            ...created,
            name: created.name || created.displayName || created.display_name || createName.trim(),
            username: created.username || (typeof (payload as any)?.username === 'string' ? (payload as any).username : createName.trim()),
          }
        : created;
      selectItem(createdUser);
    } catch (e) {
      setErrors({ general: e instanceof Error ? e.message : `??? ?? ????? ${entityType}` });
    } finally {
      setCreating(false);
      setShowCreateDialog(false);
    }
  };

  /* ---- dropdown list ---- */
  const renderList = () => {
    let list: T[] = suggestions;
    if (showAllOnFocus && open && !value.trim()) {
      list = visibleItems;
    }
    const showCreateOption = allowCreate && value.trim() && selectedValue !== value.trim() && list.length === 0 &&
      !isUserSearchPending && !activeUserSearchError;
    if (list.length === 0 && !showCreateOption) return null;
    const visibleCount = showCreateOption ? 1 : Math.min(list.length, maxVisibleItems);
    const dynamicHeight = showCreateOption ? 68 : visibleCount * 52;
    const rect = dropdownRect;
    const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
    const spaceBelow = Math.max(0, viewportHeight - rect.bottom - 8);
    const spaceAbove = Math.max(0, rect.top - 8);
    const openUpward = spaceBelow < 160 && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.min(dynamicHeight, Math.max(120, availableSpace || dynamicHeight));
    const minHeight = Math.min(visibleCount * 36, maxHeight);
    const top = openUpward ? Math.max(8, rect.top - maxHeight) : rect.bottom;
    const content = (
      <Card
        role="listbox"
        id={listboxId}
        onMouseDown={(e) => e.preventDefault()}
        sx={{
          position: 'fixed',
          top,
          left: rect.left,
          width: rect.width || 'auto',
          maxHeight: `${maxHeight}px`,
          minHeight: `${minHeight}px`,
          zIndex: 1500,
          overflowY: 'auto',
          boxShadow: 3,
        }}
      >
        <List dense disablePadding>
          {showCreateOption ? (
            <ListItem
              button
              role="option"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowCreateDialog(true);
              }}
              sx={{
                minHeight: 64,
                bgcolor: 'action.hover',
                borderLeft: 3,
                borderColor: 'primary.main',
                '&:hover': { bgcolor: 'action.selected' },
              }}
            >
              <ListItemAvatar>
                <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main' }}>
                  <PersonAdd fontSize="small" />
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={t('add_user_from_search', { query: value.trim() })}
                secondary={t('createNewUser')}
                primaryTypographyProps={{ noWrap: true, fontWeight: 700, color: 'primary.main' }}
                secondaryTypographyProps={{ noWrap: true }}
              />
            </ListItem>
          ) : null}
          {list.map((item, idx) => {
            const isActive = idx === activeIdx;
            const display = resolveDisplay(item, displayField, entityType);
             const secondary = resolveSecondary(item, secondaryFields, entityType);
            return (
              <ListItem
                button
                key={String((item as any)[valueField] ?? item.id ?? idx)}
                role="option"
                id={`${listboxId}-opt-${idx}`}
                aria-selected={isActive}
                selected={isActive}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectItem(item);
                }}
                sx={{
                  bgcolor: isActive ? 'action.selected' : 'transparent',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                 {entityType === 'user' ? (
                   <ListItemAvatar>
                     <Avatar src={resolveAvatar(item)} sx={{ width: 24, height: 24, fontSize: '0.75rem' }}>
                       {display?.[0]?.toUpperCase() || ''}
                     </Avatar>
                   </ListItemAvatar>
                 ) : null}
                 <ListItemText
                   primary={display}
                   secondary={showSecondaryText ? secondary : undefined}
                   primaryTypographyProps={{ noWrap: true }}
                   secondaryTypographyProps={{ noWrap: true }}
                 />
              </ListItem>
            );
          })}
        </List>
      </Card>
    );
    return ReactDOM.createPortal(content, document.body);
  };

  /* ---- create dialog ---- */
  const renderCreateDialog = () => {
const isEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
const isPhone = (val: string) => /^[+]?[\d\s\-()]{7,15}$/.test(val.trim());
const getIranNationalNumber = (val: string) => {
  const digits = val.trim().replace(/\D/g, '');
  if (digits.startsWith('0098')) return digits.slice(4);
  if (digits.startsWith('98')) return digits.slice(2);
  return digits.startsWith('0') ? digits.slice(1) : digits;
};
const isIranPhone = (val: string) => /^9\d{9}$/.test(getIranNationalNumber(val));
const normalizeIranPhone = (val: string) => {
  const nationalNumber = getIranNationalNumber(val);
  return /^9\d{9}$/.test(nationalNumber) ? `+98${nationalNumber}` : val.trim();
};
const getEmailOrMobileError = (value: string) => {
  const val = value.trim();
  if (!val) return t('emailOrMobileRequired') || 'Email or mobile is required';
  if (/^[+\d\s\-()]+$/.test(val) && /\d/.test(val) && !isIranPhone(val)) {
    return t('invalidIranianMobileFormat') || 'Enter a valid Iranian mobile number, e.g. +989123456789';
  }
  if (!isEmail(val) && !isIranPhone(val)) {
    return t('invalidEmailOrMobile') || 'Invalid email or mobile number';
  }
  return '';
};

    const submit = async () => {
      const next: Record<string, string> = {};
      if (!createName.trim()) next.name = t('nameRequired') || 'Name is required';
      if (entityType === 'user') {
        const emailError = getEmailOrMobileError(createEmail);
        if (emailError) next.email = emailError;
      }
      if (Object.keys(next).length > 0) {
        setLocalErrors(next);
        return;
      }

      const rawName = createName.trim();
      const rawContact = createEmail.trim();
      const normalizedPhoneValue =
        entityType === 'user' && normalizeIranianPhoneOnCreate && isIranPhone(rawContact)
          ? normalizeIranPhone(rawContact)
          : rawContact;
      const isPhoneValue = isPhone(normalizedPhoneValue);
      const isEmailValue = isEmail(normalizedPhoneValue);

      // If username/name contains Persian (or non-English username chars), do NOT error.
      // Generate a random 4-letter English username + last 4 digits of entered mobile (total 8 chars).
      const shouldAutoUsername =
        entityType === 'user' &&
        (hasPersianChars(rawName) || !ENGLISH_USERNAME_RE.test(rawName));
      const generatedUsername = shouldAutoUsername
        ? buildAutoUsername(isPhoneValue ? normalizedPhoneValue : rawContact)
        : rawName;

      setSaving(true);
      await handleCreate({
        username: generatedUsername,
        // Keep the entered name for display when we auto-generate the username (especially Persian names).
        ...(entityType === 'user' && shouldAutoUsername ? { name: rawName } : {}),
        ...(isEmailValue ? { email: normalizedPhoneValue } : {}),
        ...(isPhoneValue ? { phone: normalizedPhoneValue } : {}),
        ...createPayload,
      });
      setSaving(false);
    };

    return (
      <StandardDialog
        open={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        size="xs"
        title={`${t('createNew') || 'Create New'} ${t(entityType) || entityType}${roleLabel ? ` - ${roleLabel}` : ''}`}
        actions={
          <>
            <Button onClick={() => setShowCreateDialog(false)} disabled={saving}>
              {t('cancel') || '???'}
            </Button>
            <Button
              onClick={submit}
              variant="contained"
              disabled={
                saving ||
                !createName.trim() ||
                (entityType === 'user' &&
                  normalizeIranianPhoneOnCreate &&
                  !(
                    isEmail(createEmail) ||
                    (isIranPhone(createEmail) && normalizeIranPhone(createEmail) === createEmail.trim())
                  ))
              }
              startIcon={saving ? <CircularProgress size={16} /> : <CheckCircle />}
            >
              {saving ? (t('creating') || '?? ??? ?????...') : (t('createAndAdd') || '????? ? ??????')}
            </Button>
          </>
        }
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          {errors.general || localErrors.general ? (
            <Typography color="error" variant="body2">{errors.general || localErrors.general}</Typography>
          ) : null}
          <TextField
            label={t('name') || '???'}
            value={createName}
            onChange={(e) => { setCreateName(e.target.value); if (localErrors.name) setLocalErrors((p) => { const n = { ...p }; delete n.name; return n; }); }}
            error={!!localErrors.name}
            helperText={localErrors.name}
            autoFocus
            fullWidth
          />
          {entityType === 'user' ? (
            <TextField
              label={t('emailOrMobile') || '????? ?? ??????'}
              value={createEmail}
              onChange={(e) => { setCreateEmail(e.target.value); if (localErrors.email) setLocalErrors((p) => { const n = { ...p }; delete n.email; return n; }); }}
              onBlur={() => {
                if (createEmail.trim()) {
                  const normalizedValue = normalizeIranianPhoneOnCreate && isIranPhone(createEmail)
                    ? normalizeIranPhone(createEmail)
                    : createEmail;
                  if (normalizedValue !== createEmail) {
                    setCreateEmail(normalizedValue);
                  }
                  const error = getEmailOrMobileError(normalizedValue);
                  setLocalErrors((current) => {
                    if (error) return { ...current, email: error };
                    const remainingErrors = { ...current };
                    delete remainingErrors.email;
                    return remainingErrors;
                  });
                }
              }}
              error={!!localErrors.email}
              helperText={localErrors.email || createEmailHelperText || (t('emailOrMobileHelperText') || '????? ?? ????? ?????? ?? ???? ????')}
              inputProps={
                normalizeIranianPhoneOnCreate
                  ? { dir: 'ltr', style: { direction: 'ltr', textAlign: 'left' } }
                  : undefined
              }
              fullWidth
            />
          ) : null}
        </Box>
      </StandardDialog>
    );
  };

  const isLoading = loadingProp || loading;
  const validChildren = typeof children === 'string' ||
    typeof children === 'number' ||
    Array.isArray(children) ||
    React.isValidElement(children)
    ? children
    : null;

  return (
    <>
      <Box className={className} style={style} sx={{ position: 'relative', width: '100%' }}>
        {validChildren}
        <TextField
          ref={inputRef}
          inputProps={{
            name: antiFillName,
            autoComplete: 'new-password',
            autoCorrect: 'off',
            autoCapitalize: 'off',
            spellCheck: false,
            inputMode: 'text',
            role: 'combobox',
            'aria-autocomplete': 'list',
            'aria-expanded': open,
            'aria-haspopup': 'listbox',
            'aria-controls': open ? listboxId : undefined,
            'aria-activedescendant': open && activeIdx >= 0 ? `${listboxId}-opt-${activeIdx}` : undefined,
            'aria-label': label || entityType,
          }}
          fullWidth
          size={size}
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            setSelectedValue(null);
            setValue(v);
            onValueChange?.(v);
            setActiveIdx(0);
            if (!open) setOpen(true);
          }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          disabled={disabled || isLoading}
          placeholder={placeholder || t(`search${entityType.charAt(0).toUpperCase() + entityType.slice(1)}Placeholder`) || `?????? ${entityType}...`}
          label={label}
          error={!!activeUserSearchError}
          helperText={activeUserSearchError || undefined}
          variant={variant}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <ManageSearchRounded fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                {isLoading || userSearchLoading ? (
                  <CircularProgress size={18} />
                ) : null}
              </InputAdornment>
            ),
          }}
        />
        {renderCreateDialog()}
      </Box>
      {open && (suggestions.length > 0 || (showAllOnFocus && !value.trim() && visibleItems.length > 0) || (allowCreate && value.trim() && suggestions.length === 0 && !isUserSearchPending && !activeUserSearchError)) ? renderList() : null}
    </>
  );
}

export default EntityAutocomplete;


