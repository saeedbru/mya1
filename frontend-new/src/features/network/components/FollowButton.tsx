import React from 'react';
import { Button } from '@mui/material';
import {
  PersonAdd as FollowIcon,
  PersonRemove as UnfollowIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

interface FollowButtonProps {
  isFollowing: boolean;
  onFollow: () => void;
  onUnfollow: () => void;
  loading?: boolean;
}

const FollowButton: React.FC<FollowButtonProps> = ({
  isFollowing,
  onFollow,
  onUnfollow,
  loading = false,
}) => {
  const { t } = useTranslation();

  if (isFollowing) {
    return (
      <Button
        variant="outlined"
        size="small"
        startIcon={<UnfollowIcon />}
        onClick={onUnfollow}
        disabled={loading}
      >
        {t('unfollow') || 'Unfollow'}
      </Button>
    );
  }

  return (
    <Button
      variant="contained"
      size="small"
      startIcon={<FollowIcon />}
      onClick={onFollow}
      disabled={loading}
    >
      {t('follow') || 'Follow'}
    </Button>
  );
};

export default FollowButton;
