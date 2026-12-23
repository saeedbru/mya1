import React from 'react';
import { Box, Card } from '@mui/material';
import type { CardProps } from '@mui/material';

interface TeamMemberMobileCardProps {
  identity: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  variant?: CardProps['variant'];
  cardSx?: Record<string, unknown>;
  bodySx?: Record<string, unknown>;
}

export const TeamMemberMobileCard: React.FC<TeamMemberMobileCardProps> = ({
  identity,
  actions,
  children,
  variant = 'outlined',
  cardSx,
  bodySx,
}) => {
  return (
    <Card variant={variant} sx={{ p: 2, ...cardSx }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          {identity}
        </Box>
        {actions ? <Box sx={{ display: 'inline-flex', gap: 0.5 }}>{actions}</Box> : null}
      </Box>
      <Box sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1, ...bodySx }}>
        {children}
      </Box>
    </Card>
  );
};
