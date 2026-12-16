import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  CircularProgress,
  Alert,
  IconButton,
  Badge,
  Menu,
  MenuItem,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from '@mui/material';
import {
  InboxRounded as InboxRoundedIcon,
  MailOutline as UnreadIcon,
  MoreVert as MoreVertIcon,
  CheckCircle as MarkReadIcon,
  RadioButtonUnchecked as MarkUnreadIcon,
  Info as InfoIcon,
  AddRounded as AddRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { safeFormatDistanceToNow } from '@/utils/date';
import inboxService from '../../inbox/services/inbox.service';
import { formatNumber } from '@/utils/number';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../styles/tokens';

interface InboxMessage {
  id: string;
  toEmail: string;
  toUserId: string;
  type: string;
  itemId: string;
  role: string;
  message: string;
  message_fa?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'read';
  displayName?: string;
  assignment?: any;
  createdAt: string;
  updatedAt: string;
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  'Project Owner': 'inbox_role_description_owner',
  'Manager': 'inbox_role_description_manager',
  'Member': 'inbox_role_description_member',
  'Viewer': 'inbox_role_description_viewer',
  'Editor': 'inbox_role_description_editor',
  'Admin': 'inbox_role_description_admin',
};

const InboxPage: React.FC = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedMessage, setSelectedMessage] = useState<InboxMessage | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState('');
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');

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
      loadMessages();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId]);

  const loadMessages = async () => {
    if (!currentUserId) return;
    setIsLoading(true);
    try {
      const data = await inboxService.getInbox(currentUserId);
      const items = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      const normalized = items.map((item: any) => ({
        ...item,
        itemId: item.item_id,
        toUserId: item.to_user_id,
        toEmail: item.to_email,
        fromUserId: item.from_user_id,
        fromEmail: item.from_email,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
      }));
      setMessages(normalized);
    } catch (err: any) {
      setError(err.message || 'Failed to load inbox');
    } finally {
      setIsLoading(false);
    }
  };

  const isRead = (msg: InboxMessage) => {
    const readBy = Array.isArray((msg as any).read_by) ? (msg as any).read_by : [];
    return readBy.includes(currentUserId);
  };

  const unreadCount = messages.filter((m) => !isRead(m)).length;

  const renderMessageWithLink = (msg: InboxMessage) => {
    const text = isFa ? (msg.message_fa || msg.message) : (msg.message || msg.message_fa);
    if (!text) return text;
    const quotedMatch = text.match(/«([^»]+)»/);
    if (!quotedMatch || !msg.itemId) {
      return text;
    }
    const entityName = quotedMatch[0];
    const before = text.substring(0, quotedMatch.index ?? 0);
    const after = text.substring((quotedMatch.index ?? 0) + quotedMatch[0].length);
    return (
      <>
        {before}
        <Typography
          component="span"
          sx={{ textDecoration: 'underline', cursor: 'pointer' }}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/${msg.type}/${msg.itemId}`);
          }}
        >
          {entityName}
        </Typography>
        {after}
      </>
    );
  };

  const handleToggleRead = async (messageId: string, markRead: boolean) => {
    if (!currentUserId) return;
    try {
      const updateData: any = {};
      if (markRead) {
        updateData.read_by = [currentUserId];
      } else {
        updateData.read_by = [];
      }
      await inboxService.updateInboxItem(currentUserId, messageId, updateData);
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          return { ...m, read_by: markRead ? [currentUserId] : [] };
        })
      );
      setAnchorEl(null);
      setSelectedMessage(null);
    } catch (err: any) {
      console.error('Inbox toggle read failed:', err);
    }
  };

  const handleDoubleClick = async (messageId: string, currentlyRead: boolean) => {
    await handleToggleRead(messageId, !currentlyRead);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, msg: InboxMessage) => {
    setAnchorEl(event.currentTarget);
    setSelectedMessage(msg);
  };

  if (isLoading) {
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

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
                {t('inbox_title')}
              </Typography>
              <IconButton size="small" aria-label={t('inbox_new_message') || 'New message'}>
                <AddRoundedIcon fontSize="small" />
              </IconButton>
            </Box>
            <Badge badgeContent={formatNumber(unreadCount)} color="error">
              <InboxRoundedIcon />
            </Badge>
          </Box>
          {unreadCount > 0 && (
            <Typography variant="body2" color="text.secondary">
              {t('inbox_unread_count', { count: unreadCount })}
            </Typography>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Card>
          <CardContent sx={{ p: { xs: 0, sm: 1 } }}>
            {messages.length > 0 ? (
              <List disablePadding>
                {messages.map((msg) => {
                  const read = isRead(msg);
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
                          transition: tokens.transitions.base,
                          cursor: 'pointer',
                          '&:hover': {
                            bgcolor: read ? 'action.selected' : 'action.selected',
                          },
                        }}
                        onDoubleClick={() => handleDoubleClick(msg.id, read)}
                      >
                        <ListItemAvatar>
                          <Badge color="error" variant="dot" invisible={read}>
                            <Avatar sx={{ bgcolor: read ? 'action.disabledBackground' : 'primary.main' }}>
                              {read ? <InboxRoundedIcon /> : <UnreadIcon />}
                            </Avatar>
                          </Badge>
                        </ListItemAvatar>
                        <ListItemText
                          primary={
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Typography component="span" variant="body1" sx={{ fontWeight: read ? 400 : 600 }}>
                                {renderMessageWithLink(msg)}
                              </Typography>
                            </Box>
                          }
                          secondary={
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                              <Typography component="span" variant="caption" color="text.secondary">
                                {safeFormatDistanceToNow(msg.createdAt, { addSuffix: true } as any)}
                              </Typography>
                            </Box>
                          }
                        />
                        <Box sx={{ marginInlineStart: { xs: 1, sm: 2 }, flexShrink: 0, alignSelf: 'center' }}>
                          <IconButton
                            size="small"
                            aria-label={t('inbox_message_options') || 'Message options'}
                            onClick={(e) => handleMenuOpen(e, msg)}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </ListItem>
                      <Divider component="li" sx={{ borderColor: 'divider' }} />
                    </React.Fragment>
                  );
                })}
              </List>
            ) : (
              <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">
                  {t('inbox_no_messages')}
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => {
            setAnchorEl(null);
            setSelectedMessage(null);
          }}
        >
          {selectedMessage && (
            <>
              <MenuItem onClick={() => setInfoOpen(true)}>
                <InfoIcon sx={{ marginInlineEnd: 1 }} fontSize="small" color="action" />
                {t('inbox_role_description')}
              </MenuItem>
              <Divider />
              <MenuItem onClick={() => handleToggleRead(selectedMessage.id, !isRead(selectedMessage))}>
                {isRead(selectedMessage) ? (
                  <>
                    <MarkUnreadIcon sx={{ marginInlineEnd: 1 }} fontSize="small" color="warning" />
                    {t('inbox_mark_as_unread')}
                  </>
                ) : (
                  <>
                    <MarkReadIcon sx={{ marginInlineEnd: 1 }} fontSize="small" color="success" />
                    {t('inbox_mark_as_read')}
                  </>
                )}
              </MenuItem>
            </>
          )}
        </Menu>

        <Dialog open={infoOpen} onClose={() => setInfoOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>{t('inbox_role_description')}</DialogTitle>
          <DialogContent>
            <DialogContentText>
              {ROLE_DESCRIPTIONS[selectedMessage?.role || '']
                ? t(ROLE_DESCRIPTIONS[selectedMessage?.role || ''])
                : t('inbox_no_description') || 'No description available for this role.'}
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <Button onClick={() => setInfoOpen(false)}>{t('close') || 'CloseRounded'}</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default InboxPage;
