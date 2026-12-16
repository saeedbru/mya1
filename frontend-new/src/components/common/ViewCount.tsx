import React from 'react';
import { Box, Typography } from '@mui/material';
import { VisibilityRounded as VisibilityRoundedIcon } from '@mui/icons-material';
import { formatNumber } from '@/utils/number';

export interface ViewCountProps {
  count?: number;
  size?: 'small' | 'medium';
}

const ViewCount: React.FC<ViewCountProps> = ({ count = 0, size = 'small' }) => {
  const fontSize = size === 'small' ? 'caption' : 'body2';
  const iconSize = size === 'small' ? 'small' : 'medium';

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <VisibilityRoundedIcon fontSize={iconSize} color="disabled" />
      <Typography variant={fontSize} color="text.secondary" component="span">
        {formatNumber(count)}
      </Typography>
    </Box>
  );
};

export default ViewCount;
