import React, { useState, useEffect, useCallback } from 'react';
import { Box, Container, Typography, CircularProgress, Alert, Button, Grid, IconButton, Tooltip } from '@mui/material';
import { RefreshRounded as RefreshIcon, CloudUploadRounded as CloudUploadRoundedIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/context/AuthContext';
import homeService from '../services/home.service';
import { useHomeStore } from '../store/home.store';
import StatsCards from './StatsCards';
import UpcomingDeadlines from './UpcomingDeadlines';
import QuickActions from './QuickActions';
import NotificationPanel from './NotificationPanel';
import ErrorBoundary from '../components/ErrorBoundary';
import WelcomeBanner from './WelcomeBanner';
import RecentActivities from './RecentActivities';
import InviteTeamModal from './InviteTeamModal';
import SlideshowBackground from '@/components/common/SlideshowBackground';
import ImageUploadDialog from '@/components/common/ImageUploadDialog';
import CreatePost from '@/features/posts/components/CreatePost';

const HOME_LOAD_DEADLINE_MS = 15000;

function withHomeLoadDeadline<T>(promise: Promise<T>): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error('HomeRounded data took too long to load. Please try again.')),
      HOME_LOAD_DEADLINE_MS
    );
  });

  return Promise.race([promise, deadline]).finally(() => {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  });
}

