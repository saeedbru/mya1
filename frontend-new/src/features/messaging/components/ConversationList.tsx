import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  Badge,
  Chip, IconButton,
  TextField,
  InputAdornment,
  Divider,
  Button,
  Skeleton,
  Tooltip,
  Menu,
  MenuItem,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import { formatNumber } from '@/utils/number';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ChatIcon from '@mui/icons-material/Chat';
import { useNavigate } from 'react-router-dom';
import { toDisplayDate, timeAgoDisplay, isToday, isYesterday } from '../../../utils/date';
import { getCurrentLanguage } from '../../../constants/projectDomainTranslations';
import { apiFetch, normalizeAvatarUrl } from '@/utils/api';
import { useUserStore } from '@/features/users/store/user.store';
import { messagingService, dedupeDirectConversations } from '../services/messaging.service';
import { useMessagingStore } from '../store/messaging.store';
import { displayName as getUserDisplayName } from '../../../components/common/UserAvatar';

interface User {
  id: string;
  username?: string;
  name?: string;
  email?: string;
  avatar_url?: string;
  avatar?: string;
  status?: string;
}

interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name?: string;
  participants?: string[];
  last_message_preview?: string;
  unread_count?: number;
  last_message_at?: string;
  updated_at?: string;
}

interface ConversationListProps {
  onNewConversation?: () => void;
  activeConversationId?: string;
  onUnreadCountChange?: (count: number) => void;
  hideTitle?: boolean;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

const _getInitials = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getDisplayName = (user?: User) => getUserDisplayName(user) || 'Unknown';

const stringToColor = (str: string): string => {
  const colors = [
    '#d32f2f', '#c2185b', '#7b1fa2', '#512da8',
    '#303f9f', '#1976d2', '#0288d1', '#0097a7',
    '#00796b', '#388e3c', '#689f38', '#f57c00',
    '#e64a19', '#5d4037', '#455a64',
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const formatConversationTime = (dateString?: string, dateFormat?: string): string => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';

  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  if (isToday(date)) {
    return isFa ? 'امروز' : 'Today';
  }
  if (isYesterday(date)) {
    return isFa ? 'دیروز' : 'Yesterday';
  }

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays < 7) {
    return timeAgoDisplay(date);
  }

  return toDisplayDate(dateString, dateFormat);
};

const keepOneDirectConversationPerPair = dedupeDirectConversations;

export const ConversationList: React.FC<ConversationListProps> = ({ onNewConversation, activeConversationId, onUnreadCountChange, hideTitle, searchQuery, onSearchChange }) => {
  const { t } = useTranslation();
  const { settings } = useUserStore();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [internalSearch, setInternalSearch] = useState('');
  const [_usersLoading, setUsersLoading] = useState(false);
  const navigate = useNavigate();
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [menuConversationId, setMenuConversationId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const isInitialSearch = useRef(true);

  const search = searchQuery ?? internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;

  useEffect(() => {
    loadConversations(0, true);
    loadUsers();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isInitialSearch.current) {
      isInitialSearch.current = false;
      return;
    }
    setConversations([]);
    loadConversations(0, true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    if (!activeConversationId) return;
    const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);
    if (!activeConversation?.unread_count) return;
    let cancelled = false;
    messagingService.markConversationAsRead(activeConversationId)
      .then(() => {
        if (cancelled) return;
        setConversations((prev) => prev.map((conversation) =>
          conversation.id === activeConversationId ? { ...conversation, unread_count: 0 } : conversation
        ));
      })
      .catch((error) => console.error('Failed to mark conversation as read:', error));
    return () => { cancelled = true; };
  }, [activeConversationId, conversations]);

  const loadUsers = async () => {
    try {
      setUsersLoading(true);
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const res = await apiFetch(`${base}/users/public`);
      if (res.ok) {
        const data = await res.json();
        setAllUsers(Array.isArray(data?.data) ? data.data : []);
      }
    } catch (err) {
      console.error('Failed to load users for messaging:', err);
      setAllUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  const loadConversations = async (offset = 0, replace = false) => {
    try {
      if (replace) setLoading(true);
      else setLoadingMore(true);
      setError(null);
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const url = search.trim()
        ? `${base}/messaging/conversations/search?q=${encodeURIComponent(search.trim())}&limit=20&offset=${offset}`
        : `${base}/messaging/conversations?limit=20&offset=${offset}`;
      const response = await apiFetch(url);
      if (!response.ok) throw new Error(`Failed to load conversations: ${response.status}`);
      const data = await response.json();
      const page = keepOneDirectConversationPerPair(Array.isArray(data?.conversations) ? data.conversations : []);
      const existingIds = new Set(conversations.map((c) => c.id));
      const fresh = page.filter((c) => !existingIds.has(c.id));
      setConversations(replace ? (page as Conversation[]) : [...conversations, ...(fresh as Conversation[])]);
      setHasMore(Boolean(data.hasMore));
      if (!search.trim()) {
        const total = Math.max(0, Number(data.totalUnreadCount) || 0);
        useMessagingStore.getState().setUnreadCount(total);
        onUnreadCountChange?.(total);
      }
    } catch (err: any) {
      console.error('Error loading conversations:', err);
      setError(err?.message || 'Failed to load conversations');
      if (replace) setConversations([]);
    } finally {
      if (replace) setLoading(false);
      else setLoadingMore(false);
    }
  };

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    allUsers.forEach((u) => map.set(u.id, u));
    return map;
  }, [allUsers]);

  const getOtherParticipant = (conversation: Conversation): User | undefined => {
    if (conversation.type !== 'direct' || !conversation.participants?.length) return undefined;
    const currentUserId = (() => {
      try {
        const raw = localStorage.getItem('user');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.id || null;
      } catch {
        return null;
      }
    })();
    const otherId = currentUserId
      ? conversation.participants.find((p) => p !== currentUserId)
      : conversation.participants[0];
    return otherId ? userMap.get(otherId) : undefined;
  };

  const getConversationTitle = (conversation: Conversation): string => {
    if (conversation.type === 'group') {
      return conversation.name || t('messaging_group_chat');
    }
    const other = getOtherParticipant(conversation);
    return getDisplayName(other) || t('messaging_direct_message');
  };

  const getConversationAvatar = (conversation: Conversation): { name: string; src?: string; color?: string; type?: 'direct' | 'group' } => {
    if (conversation.type === 'group') {
      return { name: conversation.name || t('messaging_group_chat'), type: 'group' };
    }
    const other = getOtherParticipant(conversation);
    if (other?.avatar_url || other?.avatar) {
      return { name: getDisplayName(other), src: normalizeAvatarUrl(other.avatar_url || other.avatar, other?.id), type: 'direct' };
    }
    const name = getDisplayName(other) || t('messaging_direct_message');
    return { name, color: stringToColor(name), type: 'direct' };
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, conversationId: string) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setMenuConversationId(conversationId);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
    setMenuConversationId(null);
  };

