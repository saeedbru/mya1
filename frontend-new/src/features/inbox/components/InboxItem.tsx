import React from 'react';
import {
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  IconButton,
  Badge,
} from '@mui/material';
import {
  InboxRounded as InboxRoundedIcon,
  MailOutline as UnreadIcon,
  DeleteRounded as DeleteRoundedIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {  } from '@/utils/date';
import { useUserStore } from '@/features/users/store/user.store';

export interface InboxItem {
  id: string;
  to_email?: string;
  to_user_id?: string;
  type: string;
  item_id?: string;
  role?: string;
  message: string;
  message_fa?: string;
  status?: string;
  display_name?: string;
  assignment?: any;
  created_at?: string;
  updatedAt?: string;
  read_by?: string[];
  from_user_id?: string;
  from_email?: string;
}

interface InboxItemProps {
  item: InboxItem;
  onRead: () => void;
  onDelete: () => void;
}

const InboxItemComponent: React.FC<InboxItemProps> = ({ item, onRead, onDelete }) => {
  const { t, i18n } = useTranslation();
  const { settings: _settings } = useUserStore();
  const isFa = String(i18n.language || 'en').toLowerCase().startsWith('fa');
  const _navigate = useNavigate();

  const readBy: string[] = Array.isArray(item.read_by) ? item.read_by : [];
  const isRead = readBy.length > 0;
  const displayMessage = isFa ? (item.message_fa || item.message) : (item.message || item.message_fa);

  return (
    <ListItem
      disablePadding
      dir={isFa ? 'rtl' : 'ltr'}
      secondaryAction={
        <IconButton onClick={(e) => { e.stopPropagation(); onDelete(); }} size="small" color="error">
          <DeleteRoundedIcon fontSize="small" />
        </IconButton>
      }
      sx={{
        px: 2,
        py: 1.5,
        textAlign: isFa ? 'right' : 'left',
        direction: isFa ? 'rtl' : 'ltr',
        bgcolor: isRead ? 'transparent' : 'action.hover',
        borderLeft: isRead ? 0 : 4,
        borderColor: 'primary.main',
        transition: 'background-color 0.2s ease',
        cursor: 'pointer',
        '&:hover': {
          bgcolor: isRead ? 'action.selected' : 'action.selected',
        },
      }}
      onClick={onRead}
    >
      <ListItemAvatar>
        <Badge color="error" variant="dot" invisible={isRead}>
          <Avatar sx={{ bgcolor: isRead ? 'action.disabledBackground' : 'primary.main' }}>
            {isRead ? <InboxRoundedIcon /> : <UnreadIcon />}
          </Avatar>
        </Badge>
      </ListItemAvatar>
      <ListItemText
        primary={
          <Typography component="span" variant="body2" sx={{ fontWeight: isRead ? 'normal' : 500, lineHeight: 1.4 }}>
            {item.display_name || t('inbox_notification_label') || 'Notification'}
          </Typography>
        }
        secondary={
          <Typography component="span" variant="caption" color="text.secondary" sx={{ lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textAlign: isFa ? 'right' : 'left' }}>
            {displayMessage || t('messaging_no_messages') || 'No messages yet'}
          </Typography>
        }
      />
    </ListItem>
  );
};

export default InboxItemComponent;