const Home: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const {
    stats,
    recentActivities,
    upcomingDeadlines,
    notifications,
    setStats,
    setRecentActivities,
    setUpcomingDeadlines,
    setNotifications,
    markNotificationAsRead,
  } = useHomeStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showInviteTeam, setShowInviteTeam] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showImageUpload, setShowImageUpload] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isGuest) {
      setIsLoading(false);
      return;
    }
    loadHomeData();
  }, [isGuest]);

  const loadHomeData = useCallback(async () => {
    setIsLoading(true);
    setErrorState('');
    try {
      const dashboardData = await withHomeLoadDeadline(
        homeService.getDashboardData()
      );

      setStats(dashboardData.stats);
      setRecentActivities(dashboardData.activities);
      setUpcomingDeadlines(dashboardData.deadlines);
      setNotifications(dashboardData.notifications);
    } catch (err: any) {
      setErrorState(err.message || t('home_failed_load'));
    } finally {
      setIsLoading(false);
    }
  }, [t, setStats, setRecentActivities, setUpcomingDeadlines, setNotifications]);

  const handleRefresh = () => {
    loadHomeData();
  };

  const handleHomeNotificationClick = async (notification: { id: string }) => {
    try {
      await homeService.markNotificationAsRead(notification.id);
      markNotificationAsRead(notification.id);
    } catch (err) {
      console.error('Failed to mark home notification as read:', err);
    }
  };

  if (isLoading && !stats) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mt: { xs: 4, sm: 6, md: 8 }, gap: 2 }}>
          <CircularProgress />
          <Typography variant="body2" color="text.secondary">
            {t('home_loading_home')}
          </Typography>
        </Box>
      </Container>
    );
  }

  const displayStats = stats || {
    users: { total: 0, active: 0, newThisWeek: 0, newThisMonth: 0 },
    projects: { total: 0, active: 0, completed: 0, newThisWeek: 0 },
    activities: { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 },
    resources: { total: 0, totalSize: 0, downloads: 0, uploads: 0 },
    posts: { total: 0, published: 0, drafts: 0, newThisWeek: 0 },
  };

  try {
    return (
      <ErrorBoundary>
        <Container maxWidth="lg">
          <Box
            sx={{ my: { xs: 2, sm: 3, md: 4 }, position: 'relative' }}
            onDragOver={!isGuest ? (e) => { if (e.dataTransfer.types?.includes('Files')) { e.preventDefault(); setIsDragOver(true); } } : undefined}
            onDragLeave={!isGuest ? (e) => { if (e.currentTarget === e.target) setIsDragOver(false); } : undefined}
            onDrop={!isGuest ? (e) => { if (e.dataTransfer.files?.length) { e.preventDefault(); setIsDragOver(false); setShowImageUpload(true); } } : undefined}
          >
            {isDragOver && (
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 20,
                  bgcolor: 'rgba(102,126,234,0.08)',
                  border: '2px dashed',
                  borderColor: 'primary.main',
                  borderRadius: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <Typography variant="h6" color="primary.main" sx={{ fontWeight: 600 }}>
                  {t('home_drop_files_hint') || 'Drop files to upload'}
                </Typography>
              </Box>
            )}
            <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: 2, mb: 3 }}>
              <SlideshowBackground height={220} />
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 1,
                  background: 'linear-gradient(90deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.35) 55%, rgba(0,0,0,0.15) 100%)',
                  pointerEvents: 'none',
                }}
              />
              <Box sx={{ position: 'relative', zIndex: 2 }}>
                <WelcomeBanner userName={user?.name || user?.firstName || user?.username || t('home_welcome')} transparent />
              </Box>
              {!isGuest && (
                <Tooltip title={t('upload_media') || 'Upload media'} arrow>
                  <IconButton
                    onClick={() => setShowImageUpload(true)}
                    sx={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      zIndex: 3,
                      bgcolor: 'rgba(102,126,234,0.95)',
                      color: 'white',
                      '&:hover': { bgcolor: 'rgba(118,75,162,0.95)' },
                      boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                    }}
                    size="small"
                  >
                    <CloudUploadRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>

            {error && (
              <Alert severity="error" sx={{ mb: { xs: 2, sm: 3 } }}>
                {error}
              </Alert>
            )}

            <Grid container spacing={{ xs: 2, sm: 2, md: 3 }}>
              <Grid item xs={12}>
                <StatsCards stats={displayStats} />
              </Grid>

              {!isGuest && (
                <Grid item xs={12}>
                  <QuickActions
                    onNavigate={navigate}
                    onNewPost={() => setCreatePostOpen(true)}
                    onInviteTeam={() => setShowInviteTeam(true)}
                    onUpload={() => setShowImageUpload(true)}
                  />
                </Grid>
              )}
            </Grid>

            <Grid container spacing={{ xs: 2, sm: 2, md: 3 }}>
              {!isGuest && (
                <Grid item xs={12}>
                  <RecentActivities activities={recentActivities || []} onNavigate={navigate} />
                </Grid>
              )}

              {!isGuest && (
                <Grid item xs={12}>
                  <UpcomingDeadlines deadlines={upcomingDeadlines || []} onNavigate={navigate} isGuest={isGuest} />
                </Grid>
              )}

              <Grid item xs={12}>
                <NotificationPanel
                  notifications={notifications || []}
                  showPanel={showNotifications}
                  onClose={() => setShowNotifications(false)}
                  onNotificationClick={handleHomeNotificationClick}
                />
              </Grid>
            </Grid>

            <InviteTeamModal open={showInviteTeam} onClose={() => setShowInviteTeam(false)} />
            <ImageUploadDialog open={showImageUpload} onClose={() => setShowImageUpload(false)} />
            <CreatePost
              open={createPostOpen}
              onClose={() => setCreatePostOpen(false)}
              onPostCreated={() => navigate('/feed')}
            />

            <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={handleRefresh}
                disabled={isLoading}
              >
                {t('home_refresh')}
              </Button>
            </Box>
          </Box>
        </Container>
      </ErrorBoundary>
    );
  } catch (renderError: any) {
    console.error('HomeRounded render error:', renderError);
    return (
      <Container maxWidth="lg">
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <Alert severity="error">
            {t('home_render_error', { message: renderError?.message || 'Unknown error' })}
          </Alert>
          <pre style={{ whiteSpace: 'pre-wrap', marginTop: 16 }}>
            {renderError?.stack || String(renderError)}
          </pre>
        </Box>
      </Container>
    );
  }
};

export default Home;

