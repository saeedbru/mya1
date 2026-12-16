import React from 'react';
import { Box, Container, Typography, Link, useTheme } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDisplayYear } from '../../../utils/date';

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle }) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
      }}
    >
      <Box
        sx={{
          py: 3,
          px: 4,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
          {t('footerPlatformTitle')}
        </Typography>
        <Link component={RouterLink} to="/" sx={{ color: 'white', textDecoration: 'none' }}>
          {t('auth_layout_back_to_home')}
        </Link>
      </Box>

      <Container maxWidth="lg" sx={{ flex: 1, display: 'flex', alignItems: 'center', py: 4 }}>
        <Box
          sx={{
            width: '100%',
            maxWidth: 1200,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
            gap: 4,
            alignItems: 'center',
          }}
        >
          <Box sx={{ color: 'white', display: { xs: 'none', md: 'block' } }}>
            <Typography variant="h2" gutterBottom sx={{ fontWeight: 'bold' }}>
              {t('auth_layout_welcome_to_a1')}
            </Typography>
            <Typography variant="h6" gutterBottom>
              {subtitle || t('footerPlatformDescription')}
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.9 }}>
              {t('loginSubtitle')}
            </Typography>
          </Box>

          <Box
            sx={{
              backgroundColor: 'white',
              borderRadius: 2,
              p: 4,
              boxShadow: 3,
            }}
          >
            <Typography variant="h4" gutterBottom sx={{ textAlign: 'center', color: theme.palette.primary.main }}>
              {title}
            </Typography>
            {children}
          </Box>
        </Box>
      </Container>

      <Box
        sx={{
          py: 2,
          textAlign: 'center',
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(10px)',
          color: 'white',
        }}
      >
        <Typography variant="body2">
          {t('auth_layout_copyright', { year: formatDisplayYear() })}
        </Typography>
      </Box>
    </Box>
  );
};

export default AuthLayout;
