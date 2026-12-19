import React from 'react';
import {
  Box,
  Button,
  Container,
  Typography,
  Paper,
  Divider,
} from '@mui/material';
import { Gavel as GavelIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import Footer from '@/components/layout/Footer';

const TermsOfResource: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated } = useAuth();
  const isPersian = String(i18n.resolvedLanguage || i18n.language).toLowerCase().startsWith('fa');
  const termsFontFamily = isPersian
    ? '"Vazirmatn", "Tahoma", "Arial", sans-serif'
    : '"Inter", "Roboto", "Helvetica", "Arial", sans-serif';

  return (
    <Container
      maxWidth="lg"
      lang={isPersian ? 'fa' : 'en'}
      dir={isPersian ? 'rtl' : 'ltr'}
      sx={{
        px: { xs: 1, sm: 2, md: 3 },
        fontFamily: termsFontFamily,
        '& *': { fontFamily: `${termsFontFamily} !important` },
      }}
    >
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: isAuthenticated ? { xs: 2, sm: 3 } : { xs: 10, sm: 11 } }}>
        <Typography
          variant="h3"
          sx={{
            fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' },
            fontWeight: 700,
            mb: { xs: 1, sm: 2 },
          }}
        >
          {t('terms_title') || 'Terms of Service'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
          {t('terms_last_updated') || 'Last updated: October 2026'}
        </Typography>

        <Paper sx={{ p: { xs: 2, sm: 3, md: 4 } }} aria-label={t('terms_of_service')}>
          <Box sx={{ maxWidth: 800, mx: 'auto' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <GavelIcon sx={{ fontSize: { xs: 24, sm: 28 }, color: 'primary.main' }} />
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_acceptance') || 'Acceptance of Terms'}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_acceptance_desc') ||
                'By accessing or using A1 Platform, you agree to be bound by these Terms of Service.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_use_of_services')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_use_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_accounts')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_accounts_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_user_content')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_user_content_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_privacy_responsibility')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_privacy_responsibility_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_prohibited_content')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_prohibited_content_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_enforcement')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_enforcement_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_intellectual_property')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_ip_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_limitation_of_liability')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('terms_liability_desc')}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('terms_changes')}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ lineHeight: 1.7 }}>
              {t('terms_changes_desc')}
            </Typography>
          </Box>
        </Paper>
      </Box>
      {!isAuthenticated && (
        <Button
          component={RouterLink}
          to="/register"
          variant="contained"
          sx={{
            position: 'fixed',
            zIndex: (theme) => theme.zIndex.appBar + 1,
            bottom: { xs: 12, sm: 16 },
            left: '50%',
            transform: 'translateX(-50%)',
            minWidth: { xs: 'calc(100% - 32px)', sm: 280 },
            maxWidth: 'calc(100% - 32px)',
          }}
        >
          {t('terms_back_to_register')}
        </Button>
      )}
      {isAuthenticated && <Footer sx={{ marginTop: 4 }} />}
    </Container>
  );
};

export default TermsOfResource;
