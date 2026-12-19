import React from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../../styles/tokens';

const DARK_GRADIENT = `linear-gradient(135deg, ${tokens.colors.primary[800]} 0%, ${tokens.colors.primary[900]} 100%)`;

interface WelcomeBannerProps {
  userName?: string;
  userRole?: string;
  transparent?: boolean;
}

const WelcomeBanner: React.FC<WelcomeBannerProps> = ({ userName, userRole, transparent }) => {
  const { t } = useTranslation();
  const displayName = userName || t('home_welcome');
  const hour = new Date().getHours();
  let greeting = t('home_good_morning');
  if (hour >= 12 && hour < 17) greeting = t('home_good_afternoon');
  else if (hour >= 17 && hour < 21) greeting = t('home_good_evening');
  else if (hour >= 21 || hour < 5) greeting = t('home_good_night');

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 3, md: 4 },
        mb: 3,
        borderRadius: 3,
        background: transparent
          ? 'transparent'
          : DARK_GRADIENT,
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        flexWrap: 'wrap',
        gap: 2,
        direction: 'ltr',
        ...(transparent ? {
          backgroundColor: 'transparent',
          boxShadow: 'none',
        } : {}),
      }}
    >
      <Box sx={{ width: { xs: '100%', sm: 'fit-content' }, textAlign: 'center' }}>
        <Typography sx={{ fontSize: { xs: '1.5rem', sm: '2.125rem', md: '2.125rem' }, fontWeight: 700, mb: 0.5 }}>
          {greeting}
        </Typography>
        <Typography sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem', md: '1.5rem' }, fontWeight: 400, opacity: 0.95 }}>
          {displayName}
        </Typography>
        {userRole && (
          <Chip
            label={userRole}
            size="small"
            color="secondary"
            variant="outlined"
            sx={{ mt: 0.5, height: 24, fontSize: '0.75rem', fontWeight: 600 }}
          />
        )}
        <Typography variant="body2" sx={{ mt: 1, opacity: 0.85 }}>
          {t('home_welcome_subtitle')}
        </Typography>
      </Box>
    </Paper>
  );
};

export default WelcomeBanner;
