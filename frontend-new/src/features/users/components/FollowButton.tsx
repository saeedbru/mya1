import React, { useState, useEffect } from 'react';
import { Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import userService from '../services/user.service';
import { useUserStore } from '../store/user.store';
import { useNetworkStore } from '../../network/store/network.store';

interface FollowButtonProps {
  targetUserId: string;
  onFollowChange?: () => void;
}

const FollowButton: React.FC<FollowButtonProps> = ({ targetUserId, onFollowChange }) => {
  const { t } = useTranslation();
  const { profile } = useUserStore();
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    checkFollowingStatus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetUserId, profile]);

  const checkFollowingStatus = async () => {
    if (!profile?.id) return;
    
    try {
      const result = await userService.isFollowing(targetUserId);
      setIsFollowing(result.following || false);
    } catch (error) {
      console.error('Failed to check following status:', error);
    }
  };

  const handleFollow = async () => {
    if (isLoading) return;
    
    setIsLoading(true);
    try {
      if (isFollowing) {
        await userService.unfollowUser(targetUserId);
        setIsFollowing(false);
      } else {
        await userService.followUser(targetUserId);
        setIsFollowing(true);
      }

      if (profile?.id) {
        await useNetworkStore.getState().fetchNetworkData(profile.id);
      }

      if (onFollowChange) {
        onFollowChange();
      }
    } catch (error) {
      console.error('Follow/unfollow failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant={isFollowing ? 'outlined' : 'contained'}
      size="small"
      onClick={handleFollow}
      disabled={isLoading}
      sx={{
        borderRadius: '20px',
        textTransform: 'none',
        fontSize: '11px',
        padding: '3px 12px',
        minWidth: '70px'
      }}
    >
      {isLoading ? t('follow_loading') : (isFollowing ? t('network_unfollow') : t('network_follow'))}
    </Button>
  );
};

export default FollowButton;

