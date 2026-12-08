import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  Avatar,
  Chip,
  useTheme,
  Fade,
  Slide,
  Zoom,
  Paper,
  Fab,
  Step,
  StepLabel,
  Stepper,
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

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const { t } = useTranslation();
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-20px); }
      }
    `;
    document.head.appendChild(style);
    return () => {
      if (document.head.contains(style)) {
        document.head.removeChild(style);
      }
    };
  }, []);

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
          background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
          color: 'white',
          py: { xs: 15, md: 20 },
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
            animation: 'float 6s ease-in-out infinite',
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
            animation: 'float 8s ease-in-out infinite reverse',
          }}
        />

        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1 }}>
          <Fade in={true} timeout={1000}>
            <Typography
              variant="h2"
              gutterBottom
              sx={{
                fontWeight: 'bold',
                fontSize: { xs: '2rem', md: '3.5rem' },
              }}
            >
              {t('landing_welcome_title')}
            </Typography>
          </Fade>
          <Slide in={true} direction="up" timeout={1200}>
            <Typography
              variant="h5"
              gutterBottom
              sx={{
                opacity: 0.9,
                fontSize: { xs: '1.2rem', md: '1.5rem' },
              }}
            >
              {t('landing_subtitle')}
            </Typography>
          </Slide>
          <Zoom in={true} timeout={1400}>
            <Typography
              variant="body1"
              sx={{
                opacity: 0.8,
                mb: 4,
                maxWidth: 600,
                mx: 'auto',
                fontSize: { xs: '1rem', md: '1.1rem' },
              }}
            >
              {t('landing_description')}
            </Typography>
          </Zoom>
          <Box sx={{ display: 'flex', gap: { xs: 1.5, md: 2 }, justifyContent: 'center', flexWrap: 'wrap', px: { xs: 2, md: 0 } }}>
            <Button
              variant="contained"
              size="large"
              startIcon={<RocketIcon />}
              onClick={() => navigate('/register')}
              sx={{
                bgcolor: 'white',
                color: 'primary.main',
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
        </Container>
      </Box>

      {/* Stats Section */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Grid container spacing={4} justifyContent="center">
          {stats.map((stat, index) => (
            <Grid item xs={6} md={3} key={index}>
              <Fade in={true} timeout={1000 + index * 200}>
                <Box sx={{ textAlign: 'center' }}>
                  <Paper
                    elevation={3}
                    sx={{
                      p: 3,
                      borderRadius: 2,
                      background: `linear-gradient(135deg, ${theme.palette.primary.light} 0%, ${theme.palette.primary.main} 100%)`,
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
              </Fade>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* Features Section */}
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'grey.50' }}>
        <Container maxWidth="lg">
          <Typography
            variant="h4"
            gutterBottom
            sx={{
              textAlign: 'center',
              mb: 4,
              fontWeight: 'bold',
              fontSize: { xs: '1.8rem', md: '2.5rem' },
            }}
          >
            {t('landing_powerful_features')}
          </Typography>
          <Grid container spacing={4}>
            {features.map((feature, index) => (
              <Grid item xs={12} md={4} key={index}>
                <Zoom in={true} timeout={1000 + index * 200}>
                  <Card
                    sx={{
                      height: '100%',
                      transition: 'all 0.3s ease',
                      '&:hover': {
                        transform: 'translateY(-8px)',
                        boxShadow: 6,
                      },
                      borderRadius: 2,
                    }}
                  >
                    <CardContent sx={{ textAlign: 'center' }}>
                      <Avatar
                        sx={{
                          bgcolor: 'primary.main',
                          mb: 2,
                          width: 60,
                          height: 60,
                          mx: 'auto',
                        }}
                      >
                        {feature.icon}
                      </Avatar>
                      <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
                        {feature.title}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {feature.description}
                      </Typography>
                    </CardContent>
                  </Card>
                </Zoom>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* Opportunities Section */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Typography
          variant="h4"
          gutterBottom
          sx={{
            textAlign: 'center',
            mb: 4,
            fontWeight: 'bold',
            fontSize: { xs: '1.8rem', md: '2.5rem' },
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
              <Fade in={true} timeout={1000 + index * 200}>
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
              </Fade>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* How It Works */}
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'grey.50' }}>
        <Container maxWidth="md">
          <Typography
            variant="h4"
            gutterBottom
            sx={{
              textAlign: 'center',
              mb: 4,
              fontWeight: 'bold',
              fontSize: { xs: '1.8rem', md: '2.5rem' },
            }}
          >
            {t('landing_how_it_works_title')}
          </Typography>
          <Stepper activeStep={-1} orientation="vertical">
            {steps.map((step, index) => (
              <Step key={index}>
                <StepLabel
                  StepIconProps={{
                    sx: {
                      '& .MuiStepIcon-root': { color: theme.palette.primary.main },
                    },
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                    {step.label}
                  </Typography>
                </StepLabel>
                <Slide in={true} direction="right" timeout={800 + index * 200}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      {step.description}
                    </Typography>
                  </Box>
                </Slide>
              </Step>
            ))}
          </Stepper>
        </Container>
      </Box>

      {/* Technology Stack */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Typography
          variant="h4"
          gutterBottom
          sx={{
            textAlign: 'center',
            mb: 4,
            fontWeight: 'bold',
            fontSize: { xs: '1.8rem', md: '2.5rem' },
          }}
        >
          {t('landing_built_with')}
        </Typography>
        <Grid container spacing={2} justifyContent="center">
          {['React 18', 'TypeScript', 'Material UI', 'Zustand', 'React Query', 'Axios'].map((tech, index) => (
            <Grid item key={index}>
              <Zoom in={true} timeout={1000 + index * 100}>
                <Chip
                  label={tech}
                  variant="outlined"
                  color="primary"
                  size="medium"
                  sx={{
                    px: 2,
                    py: 1,
                    fontSize: '1rem',
                    fontWeight: 'bold',
                    '&:hover': {
                      bgcolor: 'primary.main',
                      color: 'white',
                    },
                  }}
                />
              </Zoom>
            </Grid>
          ))}
        </Grid>
      </Container>

      {/* CTA Section */}
      <Box
        sx={{
          py: { xs: 6, md: 8 },
          textAlign: 'center',
          bgcolor: 'primary.main',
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
            variant="h4"
            gutterBottom
            sx={{
              fontWeight: 'bold',
              fontSize: { xs: '1.8rem', md: '2.5rem' },
            }}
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
                color: 'primary.main',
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
      <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: 'grey.50' }}>
        <Container maxWidth="md" sx={{ textAlign: 'center' }}>
          <Avatar sx={{ bgcolor: 'secondary.main', width: 64, height: 64, mx: 'auto', mb: 2 }}>
            <StarRoundedIcon sx={{ fontSize: 32 }} />
          </Avatar>
          <Typography variant="h4" gutterBottom sx={{ fontWeight: 'bold', fontSize: { xs: '1.8rem', md: '2.5rem' } }}>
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
      <Zoom in={showScrollTop}>
        <Fab
          size="small"
          aria-label="scroll back to top"
          onClick={handleScrollToTop}
          sx={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            bgcolor: 'primary.main',
            color: 'white',
            '&:hover': { bgcolor: 'primary.dark' },
            zIndex: 1000,
          }}
        >
          <ArrowUpIcon />
        </Fab>
      </Zoom>
    </Box>
  );
};

export default LandingPage;

