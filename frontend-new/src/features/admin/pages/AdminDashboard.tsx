import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  CircularProgress,
  Alert,
  Chip,
  Avatar,
} from '@mui/material';
import {
  GroupsRounded as GroupsRoundedIcon,
  Work as WorkIcon,
  DynamicFeedRounded as DynamicFeedRoundedIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  TrendingUpRounded as TrendingIcon,
  SettingsRounded as SettingsRoundedIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import adminService, { DashboardStats, AdminAd, AdminSlide } from '../services/admin.service';

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 0,
    totalProjects: 0,
    totalPosts: 0,
    activeAds: 0,
    totalActivities: 0,
    totalResources: 0,
  });
  const [adsCount, setAdsCount] = useState(0);
  const [slideshowsCount, setSlideshowsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminService.getDashboardStats();
      setStats(data);
      const adsData: AdminAd[] = await adminService.getAds();
      setAdsCount(Array.isArray(adsData) ? adsData.length : 0);
      const slideshowData: AdminSlide[] = await adminService.getSlideshow();
      setSlideshowsCount(Array.isArray(slideshowData) ? slideshowData.length : 0);
    } catch (err: any) {
      setError(err.message || 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 6, sm: 8 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: 2 }}>
          <CircularProgress />
          <Typography variant="body2" color="text.secondary">
            {t('loading') || 'Loading...'}
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 2, sm: 3 }, flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
              {t('admin_dashboard') || 'Admin Dashboard'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('admin_dashboard_subtitle') || 'Overview of your platform'}
            </Typography>
          </Box>
          <Button
            variant="outlined"
            startIcon={<SettingsRoundedIcon fontSize="small" />}
            onClick={() => navigate('/admin/users')}
            size="small"
            aria-label={t('settings') || 'SettingsRounded'}
          >
            {t('manage_users') || 'Manage Users'}
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <Grid container spacing={3} sx={{ mb: { xs: 2, sm: 3, md: 4 } }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'primary.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <GroupsRoundedIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.totalUsers}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('total_users') || 'Total Users'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'success.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <WorkIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.totalProjects}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('total_projects') || 'Total Projects'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'info.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <DynamicFeedRoundedIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.totalPosts}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('total_posts') || 'Total Posts'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'warning.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <VisibilityRoundedIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.activeAds}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('active_ads') || 'Active Ads'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Grid container spacing={3} sx={{ mb: { xs: 2, sm: 3, md: 4 } }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'secondary.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <TrendingIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.totalActivities}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('total_activities') || 'Total Activities'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ textAlign: 'center', p: { xs: 2, sm: 3 } }}>
                <Avatar sx={{ bgcolor: 'error.main', mx: 'auto', mb: { xs: 1, sm: 1.5 } }}>
                  <WorkIcon />
                </Avatar>
                <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                  {stats.totalResources}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('total_resources') || 'Total Resources'}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                    {t('manage_ads') || 'Manage Ads'}
                  </Typography>
                  <Chip label={adsCount} size="small" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
                  {t('manage_ads_desc') || 'Upload, edit, and manage advertisement banners'}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/admin/ads')}
                  fullWidth
                  sx={{ textTransform: 'none' }}
                >
                  {t('manage_ads') || 'Manage Ads'}
                </Button>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                    {t('manage_slideshow') || 'Manage Slideshow'}
                  </Typography>
                  <Chip label={slideshowsCount} size="small" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
                  {t('manage_slideshow_desc') || 'Configure homepage slideshow images and links'}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/admin/slideshow')}
                  fullWidth
                  sx={{ textTransform: 'none' }}
                >
                  {t('manage_slideshow') || 'Manage Slideshow'}
                </Button>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                    {t('manage_users') || 'Manage Users'}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
                  {t('manage_users_desc') || 'View and manage user accounts and roles'}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/admin/users')}
                  fullWidth
                  sx={{ textTransform: 'none' }}
                >
                  {t('manage_users') || 'Manage Users'}
                </Button>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                    {t('admin_login_logs') || 'Login Logs'}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
                  {t('admin_login_logs_desc') || 'Monitor user login sessions and activity'}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/admin/login-logs')}
                  fullWidth
                  sx={{ textTransform: 'none' }}
                >
                  {t('admin_login_logs') || 'Login Logs'}
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => navigate('/admin/audit-logs')}
                  fullWidth
                  sx={{ textTransform: 'none', mt: 1 }}
                >
                  {t('admin_audit_logs_title') || 'Audit Logs'}
                </Button>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card sx={{ height: '100%' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: { xs: 1.5, sm: 2 } }}>
                  <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                    {t('admin_guest_sessions') || 'Guest Sessions'}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: { xs: 1.5, sm: 2 } }}>
                  {t('admin_guest_sessions_desc') || 'Monitor anonymous/guest user visits and sessions'}
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => navigate('/admin/guest-sessions')}
                  fullWidth
                  sx={{ textTransform: 'none' }}
                >
                  {t('admin_guest_sessions') || 'Guest Sessions'}
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default AdminDashboard;
