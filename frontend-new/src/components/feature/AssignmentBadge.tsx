import React from 'react';
import Chip from '@mui/material/Chip';
import { tokens } from '../../styles/tokens';

export interface AssignmentBadgeProps {
  role: string;
  status?: 'pending' | 'active' | 'removed';
  size?: 'sm' | 'md' | 'lg';
}

const statusColorMap: Record<string, string> = {
  active: tokens.colors.success[500],
  pending: tokens.colors.warning[500],
  removed: tokens.colors.error[500],
};

const AssignmentBadge: React.FC<AssignmentBadgeProps> = ({ role, status = 'active', size = 'md' }) => {
  const color = statusColorMap[status] || tokens.colors.grey[500];
  return (
    <Chip
      label={role}
      size={size === 'lg' ? 'medium' : 'small'}
      sx={{
        backgroundColor: color,
        color: '#fff',
        borderRadius: tokens.borderRadius.sm,
        fontWeight: tokens.typography.fontWeight.medium,
      }}
    />
  );
};

export default AssignmentBadge;
