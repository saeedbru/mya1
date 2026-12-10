import {
  Card,
  CardContent,
  Avatar,
  Typography,
  Box,
  Button,
} from '@mui/material';
import {
  PersonRounded as PersonRoundedIcon,
  PersonAdd as FollowIcon,
  PersonRemove as UnfollowIcon,
  Message as MessageIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { NetworkUser } from '../types/network.types';
import { normalizeAvatarUrl } from '@/utils/api';
import { displayName as getUserDisplayName } from '../../../components/common/UserAvatar';

interface UserCardProps {
  user: NetworkUser;
  onFollow: () => void;
  onUnfollow: () => void;
  onMessage?: () => void;
  isFollowing: boolean;
}

const UserCard: React.FC<UserCardProps> = ({ user, onFollow, onUnfollow, onMessage, isFollowing }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Avatar
            src={normalizeAvatarUrl(user.avatar_url || user.avatar, user.id)}
            sx={{ width: 56, height: 56, cursor: 'pointer' }}
            onClick={() => navigate(`/users/${user.id}`)}
          >
            <PersonRoundedIcon />
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="subtitle1"
              fontWeight="bold"
              noWrap
              sx={{ cursor: 'pointer' }}
              onClick={() => navigate(`/users/${user.id}`)}
            >
              {getUserDisplayName(user)}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {isFollowing ? (
            <Button
              variant="outlined"
              size="small"
              startIcon={<UnfollowIcon />}
              onClick={onUnfollow}
            >
              {t('unfollow') || 'Unfollow'}
            </Button>
          ) : (
            <Button
              variant="contained"
              size="small"
              startIcon={<FollowIcon />}
              onClick={onFollow}
            >
              {t('follow') || 'Follow'}
            </Button>
          )}
          {onMessage && (
            <Button
              variant="text"
              size="small"
              startIcon={<MessageIcon />}
              onClick={onMessage}
            >
              {t('message') || 'Message'}
            </Button>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};

export default UserCard;

