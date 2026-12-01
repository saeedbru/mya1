import React from 'react';
import { Box, Typography } from '@mui/material';
import { VisibilityRounded as VisibilityRoundedIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

export interface ViewCountProps {
  count?: number;
  size?: 'small' | 'medium';
}

const ViewCount: React.FC<ViewCountProps> = ({ count = 0, size = 'small' }) => {
  const { t } = useTranslation();

  const fontSize = size === 'small' ? 'caption' : 'body2';
  const iconSize = size === 'small' ? 'small' : 'medium';

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <VisibilityRoundedIcon fontSize={iconSize} color="disabled" />
      <Typography variant={fontSize} color="text.secondary" component="span">
        {count.toLocaleString()}
      </Typography>
    </Box>
  );
};

export default ViewCount;
