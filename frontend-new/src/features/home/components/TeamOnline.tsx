import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Avatar,
  Chip, Button,
} from '@mui/material';
import {
  GroupsRounded as GroupsRoundedIcon,
  ArrowForward as ArrowIcon,
} from '@mui/icons-material';
import { UserPresence } from '../types/home.types';
import { useAuth } from '@/features/auth/context/AuthContext';
import { normalizeAvatarUrl } from '@/utils/api';
import { getUserDisplayName } from '@/utils/userDisplayName';
import { formatNumber } from '@/utils/number';

interface TeamOnlineProps {
  users: UserPresence[];
  onNavigate: (route: string) => void;
}

const TeamOnline: React.FC<TeamOnlineProps> = ({ users, onNavigate }) => {
  const { t } = useTranslation();
  const { isGuest } = useAuth();

  const getInitials = (name?: string) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const _getStatusColor = (status?: string) => {
    switch (status) {
      case 'online': return 'success';
      case 'away': return 'warning';
      case 'busy': return 'error';
      default: return 'default';
    }
  };

  const onlineUsers = (users || []).filter((u) => u.status === 'online' || u.status === 'away' || u.status === 'busy');

  if (!users || users.length === 0) {
    return (
      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">
              {t('home_team_online')}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <GroupsRoundedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {t('home_no_team_online')}
            </Typography>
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
            {t('home_team_online')}
          </Typography>
          <Chip
            label={`${formatNumber(onlineUsers.length)} ${t('home_online')}`}
            size="small"
            color="success"
            variant="outlined"
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {users.slice(0, 6).map((user) => (
            <Box
              key={user.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1,
                borderRadius: 2,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: 'action.hover',
                },
              }}
              onClick={() => !isGuest && onNavigate(`/users/${user.id}`)}
            >
              <Box sx={{ position: 'relative' }}>
                <Avatar src={normalizeAvatarUrl(user.avatar, user.id)} sx={{ width: 36, height: 36, bgcolor: 'primary.main' }}>
                  {!user.avatar && getInitials(getUserDisplayName(user, ''))}
                </Avatar>
                {(user as any).privacy?.showOnlineStatus !== false && (
                  <Box
                    sx={{
                      position: 'absolute',
                      bottom: -2,
                      right: -2,
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      bgcolor: user.status === 'online' ? 'success.main' : user.status === 'away' ? 'warning.main' : user.status === 'busy' ? 'error.main' : 'grey.400',
                      border: '2px solid',
                      borderColor: 'background.paper',
                    }}
                  />
                )}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 500,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    color: 'primary.main',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    !isGuest && onNavigate(`/users/${user.id}`);
                  }}
                >
                  {getUserDisplayName(user, t('home_unknown_user'))}
                </Typography>
                {(user as any).privacy?.showOnlineStatus !== false && (
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                    {user.status === 'online' ? t('home_status_online') : user.status === 'away' ? t('home_status_away') : user.status === 'busy' ? t('home_status_busy') : t('home_status_offline')}
                  </Typography>
                )}
              </Box>
            </Box>
          ))}
        </Box>
        {users.length > 6 && (
          <Button
            variant="text"
            size="small"
            fullWidth
            sx={{ mt: 1 }}
            onClick={() => !isGuest && onNavigate('/network')}
            endIcon={<ArrowIcon />}
            disabled={isGuest}
          >
            {t('home_view_all_team')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default TeamOnline;

