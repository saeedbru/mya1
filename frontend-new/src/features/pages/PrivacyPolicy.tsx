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
import { Security as SecurityIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

const PrivacyPolicy: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Typography
          variant="h3"
          sx={{
            fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' },
            fontWeight: 700,
            mb: { xs: 1, sm: 2 },
          }}
        >
          {t('privacy_policy_title') || 'Privacy Policy'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
          {t('privacy_last_updated') || 'Last updated: October 2026'}
        </Typography>

        <Paper sx={{ p: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ maxWidth: 800, mx: 'auto' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 1.5 },
                mb: { xs: 1.5, sm: 2 },
              }}
            >
              <SecurityIcon sx={{ fontSize: { xs: 24, sm: 28 }, color: 'primary.main' }} />
              <Typography
                variant="h5"
                sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600 }}
              >
                {t('privacy_introduction') || 'Introduction'}
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('privacy_description') ||
                'This Privacy Policy describes how A1 Platform collects, uses, and protects your personal information when you use our services.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography
              variant="h5"
              sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}
            >
              {t('privacy_info_collect') || 'Information We Collect'}
            </Typography>
            <List sx={{ mb: { xs: 2, sm: 3 } }}>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('privacy_account_info') || 'Account information'}
                  secondary={t('privacy_account_info_desc') || 'Name, email address, and profile details'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('privacy_admin_access') || 'Administrative access'}
                  secondary={t('privacy_admin_access_desc') || 'Authorized admins can view and edit user profiles, including private profiles, for account management.'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('privacy_usage_data') || 'Usage data'}
                  secondary={t('privacy_usage_data_desc') || 'How you interact with our platform'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('privacy_device_info') || 'Device information'}
                  secondary={t('privacy_device_info_desc') || 'Browser type, IP address, and device identifiers'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
              <ListItem sx={{ px: 0, py: { xs: 1, sm: 1.5 } }}>
                <ListItemText
                  primary={t('privacy_content_info') || 'Content'}
                  secondary={t('privacy_content_info_desc') || 'Posts, projects, activities, and resources you create'}
                  primaryTypographyProps={{ variant: 'body2', sx: { fontWeight: 600 } }}
                  secondaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                />
              </ListItem>
            </List>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography
              variant="h5"
              sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}
            >
              {t('privacy_how_use') || 'How We Use Your Information'}
            </Typography>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('privacy_how_use_desc') ||
                'We use the information we collect to provide, maintain, and improve our services, communicate with you, and ensure the security of our platform.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography
              variant="h5"
              sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}
            >
              {t('privacy_data_sharing') || 'Data Sharing'}
            </Typography>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('privacy_data_sharing_desc') ||
                'We do not sell your personal information. We may share your data with trusted service providers who assist us in operating our platform, subject to strict confidentiality obligations.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography
              variant="h5"
              sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}
            >
              {t('privacy_your_rights') || 'Your Rights'}
            </Typography>
            <Typography variant="body1" sx={{ mb: { xs: 2, sm: 3 }, lineHeight: 1.7 }}>
              {t('privacy_your_rights_desc') ||
                'You have the right to access, correct, or delete your personal data. You may also object to certain processing activities or request data portability.'}
            </Typography>

            <Divider sx={{ my: { xs: 2, sm: 3 } }} />

            <Typography
              variant="h5"
              sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}
            >
              {t('privacy_contact_us') || 'Contact Us'}
            </Typography>
            <Typography variant="body1">
              {t('privacy_contact_us_desc') ||
                'If you have questions about this Privacy Policy, please contact our support team.'}
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default PrivacyPolicy;
