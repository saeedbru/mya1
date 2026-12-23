import React, { useState, useEffect } from 'react';
import { Avatar, type SxProps, type Theme } from '@mui/material';
import { getAPIBaseURL } from '../../utils/api';
import { getUserDisplayName, type UserDisplayFields } from '../../utils/userDisplayName';
// eslint-disable-next-line react-refresh/only-export-components -- shared helper exported alongside component
export const displayName = getUserDisplayName;

interface UserAvatarProps {
  user?: (UserDisplayFields & { avatar?: string; avatarThumb?: string }) | null;
  size?: number;
  sx?: SxProps<Theme>;
  isGuest?: boolean;
  [key: string]: unknown;
}

const UserAvatar: React.FC<UserAvatarProps> = ({ user, size = 36, sx, isGuest, ...rest }) => {
  const [broken, setBroken] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [useMainAvatar, setUseMainAvatar] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const basis = getUserDisplayName(user);
  const initials = (() => {
    if (isGuest) return 'G';
    const n = (basis || '').trim();
    if (!n) return '?';
    const parts: string[] = n.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  })();

  const pickSrc = () => {
    const avatar = user?.avatar || (user as any)?.avatar_url || (user as any)?.avatarUrl;
    const avatarThumb = user?.avatarThumb || (user as any)?.avatar_thumb || (user as any)?.avatarThumbUrl;
    const raw = useMainAvatar
      ? (avatar || avatarThumb)
      : (avatarThumb || avatar)
      || undefined;

    if (!raw || typeof raw !== 'string' || raw.trim() === '') {
      return undefined;
    }

    const cleanPath = raw.trim();

    if (cleanPath.startsWith('/uploads/')) {
      const apiBase = getAPIBaseURL();
      let fullPath = `${apiBase}${cleanPath}`.replace(/([^:])\/\//g, '$1/');

      if (retryCount > 0 && user?.id) {
        const endpoint = useMainAvatar ? 'avatar' : 'avatar-thumb';
        fullPath = `${apiBase}/users/${user.id}/${endpoint}`;
      }

      return fullPath;
    }

    if ((cleanPath.startsWith('/media/users/') || cleanPath.startsWith('media/users/')) && user?.id) {
      const apiBase = getAPIBaseURL();
      const endpoint = useMainAvatar ? 'avatar' : 'avatar-thumb';
      return `${apiBase}/users/${user.id}/${endpoint}`;
    }

    if (/^https?:\/\//i.test(cleanPath)) {
      return cleanPath;
    }

    if (cleanPath.startsWith('./') || cleanPath.startsWith('../') || !cleanPath.startsWith('/')) {
      const apiBase = getAPIBaseURL();
      const fullPath = `${apiBase}/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
      return fullPath;
    }

    if (!cleanPath.includes('/')) {
      const apiBase = getAPIBaseURL();
      if (user?.id) {
        return `${apiBase}/uploads/users/${user.id}/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
      }
      return `${apiBase}/uploads/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
    }

    return cleanPath;
  };
  const src = broken ? undefined : pickSrc();

  const gradientColors = [
    'linear-gradient(45deg, #2196F3, #21CBF3)',
    'linear-gradient(45deg, #4CAF50, #8BC34A)',
    'linear-gradient(45deg, #FF9800, #FFC107)',
    'linear-gradient(45deg, #9C27B0, #E91E63)',
    'linear-gradient(45deg, #F44336, #E91E63)',
    'linear-gradient(45deg, #3F51B5, #2196F3)',
  ];

  const userHash = (user?.id || user?.username || user?.name || '').length;
  const gradientIndex = userHash % gradientColors.length;

  useEffect(() => {
    setBroken(false);
    setImageLoaded(false);
    setUseMainAvatar(false);
    setRetryCount(0);
  }, [user?.id, user?.username]);

  useEffect(() => {
    if (src && !broken) {
      const timer = setTimeout(() => {
        if (!imageLoaded) {
          if (!useMainAvatar && retryCount === 0 && user?.id) {
            const hasBothDistinct = !!(user?.avatar && user?.avatarThumb && user.avatar !== user.avatarThumb);
            const hasNoAvatarFields = !user?.avatar && !user?.avatarThumb;
            if (hasBothDistinct || hasNoAvatarFields) {
              setUseMainAvatar(true);
              setBroken(false);
              setRetryCount(1);
              return;
            }
          }
          setBroken(true);
        }
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [src, broken, imageLoaded, useMainAvatar, retryCount, user?.avatar, user?.avatarThumb, user?.username, user?.id]);

  return (
    <Avatar
      src={broken ? undefined : src}
      alt={basis}
      onLoad={() => {
        setImageLoaded(true);
        setBroken(false);
      }}
      onError={(_e) => {
        if (!useMainAvatar && retryCount === 0 && user?.id) {
          const hasBothDistinct = !!(user?.avatar && user?.avatarThumb && user.avatar !== user.avatarThumb);
          const hasNoAvatarFields = !user?.avatar && !user?.avatarThumb;
          if (hasBothDistinct || hasNoAvatarFields) {
            setUseMainAvatar(true);
            setBroken(false);
            setImageLoaded(false);
            setRetryCount(1);
            return;
          }
        }
        setBroken(true);
        setImageLoaded(false);
      }}
      sx={{
        width: size,
        height: size,
        background: broken || !src ? gradientColors[gradientIndex] : 'transparent',
        color: '#fff',
        fontWeight: 600,
        fontSize: size > 40 ? '1.2rem' : '0.9rem',
        border: '2px solid rgba(255, 255, 255, 0.1)',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
        ...((sx && typeof sx === 'object' && !Array.isArray(sx) ? sx : {}) as Record<string, unknown>)
      }}
      {...rest}
    >
      {!src || broken ? initials : null}
    </Avatar>
  );
};

export default UserAvatar;

