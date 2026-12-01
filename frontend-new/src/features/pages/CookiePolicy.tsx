import React from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Divider,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import { Cookie as CookieIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

const CookiePolicy: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' }, fontWeight: 700, mb: { xs: 1, sm: 2 } }}>
          {t('cookie_policy_title') || 'Cookie Policy'}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('cookie_last_updated') || 'Last updated: October 2026'}
        </Typography>

        <Paper sx={{ p: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ maxWidth: 800, mx: 'auto' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1.5, sm: 2 } }}>
              <CookieIcon sx={{ fontSize: { xs: 24, sm: 28 }, color: 'primary.main' }} />
              <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}>
                {t('cookie_what_are_cookies') || 'What Are Cookies'}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('cookie_description') || 'Cookies are small text files that are stored on your device when you visit our platform. They help us provide you with a better experience by remembering your preferences and analyzing how you use our service.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}>
              {t('cookie_types') || 'Cookie Types'}
            </Typography>
            <List sx={{ mb: { xs: 2, sm: 3 } }}>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('cookie_type_essential') || 'Essential Cookies'}
                  secondary={t('cookie_type_essential_desc') || 'Required for the platform to function properly'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('cookie_type_functional') || 'Functional Cookies'}
                  secondary={t('cookie_type_functional_desc') || 'Remember your preferences and settings'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('cookie_type_analytics') || 'Analytics Cookies'}
                  secondary={t('cookie_type_analytics_desc') || 'Help us understand how users interact with our platform'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('cookie_type_marketing') || 'Marketing Cookies'}
                  secondary={t('cookie_type_marketing_desc') || 'Used to deliver relevant advertisements'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
            </List>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}>
              {t('cookie_managing_cookies') || 'Managing Cookies'}
            </Typography>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('cookie_manage_desc') || 'You can manage your cookie preferences through your browser settings. Most browsers allow you to block or delete cookies. Please note that disabling certain cookies may affect the functionality of our platform.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}>
              {t('cookie_third_party') || 'Third Party Cookies'}
            </Typography>
            <Typography variant="body1" sx={{ lineHeight: 1.7 }}>
              {t('cookie_third_party_desc') || 'We may use third-party services that set cookies on your device. These third parties may include analytics providers, advertising networks, and social media platforms. We do not control these third-party cookies and recommend reviewing their privacy policies for more information.'}
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default CookiePolicy;
