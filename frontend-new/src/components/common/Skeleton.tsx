import React from 'react';
import Skeleton from '@mui/material/Skeleton';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Box from '@mui/material/Box';
import { tokens } from '../../styles/tokens';

export const CardSkeleton: React.FC = () => {
  return (
    <Card sx={{ borderRadius: tokens.borderRadius.lg, boxShadow: tokens.shadows.sm }}>
      <Skeleton variant="rectangular" height={200} />
      <CardContent>
        <Skeleton variant="text" width="60%" />
        <Skeleton variant="text" width="40%" />
      </CardContent>
    </Card>
  );
};

export const ListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[2] }}>
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} sx={{ borderRadius: tokens.borderRadius.lg, boxShadow: tokens.shadows.sm, p: tokens.spacing[2] }}>
          <Skeleton variant="text" width="70%" />
          <Skeleton variant="text" width="50%" />
        </Card>
      ))}
    </Box>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 10 }) => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing[1] }}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} variant="rectangular" height={48} sx={{ borderRadius: tokens.borderRadius.sm }} />
      ))}
    </Box>
  );
};
