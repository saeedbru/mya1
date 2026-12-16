import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar, Box,
  IconButton,
  Badge,
  Alert, useTheme,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  CloseRounded as CloseRoundedIcon,
  RadioButtonUnchecked as DotIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { safeFormatDistanceToNow } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { Notification } from '../types/home.types';

interface NotificationPanelProps {
  notifications: Notification[];
  showPanel: boolean;
  onClose: () => void;
  onNotificationClick?: (notification: Notification) => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ notifications, showPanel, onClose, onNotificationClick }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const theme = useTheme();
  const [_expanded, _setExpanded] = React.useState<string | false>(false);

  const isFa = i18n.language === 'fa' || i18n.language.startsWith('fa');

  const safeNotifications = notifications || [];

  const getColor = (type: string) => {
    switch (type) {
      case 'info': return 'info';
      case 'success': return 'success';
      case 'warning': return 'warning';
      case 'error': return 'error';
      default: return 'default';
    }
  };

  const _getIconColor = (type: string) => {
    switch (type) {
      case 'info': return theme.palette.info.main;
      case 'success': return theme.palette.success.main;
      case 'warning': return theme.palette.warning.main;
      case 'error': return theme.palette.error.main;
      default: return theme.palette.grey[500];
    }
  };

  const unreadCount = safeNotifications.filter((n) => !n.isRead).length;

  if (!showPanel) {
    return null;
  }

  if (safeNotifications.length === 0) {
    return (
      <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {t('home_notifications')}
              </Typography>
              <Badge badgeContent={formatNumber(0)} color="error">
                <NotificationsIcon />
              </Badge>
            </Box>
            <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
              <CloseRoundedIcon />
            </IconButton>
          </Box>
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            {t('home_no_notifications')}
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {t('home_notifications')}
            </Typography>
            <Badge badgeContent={formatNumber(unreadCount)} color="error">
              <NotificationsIcon />
            </Badge>
          </Box>
          <IconButton size="small" onClick={onClose} sx={{ color: 'text.secondary' }}>
            <CloseRoundedIcon />
          </IconButton>
        </Box>
        <List sx={{ p: 0 }}>
          {safeNotifications.map((notification) => (
            <ListItem
              key={notification.id}
              sx={{
                mb: 1,
                p: 2,
                borderRadius: 2,
              borderInlineStart: notification.isRead ? 'none' : 4,
              borderColor: `${getColor(notification.type)}.main`,
              bgcolor: notification.isRead ? 'transparent' : `${getColor(notification.type)}.lighter`,
                cursor: notification.actionUrl ? 'pointer' : 'default',
                transition: 'all 0.2s ease',
                '&:hover': notification.actionUrl ? {
                  bgcolor: 'action.hover',
                  transform: isFa ? 'translateX(-4px)' : 'translateX(4px)',
                } : undefined,
              }}
              onClick={() => {
                if (!notification.isRead) {
                  onNotificationClick?.(notification);
                }
                if (notification.actionUrl) {
                  navigate(notification.actionUrl);
                  onClose();
                }
              }}
            >
              <ListItemAvatar>
                <Avatar
                  sx={{
                    bgcolor: `${getColor(notification.type)}.light`,
                    color: `${getColor(notification.type)}.dark`,
                    width: 36,
                    height: 36,
                  }}
                >
                  <DotIcon sx={{ fontSize: 20 }} />
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="body2" sx={{ fontWeight: !notification.isRead ? 600 : 400 }}>
                      {notification.title}
                    </Typography>
                    {!notification.isRead && (
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: 'primary.main',
                        }}
                      />
                    )}
                  </Box>
                }
                secondary={
                  <Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 0.25 }}>
                      {isFa ? (notification.messageFa || notification.message) : notification.message}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {safeFormatDistanceToNow(notification.createdAt, { addSuffix: true } as any)}
                    </Typography>
                  </Box>
                }
              />
            </ListItem>
          ))}
        </List>
      </CardContent>
    </Card>
  );
};

export default NotificationPanel;

