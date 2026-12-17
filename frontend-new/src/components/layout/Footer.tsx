import React from 'react';
import {
  Box,
  Container,
  Typography,
  Link,
  IconButton,
  Stack,
  Divider,
  Grid,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  LinkedIn as LinkedInIcon,
  Twitter as TwitterIcon,
  GitHub as GitHubIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import PhoneDisplay from '../common/PhoneDisplay';
import { formatDisplayYear } from '../../utils/date';

const Footer: React.FC<{ sx?: React.CSSProperties }> = ({ sx }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const currentYear = formatDisplayYear();
  const isDark = theme.palette.mode === 'dark';

  const footerBackground = isDark
    ? 'linear-gradient(135deg, #1a2332 0%, #0f1419 100%)'
    : 'linear-gradient(135deg, #f5f7fa 0%, #e4e9f0 100%)';
  const borderTopColor = isDark ? '#2a3847' : theme.palette.divider;
  const textPrimary = isDark ? '#cbd8e6' : theme.palette.text.primary;
  const headingColor = isDark ? '#ffffff' : theme.palette.text.primary;
  const bodyColor = isDark ? '#9fb3c8' : theme.palette.text.secondary;
  const iconColor = isDark ? '#1976d2' : theme.palette.primary.main;
  const iconBorderColor = isDark
    ? 'rgba(25, 118, 210, 0.3)'
    : `${theme.palette.primary.main}40`;
  const iconHoverBg = isDark ? '#1976d2' : theme.palette.primary.main;
  const dividerColor = isDark ? '#2a3847' : theme.palette.divider;
  const mutedColor = isDark ? '#9fb3c8' : theme.palette.text.secondary;
  const bulletColor = isDark ? '#4a5a68' : theme.palette.text.disabled;

  return (
    <Box
      component="footer"
      sx={{
        background: footerBackground,
        borderTop: `2px solid ${borderTopColor}`,
        color: textPrimary,
        ...sx,
      }}
    >
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
        <Grid container spacing={{ xs: 2, md: 3 }}>
          {/* About Section */}
          <Grid item xs={12} md={4}>
            <Typography variant="h6" sx={{ color: headingColor, fontWeight: 600, mb: 1 }}>
              {t('footerPlatformTitle')}
            </Typography>
            <Typography variant="body2" sx={{ color: bodyColor, lineHeight: 1.6, mb: 1.5 }}>
              {t('footerPlatformDescription')}
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <IconButton
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                sx={{
                  color: iconColor,
                  border: `1px solid ${iconBorderColor}`,
                  borderRadius: '50%',
                  width: 36,
                  height: 36,
                  '&:hover': {
                    bgcolor: iconHoverBg,
                    color: '#ffffff',
                  },
                }}
                aria-label={t('footer_linkedin')}
              >
                <LinkedInIcon fontSize="small" />
              </IconButton>
              <IconButton
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                sx={{
                  color: iconColor,
                  border: `1px solid ${iconBorderColor}`,
                  borderRadius: '50%',
                  width: 36,
                  height: 36,
                  '&:hover': {
                    bgcolor: iconHoverBg,
                    color: '#ffffff',
                  },
                }}
                aria-label={t('footer_twitter')}
              >
                <TwitterIcon fontSize="small" />
              </IconButton>
              <IconButton
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                sx={{
                  color: iconColor,
                  border: `1px solid ${iconBorderColor}`,
                  borderRadius: '50%',
                  width: 36,
                  height: 36,
                  '&:hover': {
                    bgcolor: iconHoverBg,
                    color: '#ffffff',
                  },
                }}
                aria-label={t('footer_github')}
              >
                <GitHubIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Grid>

          {/* Quick Links */}
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="subtitle1" sx={{ color: headingColor, fontWeight: 600, mb: 1 }}>
              {t('footerQuickLinks')}
            </Typography>
            <Stack spacing={1}>
              <Link href="/projects" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerProjects')}</Typography>
              </Link>
              <Link href="/activities" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerActivities')}</Typography>
              </Link>
              <Link href="/resources" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerResources')}</Typography>
              </Link>
            </Stack>
          </Grid>

          {/* Resources */}
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="subtitle1" sx={{ color: headingColor, fontWeight: 600, mb: 1 }}>
              {t('footerResources')}
            </Typography>
            <Stack spacing={1}>
              <Link href="/settings" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerSettings')}</Typography>
              </Link>
              <Link href="/inbox" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerInbox')}</Typography>
              </Link>
              <Link href="/help" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerHelpCenter')}</Typography>
              </Link>
              <Link href="/documentation" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerDocumentation')}</Typography>
              </Link>
              <Link href="/api" color="inherit" underline="hover" sx={{ width: 'fit-content' }}>
                <Typography variant="body2">{t('footerApiReference')}</Typography>
              </Link>
            </Stack>
          </Grid>

          {/* Contact */}
          <Grid item xs={12} sm={6} md={2}>
            <Typography variant="subtitle1" sx={{ color: headingColor, fontWeight: 600, mb: 1 }}>
              {t('footerContactUs')}
            </Typography>
            <Stack spacing={1}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmailIcon sx={{ color: iconColor, fontSize: 18 }} />
                <Link href="mailto:brumandfar@gmail.com" color="inherit" underline="hover">
                  <Typography variant="body2">brumandfar@gmail.com</Typography>
                </Link>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PhoneIcon sx={{ color: iconColor, fontSize: 18 }} />
                <Link href="tel:+989133419424" color="inherit" underline="hover">
                  <PhoneDisplay phone="+989133419424" variant="body2" />
                </Link>
              </Box>
               <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmailIcon sx={{ color: iconColor, fontSize: 18 }} />
                <Link href="/messages?admin=1" color="inherit" underline="hover">
                  <Typography variant="body2">{t('footerMessageAdmin')}</Typography>
                </Link>
              </Box>
            </Stack>
          </Grid>
        </Grid>

        <Divider sx={{ borderColor: dividerColor, my: 2 }} />

        {/* Bottom Bar */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Typography variant="body2" sx={{ color: mutedColor }}>
            © {currentYear} {t('footerPlatformTitle')}. {t('footerAllRightsReserved')}
          </Typography>
          <Stack direction="row" spacing={2} alignItems="center" useFlexGap flexWrap="wrap">
            <Link href="/privacy" color="inherit" underline="hover">
              <Typography variant="body2" sx={{ color: mutedColor, '&:hover': { color: iconColor } }}>
                {t('footerPrivacyPolicy')}
              </Typography>
            </Link>
            <Typography variant="body2" sx={{ color: bulletColor }}>•</Typography>
            <Link href="/terms" color="inherit" underline="hover">
              <Typography variant="body2" sx={{ color: mutedColor, '&:hover': { color: iconColor } }}>
                {t('footerTermsOfResource')}
              </Typography>
            </Link>
            <Typography variant="body2" sx={{ color: bulletColor }}>•</Typography>
            <Link href="/cookies" color="inherit" underline="hover">
              <Typography variant="body2" sx={{ color: mutedColor, '&:hover': { color: iconColor } }}>
                {t('footerCookiePolicy')}
              </Typography>
            </Link>
          </Stack>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;
