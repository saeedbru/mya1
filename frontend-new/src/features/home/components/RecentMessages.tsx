import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Avatar,
  Badge, Button,
} from '@mui/material';
import {
  Chat as ChatIcon,
  ArrowForward as ArrowIcon,
  Circle as CircleIcon,
} from '@mui/icons-material';
import { MessagePreview } from '../types/home.types';
import { toDisplayDate } from '@/utils/date';
import { useUserStore } from '@/features/users/store/user.store';
import { normalizeAvatarUrl } from '@/utils/api';
import EmptyState from '@/components/common/EmptyState';

interface RecentMessagesProps {
  messages: MessagePreview[];
  onNavigate: (route: string) => void;
  isGuest?: boolean;
}

const RecentMessages: React.FC<RecentMessagesProps> = ({ messages, onNavigate, isGuest }) => {
  const { t } = useTranslation();
  const { settings } = useUserStore();

  const getInitials = (name?: string) => {
    if (!name) return '?';
    const trimmed = name.trim();
    if (!trimmed || trimmed.length < 2) return '?';
    return trimmed
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const sanitizeParticipantName = (name?: string): string => {
    if (!name) return '';
    const trimmed = name.trim();
    if (!trimmed || trimmed.length < 2) return '';
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return '';
    if (/^[0-9]+$/.test(trimmed)) return '';
    if (/^(hi|hello|hey|id|user|unknown|test|temp|placeholder|none|null|undefined)$/i.test(trimmed)) return '';
    return trimmed;
  };

  const formatTime = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t('just_now');
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}d`;
    return toDisplayDate(dateString, settings?.dateFormat);
  };

  if (!messages || messages.length === 0) {
    if (isGuest) {
      return (
        <Card>
          <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">
                {t('home_recent_messages')}
              </Typography>
            </Box>
            <EmptyState
              icon={<ChatIcon sx={{ fontSize: 48 }} />}
              title={t('home_no_messages')}
              description={t('home_guest_messages_description')}
            />
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">
              {t('home_recent_messages')}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <ChatIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {t('home_no_messages')}
            </Typography>
            <Button
              variant="text"
              size="small"
              onClick={() => onNavigate('/inbox')}
              sx={{ mt: 1 }}
            >
              {t('home_go_to_inbox')}
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">
            {t('home_recent_messages')}
          </Typography>
          <Button
            variant="text"
            size="small"
            onClick={() => onNavigate('/inbox')}
            endIcon={<ArrowIcon />}
          >
            {t('home_view_all')}
          </Button>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {messages.slice(0, 5).map((message) => (
            <Box
              key={message.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.5,
                borderRadius: 2,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                bgcolor: (message.unreadCount ?? 0) > 0 ? 'action.hover' : 'transparent',
                '&:hover': {
                  bgcolor: 'action.selected',
                },
              }}
              onClick={() => onNavigate(`/messages/conversations/${message.conversationId}`)}
            >
              <Badge
                overlap="circular"
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                badgeContent={
                  <CircleIcon
                    sx={{
                      fontSize: 12,
                      color: (message.unreadCount ?? 0) > 0 ? 'success.main' : 'transparent',
                    }}
                  />
                }
              >
                <Box
                  onClick={(e) => {
                    e.stopPropagation();
                    if (message.participants?.[0]) onNavigate(`/users/${message.participants[0]}`);
                  }}
                  sx={{ display: 'inline-flex', cursor: 'pointer' }}
                >
                  <Avatar src={normalizeAvatarUrl(message.avatarUrl)} sx={{ width: 40, height: 40, bgcolor: 'primary.main' }}>
                    {!message.avatarUrl && getInitials(sanitizeParticipantName(message.participantNames?.[0]))}
                  </Avatar>
                </Box>
              </Badge>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: (message.unreadCount ?? 0) > 0 ? 600 : 400,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      textDecoration: 'underline',
                      cursor: 'pointer',
                      color: 'primary.main',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (message.participants?.[0]) onNavigate(`/users/${message.participants[0]}`);
                    }}
                  >
                    {sanitizeParticipantName(message.participantNames?.[0]) || t('home_unknown_user')}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, mr: 1 }}>
                    {formatTime(message.lastMessageAt)}
                  </Typography>
                </Box>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontSize: '0.8rem',
                  }}
                >
                  {message.lastMessage || t('home_no_message_preview')}
                </Typography>
              </Box>
              {(message.unreadCount ?? 0) > 0 && (
                <Box
                  sx={{
                    bgcolor: 'primary.main',
                    color: 'white',
                    borderRadius: '50%',
                    width: 20,
                    height: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  {message.unreadCount}
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
};

export default RecentMessages;

