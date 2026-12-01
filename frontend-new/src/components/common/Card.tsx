import React from 'react';
import MuiCard from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActions from '@mui/material/CardActions';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { tokens } from '../../styles/tokens';
import ResponsiveCoverImage from './ResponsiveCoverImage';

export interface CardProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  cover?: string;
  loading?: boolean;
  children?: React.ReactNode;
  onClick?: () => void;
}

const BaseCard: React.FC<CardProps> = ({
  title,
  subtitle,
  actions,
  cover,
  loading = false,
  children,
  onClick,
}) => {
  return (
    <MuiCard
      sx={{
        borderRadius: tokens.borderRadius.lg,
        boxShadow: tokens.shadows.sm,
        cursor: onClick ? 'pointer' : 'default',
        transition: tokens.transitions.base,
        '&:hover': onClick ? { boxShadow: tokens.shadows.md } : undefined,
        overflow: 'hidden',
      }}
      onClick={onClick}
    >
      {cover && (
        <ResponsiveCoverImage
          src={cover}
          alt={title || 'Card cover'}
        />
      )}
      <CardContent>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {title && (
              <Typography variant="h6" sx={{ fontWeight: tokens.typography.fontWeight.semibold }}>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {subtitle}
              </Typography>
            )}
            {children}
          </>
        )}
      </CardContent>
      {actions && !loading && <CardActions>{actions}</CardActions>}
    </MuiCard>
  );
};

export default BaseCard;
