import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { tokens } from '../../styles/tokens';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: tokens.spacing[8],
        px: tokens.spacing[4],
        textAlign: 'center',
      }}
    >
      {icon && (
        <Box sx={{ mb: tokens.spacing[3], color: 'text.disabled' }}>
          {icon}
        </Box>
      )}
      <Typography variant="h6" sx={{ fontWeight: tokens.typography.fontWeight.semibold, mb: 1 }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: tokens.spacing[3], maxWidth: 400 }}>
          {description}
        </Typography>
      )}
      {action}
    </Box>
  );
};

export default EmptyState;
