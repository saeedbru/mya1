import React from 'react';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import UserAvatar from '../../../components/common/UserAvatar';

export interface TeamMemberIdentityProps {
  user: Record<string, unknown>;
  name: string;
  email?: string;
  onClick?: () => void;
  to?: string;
  avatarSize?: number;
  nameVariant?: 'body2' | 'subtitle2';
  nameFontWeight?: number;
  nameLineHeight?: number;
  textAlign?: 'left' | 'right';
  direction?: 'ltr' | 'rtl';
}

const TeamMemberIdentity: React.FC<TeamMemberIdentityProps> = ({
  user,
  name,
  email,
  onClick,
  to,
  avatarSize = 32,
  nameVariant = 'body2',
  nameFontWeight = 500,
  nameLineHeight,
  textAlign,
  direction,
}) => {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.();
  };

  const nameNode = to ? (
    <Link to={to} style={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer' }} onClick={handleClick}>
      <Typography
        variant={nameVariant}
        fontWeight={nameFontWeight}
        sx={{
          textDecoration: 'underline',
          color: 'primary.main',
          ...(nameLineHeight ? { lineHeight: nameLineHeight } : {}),
          ...(direction ? { direction } : {}),
          ...(textAlign ? { textAlign } : {}),
        }}
      >
        {name}
      </Typography>
    </Link>
  ) : (
    <Typography
      variant={nameVariant}
      fontWeight={nameFontWeight}
      sx={{
        textDecoration: onClick ? 'underline' : 'none',
        cursor: onClick ? 'pointer' : 'default',
        color: onClick ? 'primary.main' : 'text.primary',
        ...(nameLineHeight ? { lineHeight: nameLineHeight } : {}),
        ...(direction ? { direction } : {}),
        ...(textAlign ? { textAlign } : {}),
      }}
      onClick={onClick ? handleClick : undefined}
    >
      {name}
    </Typography>
  );

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box
        onClick={to || onClick ? handleClick : undefined}
        sx={{ display: 'inline-flex', cursor: to || onClick ? 'pointer' : 'default' }}
      >
        {to ? (
          <Link to={to} style={{ display: 'inline-flex' }} onClick={handleClick}>
            <UserAvatar user={user as any} size={avatarSize} />
          </Link>
        ) : (
          <UserAvatar user={user as any} size={avatarSize} />
        )}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        {nameNode}
        {email && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {email}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

export default TeamMemberIdentity;
