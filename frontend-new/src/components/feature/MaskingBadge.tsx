import React from 'react';
import { useTranslation } from 'react-i18next';
import Chip from '@mui/material/Chip';
import { tokens } from '../../styles/tokens';

export interface MaskingBadgeProps {
  masking: 'public' | 'private' | 'rejected';
}

const maskingColorMap: Record<string, string> = {
  public: tokens.colors.success[500],
  private: tokens.colors.error[500],
  rejected: tokens.colors.error[500],
};

const MaskingBadge: React.FC<MaskingBadgeProps> = ({ masking }) => {
  const { t } = useTranslation();
  const color = maskingColorMap[masking] || tokens.colors.grey[500];
  return (
    <Chip
      label={masking === 'public' ? (t('visibility_public') || 'عمومی') : masking === 'private' ? (t('visibility_private') || 'خصوصی') : (t('visibility_rejected') || 'رد شده')}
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
