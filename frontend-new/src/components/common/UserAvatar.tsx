import React, { useState, useEffect } from 'react';
import { Avatar } from '@mui/material';
import { getAPIBaseURL } from '../../utils/api';

export function displayName(u: any): string {
  if (!u) return 'User';

  const nm = (u?.name || '').trim();
  if (nm && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nm)) {
    return nm;
  }

  const un = (u?.username || '').trim();
  if (un && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(un)) {
    return un;
  }

  const em = (u?.email || '').trim();
  if (em && em.includes('@')) {
    const local = em.split('@')[0] || '';
    const human = local
      .replace(/[._-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
      .map((p: string) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
    if (human) {
      return human;
    }
  }

  if (!nm && !un) {
    return 'User';
  }

  if (u?.id) {
    return `User ${u.id.slice(0, 8)}`;
  }

  return 'User';
}

interface UserAvatarProps {
  user?: any;
  size?: number;
  sx?: any;
  isGuest?: boolean;
  [key: string]: any;
}

const UserAvatar: React.FC<UserAvatarProps> = ({ user, size = 36, sx, isGuest, ...rest }) => {
  const [broken, setBroken] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [useMainAvatar, setUseMainAvatar] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const basis = (() => {
    const nm = (user?.name || '').trim();
    if (nm && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nm)) return nm;
    const un = (user?.username || '').trim();
    if (un && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(un)) return un;
    return '';
  })();
  const initials = (() => {
    if (isGuest) return 'G';
    const n = (basis || '').trim();
    if (!n) return '?';
    const parts: string[] = n.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  })();

  const pickSrc = () => {
    const raw = useMainAvatar
      ? (user?.avatar || user?.avatarThumb)
      : (user?.avatarThumb || user?.avatar)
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
          if (!useMainAvatar && user?.avatar && user?.avatarThumb && user?.avatar !== user?.avatarThumb) {
            setUseMainAvatar(true);
            setBroken(false);
          } else {
            setBroken(true);
          }
        }
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [src, broken, imageLoaded, useMainAvatar, user?.avatar, user?.avatarThumb, user?.username, user?.id]);

  return (
    <Avatar
      src={broken ? undefined : src}
      alt={basis}
      onLoad={() => {
        setImageLoaded(true);
        setBroken(false);
      }}
      onError={(_e) => {
        if (!useMainAvatar && user?.avatar && user?.avatarThumb && user?.avatar !== user?.avatarThumb && retryCount === 0) {
          setUseMainAvatar(true);
          setBroken(false);
          setImageLoaded(false);
          setRetryCount(1);
        } else {
          setBroken(true);
          setImageLoaded(false);
        }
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
        ...(sx || {})
      }}
      {...rest}
    >
      {!src || broken ? initials : null}
    </Avatar>
  );
};

export default UserAvatar;

