import React from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
  useTheme
} from '@mui/material';
import { useTranslation } from 'react-i18next';

interface WelcomeBannerProps {
  userName?: string;
  userRole?: string;
  transparent?: boolean;
}

const WelcomeBanner: React.FC<WelcomeBannerProps> = ({ userName, userRole, transparent }) => {
  const { t } = useTranslation();
  const theme = useTheme();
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
          : `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 2,
        ...(transparent ? {
          backgroundColor: 'transparent',
          boxShadow: 'none',
        } : {}),
      }}
    >
      <Box>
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
