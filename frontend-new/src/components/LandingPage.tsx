import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Avatar,
  Paper,
  Fab,
} from '@mui/material';
import {
  RocketLaunchRounded as RocketIcon,
  GroupsRounded as GroupsIcon,
  TaskAltRounded as TaskIcon,
  CloudUploadRounded as CloudIcon,
  InsightsRounded as AnalyticsIcon,
  CheckCircleRounded as CheckIcon,
  KeyboardArrowUpRounded as ArrowUpIcon,
  HandshakeRounded as HandshakeIcon,
  SchoolRounded as SchoolIcon,
  WorkRounded as WorkIcon,
  StarRounded as StarRoundedIcon,
  VisibilityRounded as VisibilityRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/context/AuthContext';
import PublicAppBar from './layout/PublicAppBar';
import Reveal from './common/Reveal';
import LandingDashboardPreview from './LandingDashboardPreview';
import { tokens } from '../styles/tokens';

const DARK_GRADIENT = `linear-gradient(135deg, ${tokens.colors.primary[800]} 0%, ${tokens.colors.primary[900]} 100%)`;

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { loginAsGuest } = useAuth();
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleScrollToTop = () => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const features = [
    {
      icon: <GroupsIcon />,
      title: t('landing_feature_user_management'),
      description: t('landing_feature_user_management_desc'),
    },
    {
      icon: <TaskIcon />,
      title: t('landing_feature_project_management'),
      description: t('landing_feature_project_management_desc'),
    },
    {
      icon: <TaskIcon />,
      title: t('landing_feature_activity_tracking'),
      description: t('landing_feature_activity_tracking_desc'),
    },
    {
      icon: <CloudIcon />,
      title: t('landing_feature_resource_sharing'),
      description: t('landing_feature_resource_sharing_desc'),
    },
    {
      icon: <CloudIcon />,
      title: t('landing_feature_social_features'),
      description: t('landing_feature_social_features_desc'),
    },
    {
      icon: <AnalyticsIcon />,
      title: t('landing_feature_dashboard_analytics'),
      description: t('landing_feature_dashboard_analytics_desc'),
    },
  ];

  const opportunities = [
    {
      icon: <WorkIcon />,
      title: t('landing_opportunity_career_growth') || 'روند پیشرفت شغلی',
      description: t('landing_opportunity_career_growth_desc') || 'کشف فرصت‌های شغلی و پیشرفت ک careers از طریق شبکه ما.',
    },
    {
      icon: <HandshakeIcon />,
      title: t('landing_opportunity_business_partnerships') || 'بازاریابی تجاری',
      description: t('landing_opportunity_business_partnerships_desc') || 'اتصال به شركتócyan شركت و رشد کسب‌وکار خود به شکل مشترک.',
    },
    {
      icon: <SchoolIcon />,
      title: t('landing_opportunity_learning_development') || 'آموزش و توسعه',
      description: t('landing_opportunity_learning_development_desc') || 'دسترسی به منابع و مربی برای بهبود مداوم مهارت‌ها.',
    },
  ];

  const stats = [
    { value: '6+', label: t('landing_stats_features') || 'ویژگی‌ها' },
    { value: '20+', label: t('landing_stats_api_endpoints') || 'نقطه پایگاه API' },
    { value: '100%', label: t('landing_stats_typescript') || 'تایپ اسکریپت' },
    { value: 'Modern', label: t('landing_stats_stack') || 'مدرن' },
  ];

  const steps = [
    {
      label: t('landing_step_1_title'),
      description: t('landing_step_1_desc'),
    },
    {
      label: t('landing_step_2_title'),
      description: t('landing_step_2_desc'),
    },
    {
      label: t('landing_step_3_title'),
      description: t('landing_step_3_desc'),
    },
  ];

  return (
    <Box sx={{ position: 'relative', overflowX: 'hidden' }}>
      <PublicAppBar />

      {/* Hero Section */}
      <Box
        sx={{
          background: DARK_GRADIENT,
          color: 'white',
          py: { xs: 10, md: 14 },
          textAlign: 'center',
          pt: { xs: 20, md: 25 },
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            width: { xs: 200, md: 400 },
            height: { xs: 200, md: 400 },
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)',
            top: { xs: -50, md: -100 },
            right: { xs: -80, md: -100 },
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            width: { xs: 150, md: 300 },
            height: { xs: 150, md: 300 },
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.05)',
            bottom: { xs: -30, md: -50 },
            left: { xs: -60, md: -50 },
          }}
        />

        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1 }}>
          <Reveal>
            <Typography
              variant="h1"
              gutterBottom
            >
              {t('landing_welcome_title')}
            </Typography>
          </Reveal>
          <Reveal delay={100}>
            <Typography
              variant="h5"
              gutterBottom
              sx={{
                opacity: 0.9,
              }}
            >
              {t('landing_subtitle')}
            </Typography>
          </Reveal>
          <Reveal delay={200}>
            <Typography
              variant="body1"
              sx={{
                opacity: 0.8,
                mb: 4,
                maxWidth: 600,
                mx: 'auto',
              }}
            >
              {t('landing_description')}
            </Typography>
          </Reveal>
          <Box sx={{ display: 'flex', gap: { xs: 1.5, md: 2 }, justifyContent: 'center', flexWrap: 'wrap', px: { xs: 2, md: 0 } }}>
            <Button
              variant="contained"
              size="large"
              startIcon={<RocketIcon />}
              onClick={() => navigate('/register')}
              sx={{
                bgcolor: 'white',
                color: 'primary.dark',
                '&:hover': { bgcolor: 'grey.100' },
                px: { xs: 3, md: 4 },
                py: { xs: 1, md: 1.5 },
                fontSize: { xs: '1rem', md: '1.1rem' },
              }}
            >
              {t('landing_get_started')}
            </Button>
            <Button
              variant="outlined"
              size="large"
              onClick={() => navigate('/login')}
              sx={{
                color: 'white',
                borderColor: 'white',
                '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' },
                px: { xs: 3, md: 4 },
                py: { xs: 1, md: 1.5 },
                fontSize: { xs: '1rem', md: '1.1rem' },
              }}
            >
              {t('login')}
            </Button>
            <Button
              variant="text"
              size="large"
              startIcon={<VisibilityRoundedIcon />}
              onClick={() => loginAsGuest()}
              sx={{
                color: 'white',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
                px: { xs: 3, md: 4 },
                py: { xs: 1, md: 1.5 },
                fontSize: { xs: '1rem', md: '1.1rem' },
              }}
            >
              {t('auth_continue_as_guest')}
            </Button>
          </Box>
          <Reveal delay={200} sx={{ mt: { xs: 6, md: 8 } }}>
            <LandingDashboardPreview />
          </Reveal>
        </Container>
      </Box>

      {/* Stats Section */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Grid container spacing={4} justifyContent="center">
          {stats.map((stat, index) => (
            <Grid item xs={6} md={3} key={index}>
              <Reveal delay={index * 100}>
                <Box sx={{ textAlign: 'center' }}>
                  <Paper
                    elevation={3}
                    sx={{
                      p: 3,
                      borderRadius: 2,
                      background: DARK_GRADIENT,
                      color: 'white',
                      transition: 'transform 0.3s ease',
                      '&:hover': { transform: 'scale(1.05)' },
                    }}
                  >
                    <Typography variant="h3" gutterBottom sx={{ fontWeight: 'bold' }}>
                      {stat.value}
                    </Typography>
                    <Typography variant="body1" sx={{ opacity: 0.9 }}>
                      {stat.label}
                    </Typography>
                  </Paper>
                </Box>
              </Reveal>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Features Section */}
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'background.default' }}>
        <Container maxWidth="lg">
          <Typography
            variant="h3"
            gutterBottom
            sx={{
              textAlign: 'center',
              mb: 4,

            }}
          >
            {t('landing_powerful_features')}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 5, md: 7 } }}>
            {features.map((feature, index) => (
              <Reveal key={index} delay={index * 60}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', md: index % 2 === 0 ? 'row' : 'row-reverse' },
                    alignItems: 'center',
                    gap: { xs: 3, md: 6 },
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Avatar
                      sx={{
                        bgcolor: 'primary.dark',
                        color: 'common.white',
                        mb: 2,
                        width: 56,
                        height: 56,
                      }}
                    >
                      {feature.icon}
                    </Avatar>
                    <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                      {feature.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480 }}>
                      {feature.description}
                    </Typography>
                  </Box>
                  <Box sx={{ flex: 1, width: '100%', maxWidth: { md: 480 } }}>
                    <Paper
                      aria-hidden="true"
                      elevation={0}
                      sx={{
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2,
                        bgcolor: 'background.paper',
                        p: 2.5,
                      }}
                    >
                      <Box sx={{ display: 'flex', gap: 0.75, mb: 2.5 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'error.light' }} />
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'warning.light' }} />
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.light' }} />
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                        <Avatar
                          sx={{
                            bgcolor: 'primary.light',
                            color: 'primary.dark',
                            width: 72,
                            height: 72,
                            borderRadius: 2,
                            flexShrink: 0,
                          }}
                        >
                          {feature.icon}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          {['85%', '62%', '74%'].map((width) => (
                            <Box
                              key={width}
                              sx={{ height: 10, borderRadius: 999, bgcolor: 'divider', width, mb: 1.5, '&:last-child': { mb: 0 } }}
                            />
                          ))}
                        </Box>
                      </Box>
                    </Paper>
                  </Box>
                </Box>
              </Reveal>
            ))}
          </Box>
        </Container>
      </Box>

      {/* Opportunities Section */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Typography
          variant="h3"
          gutterBottom
          sx={{
            textAlign: 'center',
            mb: 4,

          }}
        >
          {t('landing_opportunities_title')}
        </Typography>
        <Typography variant="body1" sx={{ textAlign: 'center', mb: 4, maxWidth: 600, mx: 'auto', color: 'text.secondary' }}>
          {t('landing_opportunities_desc')}
        </Typography>
        <Grid container spacing={4}>
          {opportunities.map((item, index) => (
            <Grid item xs={12} md={4} key={index}>
              <Reveal delay={index * 100}>
                <Paper
                  elevation={2}
                  sx={{
                    p: 3,
                    textAlign: 'center',
                    height: '100%',
                    borderRadius: 2,
                    transition: 'all 0.3s ease',
                    '&:hover': { transform: 'translateY(-4px)', boxShadow: 4 },
                  }}
                >
                  <Avatar sx={{ bgcolor: 'secondary.main', mb: 2, width: 56, height: 56, mx: 'auto' }}>
                    {item.icon}
                  </Avatar>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                    {item.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.description}
                  </Typography>
                </Paper>
              </Reveal>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* How It Works */}
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'background.default' }}>
        <Container maxWidth="md">
          <Typography
            variant="h3"
            gutterBottom
            sx={{
              textAlign: 'center',
              mb: 4,

            }}
          >
            {t('landing_how_it_works_title')}
          </Typography>
          <Grid container spacing={3}>
            {steps.map((step, index) => (
              <Grid item xs={12} md={4} key={index}>
                <Reveal delay={index * 100}>
                  <Paper
                    elevation={0}
                    sx={{
                      height: '100%',
                      p: 3,
                      textAlign: 'center',
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.paper',
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: 'primary.dark',
                        color: 'common.white',
                        width: 48,
                        height: 48,
                        mx: 'auto',
                        mb: 2,
                        fontWeight: 700,
                      }}
                    >
                      {new Intl.NumberFormat(i18n.language === 'fa' ? 'fa-IR' : 'en-US').format(index + 1)}
                    </Avatar>
                    <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                      {step.label}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {step.description}
                    </Typography>
                  </Paper>
                </Reveal>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* CTA Section */}
      <Box
        sx={{
          py: { xs: 6, md: 8 },
          textAlign: 'center',
          background: DARK_GRADIENT,
          color: 'white',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            width: '200px',
            height: '200px',
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.1)',
            top: -50,
            right: -50,
          }}
        />
        <Container maxWidth="md" sx={{ position: 'relative', zIndex: 1 }}>
          <Typography
            variant="h3"
            gutterBottom
          >
            {t('landing_ready_title')}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              opacity: 0.9,
              mb: 4,
              fontSize: { xs: '1rem', md: '1.1rem' },
            }}
          >
            {t('landing_ready_description')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="large"
              startIcon={<CheckIcon />}
              onClick={() => navigate('/register')}
              sx={{
                bgcolor: 'white',
                color: 'primary.dark',
                '&:hover': { bgcolor: 'grey.100' },
                px: 4,
                py: 1.5,
                fontSize: '1.1rem',
              }}
            >
              {t('landing_create_account')}
            </Button>
            <Button
              variant="outlined"
              size="large"
              onClick={() => navigate('/login')}
              sx={{
                color: 'white',
                borderColor: 'white',
                '&:hover': { borderColor: 'white', bgcolor: 'rgba(255,255,255,0.1)' },
                px: 4,
                py: 1.5,
                fontSize: '1.1rem',
              }}
            >
              {t('login')}
            </Button>
            <Button
              variant="text"
              size="large"
              startIcon={<VisibilityRoundedIcon />}
              onClick={() => loginAsGuest()}
              sx={{
                color: 'white',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' },
                px: 4,
                py: 1.5,
                fontSize: '1.1rem',
              }}
            >
              {t('auth_continue_as_guest')}
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Join Community Section */}
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'background.default' }}>
        <Container maxWidth="md" sx={{ textAlign: 'center' }}>
          <Avatar sx={{ bgcolor: 'secondary.main', width: 64, height: 64, mx: 'auto', mb: 2 }}>
            <StarRoundedIcon sx={{ fontSize: 32 }} />
          </Avatar>
          <Typography variant="h3" gutterBottom>
            {t('landing_join_community_title')}
          </Typography>
          <Typography variant="body1" sx={{ mb: 3, color: 'text.secondary', maxWidth: 500, mx: 'auto' }}>
            {t('landing_join_community_desc')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              size="large"
              onClick={() => navigate('/register')}
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              {t('landing_get_started')}
            </Button>
            <Button
              variant="outlined"
              size="large"
              onClick={() => navigate('/login')}
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              {t('login')}
            </Button>
            <Button
              variant="text"
              size="large"
              startIcon={<VisibilityRoundedIcon />}
              onClick={() => loginAsGuest()}
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              {t('auth_continue_as_guest')}
            </Button>
          </Box>
        </Container>
      </Box>

      {/* Footer */}
      <Box sx={{ py: { xs: 4, md: 6 }, bgcolor: 'grey.900', color: 'white' }}>
        <Container maxWidth="lg">
          <Grid container spacing={4} justifyContent="space-between">
            <Grid item xs={12} md={4}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                A1 Platform
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.7 }}>
                {t('landing_description')}
              </Typography>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                {t('landing_quick_links')}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button color="inherit" onClick={() => navigate('/login')} sx={{ justifyContent: 'flex-start' }}>
                  {t('login')}
                </Button>
                <Button color="inherit" onClick={() => navigate('/register')} sx={{ justifyContent: 'flex-start' }}>
                  {t('landing_get_started')}
                </Button>
              </Box>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                {t('landing_contact')}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.7 }}>
                support@a1platform.com
              </Typography>
            </Grid>
          </Grid>
          <Box sx={{ mt: 4, pt: 2, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <Typography variant="body2" align="center" sx={{ opacity: 0.7 }}>
              {t('landing_copyright', { year: new Date().getFullYear() })}
            </Typography>
          </Box>
        </Container>
      </Box>

      {/* Scroll to Top Button */}
      {showScrollTop && (
        <Fab
          size="small"
          aria-label="scroll back to top"
          onClick={handleScrollToTop}
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            bgcolor: 'primary.dark',
            color: 'white',
            '&:hover': { bgcolor: 'primary.dark' },
            zIndex: 1000,
          }}
        >
          <ArrowUpIcon />
        </Fab>
      )}
    </Box>
  );
};

export default LandingPage;