  const handleOpenConversation = (conversation: Conversation) => {
    if (conversation.unread_count && conversation.unread_count > 0) {
      setConversations((prev) => prev.map((item) =>
        item.id === conversation.id ? { ...item, unread_count: 0 } : item
      ));
      const current = useMessagingStore.getState().unreadCount;
      const prevUnread = conversation.unread_count || 0;
      const next = Math.max(0, current - prevUnread);
      useMessagingStore.getState().setUnreadCount(next);
      onUnreadCountChange?.(next);
      messagingService.markConversationAsRead(conversation.id).catch((error) => {
        console.error('Failed to mark conversation as read:', error);
        loadConversations();
      });
    }
    navigate(`/messages/conversations/${conversation.id}`);
  };

  const handleDeleteConversation = async (conversationId: string) => {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      await apiFetch(`${base}/messaging/conversations/${conversationId}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
    handleMenuClose();
  };

  if (loading) {
    return (
      <Box sx={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {!hideTitle && (
          <Box sx={{ p: 2, pb: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ChatIcon sx={{ color: 'white', fontSize: 18 }} />
              </Box>
              {t('messaging_title')}
            </Typography>
            <Skeleton variant="rounded" height={40} sx={{ mb: 1.5 }} />
          </Box>
        )}
        {!hideTitle && <Divider />}
        <List sx={{ flex: 1, overflow: 'auto', p: 1 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <ListItem key={i} disablePadding sx={{ mb: 0.25 }}>
              <ListItemButton disabled sx={{ borderRadius: 2, mx: 0.5 }}>
                <ListItemAvatar>
                  <Skeleton variant="circular" width={48} height={48} />
                </ListItemAvatar>
                <ListItemText
                  primary={<Skeleton variant="text" width="70%" height={20} sx={{ mb: 0.5 }} />}
                  secondary={<Skeleton variant="text" width="50%" height={16} />}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}>
        {!hideTitle && (
          <Box sx={{ p: 2, pb: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ChatIcon sx={{ color: 'white', fontSize: 18 }} />
              </Box>
              {t('messaging_title')}
            </Typography>
          </Box>
        )}
        {!hideTitle && <Divider />}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 3, gap: 2 }}>
          <Typography variant="body2" color="error" sx={{ textAlign: 'center' }}>{error}</Typography>
          <Button size="small" variant="outlined" onClick={() => loadConversations(0, true)}>{t('messaging_retry')}</Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}>
      {!hideTitle && (
        <Box sx={{ p: 2, pb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ChatIcon sx={{ color: 'white', fontSize: 18 }} />
              </Box>
              {t('messaging_title')}
            </Typography>
            {onNewConversation && (
              <Tooltip title={t('messaging_new_conversation')}>
                <IconButton
                  onClick={onNewConversation}
                  size="small"
                  sx={{
                    bgcolor: 'primary.main',
                    color: 'white',
                    '&:hover': { bgcolor: 'primary.dark' },
                    width: 36,
                    height: 36,
                  }}
                >
                  <AddRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
          <TextField
            fullWidth
            size="small"
            placeholder={t('messaging_search_placeholder') || 'جستجو در نام یا پیام‌ها...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ManageSearchRoundedIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: 'background.default',
                '& fieldset': {
                  borderColor: 'divider',
                },
                '&:hover fieldset': {
                  borderColor: 'primary.main',
                },
                '&.Mui-focused fieldset': {
                  borderColor: 'primary.main',
                },
              },
            }}
          />
        </Box>
      )}
      {!hideTitle && <Divider />}
      <List sx={{ flex: 1, overflow: 'auto', p: hideTitle ? 1 : 0, minHeight: 0 }}>
        {conversations.map((conversation) => {
          const avatar = getConversationAvatar(conversation);
          const title = getConversationTitle(conversation);
          const isActive = conversation.id === activeConversationId;
          const timeStr = formatConversationTime(conversation.last_message_at || conversation.updated_at, settings?.dateFormat);
          const hasUnread = conversation.unread_count && conversation.unread_count > 0;
          const previewText = conversation.last_message_preview || t('messaging_no_messages');

          return (
            <ListItem key={conversation.id} disablePadding sx={{ mb: 0.25 }}>
              <ListItemButton
                onClick={() => handleOpenConversation(conversation)}
                sx={{
                  borderRadius: 2,
                  mx: 0.5,
                  position: 'relative',
                  bgcolor: isActive ? 'rgba(25, 118, 210, 0.08)' : 'transparent',
                  '&:hover': {
                    bgcolor: isActive ? 'rgba(25, 118, 210, 0.12)' : 'action.hover',
                  },
                  '&::before': isActive
                    ? {
                        content: '""',
                        position: 'absolute',
                        left: 0,
                        top: '25%',
                        bottom: '25%',
                        width: 3,
                        borderRadius: 2,
                        bgcolor: 'primary.main',
                      }
                    : undefined,
                  transition: 'background-color 0.2s ease',
                }}
              >
                <ListItemAvatar>
                  <Badge
                    overlap="circular"
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                    badgeContent={
                      hasUnread ? (
                        <Chip
                          label={conversation.unread_count && conversation.unread_count > 99 ? '۹۹+' : formatNumber(conversation.unread_count)}
                          size="small"
                          sx={{
                            height: 20,
                            minWidth: 20,
                            bgcolor: 'primary.main',
                            color: 'white',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            '& .MuiChip-label': { px: 0.5 },
                          }}
                        />
                      ) : undefined
                    }
                  >
                    <Avatar
                      src={avatar.src}
                      sx={{
                        bgcolor: avatar.color || (conversation.type === 'group' ? 'secondary.light' : 'primary.light'),
                        color: conversation.type === 'group' ? 'secondary.dark' : 'primary.dark',
                        width: 52,
                        height: 52,
                      }}
                    >
                      {!avatar.src && (conversation.type === 'group' ? <GroupsRoundedIcon fontSize="small" /> : <PersonRoundedIcon fontSize="small" />)}
                    </Avatar>
                  </Badge>
                </ListItemAvatar>
                <ListItemText
                  primaryTypographyProps={{ component: 'div' }}
                  secondaryTypographyProps={{ component: 'div' }}
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: hasUnread ? 700 : 600,
                          lineHeight: 1.3,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {title}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                        {timeStr && (
                          <Typography
                            variant="caption"
                            sx={{
                              color: hasUnread ? 'primary.main' : 'text.secondary',
                              fontWeight: hasUnread ? 600 : 400,
                              fontSize: '0.7rem',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {timeStr}
                          </Typography>
                        )}
                        <IconButton
                          size="small"
                          onClick={(e) => handleMenuOpen(e, conversation.id)}
                          sx={{ opacity: 0.7, '&:hover': { opacity: 1 } }}
                        >
                          <MoreVertIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </Box>
                  }
                  secondary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.3 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          color: hasUnread ? 'text.primary' : 'text.secondary',
                          fontWeight: hasUnread ? 500 : 400,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          flex: 1,
                          fontSize: '0.8125rem',
                        }}
                      >
                        {previewText}
                      </Typography>
                    </Box>
                  }
                />
              </ListItemButton>
            </ListItem>
          );
        })}
        {hasMore && (
          <Box sx={{ textAlign: 'center', py: 1.5 }}>
            <Button variant="outlined" size="small" disabled={loadingMore || !hasMore} onClick={() => loadConversations(conversations.length, false)}>
              {loadingMore ? (t('loading') || 'Loading...') : (t('load_more') || 'Load more')}
            </Button>
          </Box>
        )}
        {conversations.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 6, px: 2 }}>
            <ChatIcon sx={{ fontSize: 48, mb: 1, opacity: 0.6 }} />
            <Typography variant="body2" color="text.secondary">
              {search ? t('search_no_results').replace('{{query}}', search) : t('messaging_no_conversations')}
            </Typography>
            {!search && onNewConversation && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {t('messaging_start_conversation')}
              </Typography>
            )}
          </Box>
        )}
      </List>

      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={() => { handleMenuClose(); }}>
          {t('messaging_pin') || 'Pin'}
        </MenuItem>
        <MenuItem onClick={() => { handleMenuClose(); }}>
          {t('messaging_mute') || 'Mute'}
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => menuConversationId && handleDeleteConversation(menuConversationId)} sx={{ color: 'error.main' }}>
          {t('delete') || 'DeleteRounded'}
        </MenuItem>
      </Menu>
    </Box>
  );
};

