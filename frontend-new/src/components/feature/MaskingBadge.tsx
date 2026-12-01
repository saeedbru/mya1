import React from 'react';
import Chip from '@mui/material/Chip';
import { tokens } from '../../styles/tokens';

export interface MaskingBadgeProps {
  masking: 'public' | 'private' | 'pending' | 'rejected';
}

const maskingColorMap: Record<string, string> = {
  public: tokens.colors.success[500],
  private: tokens.colors.error[500],
  pending: tokens.colors.warning[500],
  rejected: tokens.colors.error[500],
};

const MaskingBadge: React.FC<MaskingBadgeProps> = ({ masking }) => {
  const color = maskingColorMap[masking] || tokens.colors.grey[500];
  return (
    <Chip
      label={masking}
      size="small"
      sx={{
        backgroundColor: color,
        color: '#fff',
        borderRadius: tokens.borderRadius.sm,
        fontWeight: tokens.typography.fontWeight.medium,
      }}
    />
  );
};

export default MaskingBadge;
