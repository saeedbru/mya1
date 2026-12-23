import React, { useEffect, useRef, useState } from 'react';
import StandardDialog from '../../../components/common/StandardDialog';
import { Box, Container, Typography, Card, CardContent, List, ListItem, ListItemText, ListItemAvatar, Avatar, CircularProgress, Alert, IconButton, Badge, Divider, Button, Tabs, Tab, TextField, InputAdornment, Tooltip } from '@mui/material';
import {
  InboxRounded as InboxRoundedIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  Check as CheckIcon,
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  Inventory2Rounded as ResourceIcon,
  DynamicFeedRounded as PostIcon,
  AddRounded as AddRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { safeFormatDistanceToNow } from '@/utils/date';
import { fixPersianMojibake } from '@/utils/fixPersianMojibake';
import { useInboxStore } from '../store/inbox.store';
import { useInboxActions } from '../hooks/useInboxActions';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/utils/number';
import { ConversationList } from '@features/messaging/components/ConversationList';
import EntityAutocomplete from '@/components/common/EntityAutocomplete';

const maybeTranslate = (text: string | undefined, t: any, _locale?: string): string => {
  if (!text) return text || '';

  const looksLikeKey = /^[a-zA-Z0-9_.]+$/;

  if (looksLikeKey.test(text) && text.includes('.')) {
    return t(text) || text;
  }

  if (text.includes('{{')) {
    return t('notification.generic_notification') || text;
  }

  return text;
};

const getTypeColor = (type: string): 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'error' | 'default' => {
  switch (type) {
    case 'activity':
    case 'activityProjectLink':
      return 'warning';
    case 'project':
    case 'projectAssignment':
      return 'primary';
    case 'resource':
      return 'info';
    case 'post':
      return 'secondary';
    default:
      return 'default';
  }
};

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'activity':
    case 'activityProjectLink':
      return <ActivityIcon fontSize="small" />;
    case 'project':
    case 'projectAssignment':
      return <ProjectIcon fontSize="small" />;
    case 'resource':
      return <ResourceIcon fontSize="small" />;
    case 'post':
      return <PostIcon fontSize="small" />;
    default:
      return <InboxRoundedIcon fontSize="small" />;
  }
};

const InboxPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');
  const {
    items,
    unreadCount,
    hasMore,
    isLoadingMore,
    isLoading,
    error,
    filter,
    searchQuery,
    inboxTab,
    setFilter,
    setSearchQuery,
    setInboxTab,
    markAllAsRead,
    refresh,
    loadMore,
    setError,
  } = useInboxStore();

  const { handleMarkAsRead, handleDelete } = useInboxActions();
  const [currentUserId, setCurrentUserId] = useState('');
  const [messagesUnreadCount, setMessagesUnreadCount] = useState(0);
  const [messagesSearchQuery, setMessagesSearchQuery] = useState('');
  const [showNewConversation, setShowNewConversation] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        if (user?.id) setCurrentUserId(user.id);
      } catch {
        // ignore parse error
      }
    }
  }, []);

  useEffect(() => {
    if (currentUserId) {
      refresh();
    }
  }, [currentUserId, refresh]);

  const isRead = (msg: any) => {
    const readBy = Array.isArray(msg.read_by) ? msg.read_by : [];
    return readBy.includes(currentUserId);
  };

  const filteredItems = items.filter((msg) => {
    const read = isRead(msg);
    if (filter === 'unread' && read) return false;
    if (filter === 'read' && !read) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        msg.message?.toLowerCase().includes(q) ||
        (msg.message_fa || '').toLowerCase().includes(q) ||
        msg.display_name?.toLowerCase().includes(q) ||
        msg.type?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderMessageWithLink = (msg: any) => {
    const rawText = isFa ? (msg.message_fa || msg.message) : (msg.message || msg.message_fa);
    const text = maybeTranslate(fixPersianMojibake(rawText), t, i18n.language);
    if (!text) return text;

    const templateParams = typeof msg.template_params === 'string'
      ? (() => {
          try {
            return JSON.parse(msg.template_params);
          } catch {
            return {};
          }
        })()
      : (msg.template_params || {});
    const meta = typeof msg.meta === 'string'
      ? (() => {
          try {
            return JSON.parse(msg.meta);
          } catch {
            return {};
          }
        })()
      : (msg.meta || {});

    const routeByEntityType: Record<string, string> = {
      project: '/projects',
      activity: '/activities',
      resource: '/resources',
      post: '/posts',
    };

    const links: Array<{ name: string; to: string }> = [];
    const pushLink = (name: unknown, to?: string) => {
      if (typeof name !== 'string') return;
      const trimmed = name.trim();
      if (!trimmed || !to) return;
      if (!links.some((l) => l.name === trimmed && l.to === to)) {
        links.push({ name: trimmed, to });
      }
    };

    const type = String(msg.type || '');
    const entityType = String(templateParams?.entityType || meta?.entityType || '').toLowerCase();

    // Main content entity (project/activity/resource/post and assignments)
    const contentRouteMap: Record<string, string> = {
      project: '/projects',
      projectAssignment: '/projects',
      activity: '/activities',
      teamAssignment: '/activities',
      activityProjectLink: '/activities',
      resource: '/resources',
      post: '/posts',
    };
    const contentParamByType: Record<string, string> = {
      project: 'projectName',
      projectAssignment: 'projectName',
      activity: 'activityName',
      teamAssignment: 'activityName',
      activityProjectLink: 'activityName',
      resource: 'resourceName',
      post: 'postName',
    };
    const contentBase = contentRouteMap[type];
    const contentParam = contentParamByType[type];
    const contentName = (contentParam && typeof templateParams?.[contentParam] === 'string')
      ? templateParams[contentParam]
      : (typeof templateParams?.entityName === 'string' ? templateParams.entityName : msg.content_name);
    if (contentBase && msg.item_id && contentName) {
      pushLink(contentName, `${contentBase}/${msg.item_id}?tab=team`);
    }

    // Smart-post approval/update notifications reference an underlying entity
    if (!contentBase && ['post_approval', 'post_approved', 'post_updated', 'post_rejected'].includes(type)) {
      const base = routeByEntityType[entityType];
      const entityName = typeof templateParams?.entityName === 'string' ? templateParams.entityName : msg.content_name;
      if (base && msg.item_id && entityName) {
        pushLink(entityName, `${base}/${msg.item_id}?tab=team`);
      }
    }

    // Follow notifications reference the actor user
    if (type === 'follow' && msg.from_user_id) {
      const actorName = typeof templateParams?.userName === 'string' ? templateParams.userName : undefined;
      pushLink(actorName, `/users/${msg.from_user_id}`);
    }

    // Conversation assignment references a conversation
    if (type === 'conversation' && msg.item_id) {
      const conversationName = typeof templateParams?.conversationName === 'string' ? templateParams.conversationName : msg.content_name;
      pushLink(conversationName, `/messages/conversations/${msg.item_id}`);
    }

    // Generic actor name fallback (when message contains actor name and we know sender)
    if (msg.from_user_id) {
      const actorName = typeof templateParams?.actorName === 'string'
        ? templateParams.actorName
        : (typeof templateParams?.userName === 'string' ? templateParams.userName : undefined);
      pushLink(actorName, `/users/${msg.from_user_id}`);
    }

    const applicable = links
      .map((l) => ({ ...l, index: text.lastIndexOf(l.name) }))
      .filter((l) => l.index >= 0)
      .sort((a, b) => a.index - b.index);

    if (applicable.length === 0) {
      return text;
    }

    const parts: React.ReactNode[] = [];
    let cursor = 0;
    applicable.forEach((link, idx) => {
      const start = text.indexOf(link.name, cursor);
      if (start < 0) return;
      if (start > cursor) {
        parts.push(text.substring(cursor, start));
      }
      parts.push(
        <Typography
          key={`${msg.id}-link-${idx}`}
          component="span"
          sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
          onClick={(e) => {
            e.stopPropagation();
            if (!isRead(msg)) void handleMarkAsRead(msg);
            navigate(link.to);
          }}
        >
          {link.name}
        </Typography>
      );
      cursor = start + link.name.length;
    });
    if (cursor < text.length) {
      parts.push(text.substring(cursor));
    }
    return <>{parts}</>;
  };

  const handleItemClick = async (msg: any) => {
    const read = isRead(msg);
    if (!read) {
      await handleMarkAsRead(msg);
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: 'all' | 'unread' | 'read') => {
    setFilter(newValue);
    refresh();
  };

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      refresh();
    }, 400);
  };

  if (isLoading && items.length === 0) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 6, sm: 8 } }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '50vh',
            gap: 2,
          }}
        >
          <CircularProgress />
          <Typography variant="body2" color="text.secondary">
            {t('loading') || 'Loading...'}
          </Typography>
        </Box>
      </Container>
    );
  }

  const totalUnread = unreadCount + messagesUnreadCount;

  return (
    <Container maxWidth="lg" dir={isFa ? 'rtl' : 'ltr'} sx={{ px: { xs: 1, sm: 2, md: 3 }, textAlign: isFa ? 'right' : 'left' }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }} dir={isFa ? 'rtl' : 'ltr'}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: { xs: 2, sm: 3 },
            flexDirection: { xs: 'column', sm: 'row' },
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
              {t('inbox_title')}
            </Typography>
            <Badge badgeContent={formatNumber(totalUnread)} color="error" invisible={totalUnread <= 0}>
              <InboxRoundedIcon fontSize="small" />
            </Badge>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            {unreadCount > 0 && (
              <Tooltip title={t('inbox_mark_as_read') || 'Mark all as read'}>
                <IconButton
                  onClick={markAllAsRead}
                  color="primary"
                  size="small"
                  aria-label={t('inbox_mark_as_read') || 'Mark all as read'}
                >
                  <CheckIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Typography variant="body2" color="text.secondary">
              {formatNumber(totalUnread)} {t('unread') || 'unread'}
            </Typography>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Card sx={{ mb: { xs: 2, sm: 3 } }}>
          <CardContent sx={{ p: { xs: 1, sm: 2 }, '&:last-child': { pb: { xs: 1, sm: 2 } } }}>
            <Tabs
              value={inboxTab}
              onChange={(_, v) => {
                setInboxTab(v);
                setFilter('unread');
                if (v === 'notifications') {
                  refresh();
                }
              }}
              variant="scrollable"
              allowScrollButtonsMobile
              sx={{ borderBottom: 1, borderColor: 'divider' }}
            >
              <Tab
                label={
                  <Badge
                    color="error"
                    badgeContent={formatNumber(unreadCount)}
                    invisible={unreadCount <= 0}
                    max={99}
                    anchorOrigin={{ vertical: 'top', horizontal: isFa ? 'left' : 'right' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25 }}>
                      {t('notifications') || 'Notifications'}
                    </Box>
                  </Badge>
                }
                value="notifications"
              />
              <Tab
                label={
                  <Badge
                    color="error"
                    badgeContent={formatNumber(messagesUnreadCount)}
                    invisible={messagesUnreadCount <= 0}
                    max={99}
                    anchorOrigin={{ vertical: 'top', horizontal: isFa ? 'left' : 'right' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25 }}>
                      {t('messages') || 'Messages'}
                    </Box>
                  </Badge>
                }
                value="messages"
              />
            </Tabs>
          </CardContent>
        </Card>

        {inboxTab === 'notifications' && (
          <>
            <Card sx={{ mb: { xs: 2, sm: 3 } }}>
              <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: { xs: 1.5, sm: 2 } }}>
                  <Tabs value={filter} onChange={handleTabChange} variant="scrollable" allowScrollButtonsMobile>
                    <Tab
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {t('all') || 'All'}
                        </Box>
                      }
                      value="all"
                    />
                    <Tab
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {t('unread') || 'Unread'}
                          <Typography variant="caption" color="text.secondary">
                            ({formatNumber(unreadCount)})
                          </Typography>
                        </Box>
                      }
                      value="unread"
                    />
                    <Tab
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {t('read') || 'Read'}
                        </Box>
                      }
                      value="read"
                    />
                  </Tabs>
                  <TextField
                    size="small"
                    label={t('search_inbox') || 'ManageSearchRounded notifications...'}
                    value={searchQuery}
                    onChange={handleSearchChange}
                    InputLabelProps={{ shrink: true }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <ManageSearchRoundedIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    }}
                    sx={{ width: { xs: '100%', sm: 360 } }}
                  />
                </Box>
              </CardContent>
            </Card>

            <Card>
              <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
                {filteredItems.length > 0 ? (
                  <>
                  <Box sx={{ maxHeight: { xs: 400, sm: 500 }, overflowY: 'auto' }}>
                    <List disablePadding>
                      {filteredItems.map((msg) => {
                        const read = isRead(msg);
                        const typeColor = getTypeColor(msg.type);
                        const typeIcon = getTypeIcon(msg.type);
                        return (
                          <React.Fragment key={msg.id}>
                            <ListItem
                              alignItems="flex-start"
                              sx={{
                                px: { xs: 2, sm: 3 },
                                py: { xs: 1.5, sm: 2 },
                                bgcolor: read ? 'transparent' : 'action.hover',
                                borderInlineStart: read ? 0 : { xs: 3, sm: 4 },
                                borderColor: 'primary.main',
                                transition: 'background-color 0.2s ease',
                                cursor: 'pointer',
                                '&:hover': {
                                  bgcolor: read ? 'action.selected' : 'action.selected',
                                },
                              }}
                              onClick={() => handleItemClick(msg)}
                            >
                              <ListItemAvatar>
                                <Avatar
                                  sx={{
                                    width: { xs: 32, sm: 36 },
                                    height: { xs: 32, sm: 36 },
                                    bgcolor: read ? 'action.disabledBackground' : `${typeColor}.main`,
                                    fontSize: '1rem',
                                  }}
                                >
                                  {read ? <InboxRoundedIcon fontSize="small" /> : typeIcon}
                                </Avatar>
                              </ListItemAvatar>
                              <ListItemText
                                primary={
                                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                                    <Typography variant="body2" sx={{ fontWeight: read ? 400 : 500, lineHeight: 1.4, textAlign: isFa ? 'right' : 'left', direction: isFa ? 'rtl' : 'ltr' }}>
                                      {renderMessageWithLink(msg)}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                      {msg.created_at ? safeFormatDistanceToNow(msg.created_at, { addSuffix: true } as any) : ''}
                                    </Typography>
                                  </Box>
                                }
                              />
                              <Box sx={{ marginInlineStart: { xs: 1, sm: 2 }, flexShrink: 0, alignSelf: 'center' }}>
                                <IconButton
                                  size="small"
                                  aria-label={t('delete') || 'DeleteRounded'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(msg);
                                  }}
                                  color="error"
                                >
                                  <DeleteRoundedIcon fontSize="small" />
                                </IconButton>
                              </Box>
                            </ListItem>
                            <Divider component="li" sx={{ borderColor: 'divider' }} />
                          </React.Fragment>
                        );
                      })}
                    </List>
                  </Box>
                  {hasMore && (
                    <Box sx={{ textAlign: 'center', py: 2 }}>
                      <Button variant="outlined" size="small" disabled={isLoadingMore} onClick={() => loadMore()}>
                        {isLoadingMore ? (t('loading') || 'Loading...') : (t('load_more') || 'Load more')}
                      </Button>
                    </Box>
                  )}
                  </>
                ) : (
                  <Box sx={{ textAlign: 'center', py: { xs: 4, sm: 6 }, px: 2 }}>
                    <InboxRoundedIcon sx={{ fontSize: { xs: 40, sm: 48 }, color: 'text.disabled', mb: 1.5 }} />
                    <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }}>
                      {filter === 'unread'
                        ? (t('inbox_no_unread') || 'No unread notifications')
                        : filter === 'read'
                        ? (t('inbox_no_read') || 'No read notifications')
                        : (t('inbox_no_notifications') || 'No notifications yet')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      {t('inbox_empty_cta_text') || 'When you receive notifications, they will appear here.'}
                    </Typography>
                    <Button variant="outlined" size="small" onClick={() => navigate('/projects')}>
                      {t('inbox_empty_cta_button') || 'Go to Projects'}
                    </Button>
                  </Box>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {inboxTab === 'messages' && (
          <Card>
            <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  mb: { xs: 1.5, sm: 2 },
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' }, fontWeight: 700 }}>
                    {t('messaging_title')}
                  </Typography>
                  <Tooltip title={t('messaging_new_conversation')}>
                    <IconButton
                      onClick={() => setShowNewConversation(true)}
                      size="small"
                      aria-label={t('messaging_new_conversation') || 'New conversation'}
                      sx={{
                        bgcolor: 'primary.main',
                        color: 'white',
                        '&:hover': { bgcolor: 'primary.dark' },
                        width: { xs: 32, sm: 36 },
                        height: { xs: 32, sm: 36 },
                      }}
                    >
                      <AddRoundedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TextField
                    size="small"
                    label={t('messaging_search_placeholder') || 'ManageSearchRounded conversations...'}
                    value={messagesSearchQuery}
                    onChange={(e) => setMessagesSearchQuery(e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <ManageSearchRoundedIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    }}
                    sx={{ width: { xs: '100%', sm: 360 } }}
                  />
                </Box>
              </Box>
              <Divider sx={{ mb: { xs: 1, sm: 1.5 } }} />
              <Box sx={{ maxHeight: { xs: 400, sm: 500 }, overflowY: 'auto' }}>
                <ConversationList
                  hideTitle
                  onNewConversation={() => setShowNewConversation(true)}
                  activeConversationId={undefined}
                  onUnreadCountChange={setMessagesUnreadCount}
                  searchQuery={messagesSearchQuery}
                  onSearchChange={setMessagesSearchQuery}
                />
              </Box>
            </CardContent>
          </Card>
        )}

        <StandardDialog
          open={showNewConversation}
          onClose={() => setShowNewConversation(false)}
          size="xs"
          title={t('messaging_start_conversation') || 'Start new conversation'}
          actions={
            <Button onClick={() => setShowNewConversation(false)}>{t('cancel') || 'Cancel'}</Button>
          }
        >
          <Box sx={{ mt: { xs: 1, sm: 2 } }}>
            <EntityAutocomplete
              entityType="user"
              onSelect={(user) => {
                if (user?.id) {
                  navigate(`/messages/conversations/${user.id}`);
                  setShowNewConversation(false);
                }
              }}
              inputName="inbox-messaging-user-picker"
              placeholder={t('messaging_select_user') || 'Select a user to message'}
              showAllOnFocus={true}
              excludeIds={currentUserId ? [currentUserId] : []}
              allowCreate={true}
              createEndpoint="/users/create-placeholder"
              createPayload={{ role: 'user', entityType: t('conversation') }}
            />
          </Box>
        </StandardDialog>
      </Box>
    </Container>
  );
};

export default InboxPage;
