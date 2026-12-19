import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Container, Typography, Alert, Button, Grid } from '@mui/material';
import { RefreshRounded as RefreshIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useUserStore } from '@/features/users/store/user.store';
import homeService from '../services/home.service';
import { useHomeStore } from '../store/home.store';
import StatsCards from './StatsCards';
import UpcomingDeadlines from './UpcomingDeadlines';
import QuickActions from './QuickActions';
import ErrorBoundary from '../components/ErrorBoundary';
import WelcomeBanner from './WelcomeBanner';
import InviteTeamModal from './InviteTeamModal';
import SlideshowBackground from '@/components/common/SlideshowBackground';
import ImageUploadDialog from '@/components/common/ImageUploadDialog';
import CreatePost from '@/features/posts/components/CreatePost';
import { getUserDisplayName } from '@/utils/userDisplayName';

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
  const { profile } = useUserStore();
  const currentProfile =
    profile?.id && user?.id && String(profile.id) === String(user.id)
      ? profile
      : null;
  const {
    stats,
    upcomingDeadlines,
    setStats,
    setUpcomingDeadlines,
  } = useHomeStore();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [showInviteTeam, setShowInviteTeam] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showImageUpload, setShowImageUpload] = useState(false);
  const rightColumnRef = useRef<HTMLDivElement>(null);
  const [deadlinesHeight, setDeadlinesHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1200px)');
    const updateHeight = () => {
      const column = rightColumnRef.current;
      if (!column || !mediaQuery.matches) {
        setDeadlinesHeight(undefined);
        return;
      }
      setDeadlinesHeight(column.offsetHeight);
    };
    updateHeight();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeight) : null;
    if (resizeObserver && rightColumnRef.current) {
      resizeObserver.observe(rightColumnRef.current);
    }
    mediaQuery.addEventListener('change', updateHeight);
    window.addEventListener('resize', updateHeight);
    return () => {
      resizeObserver?.disconnect();
      mediaQuery.removeEventListener('change', updateHeight);
      window.removeEventListener('resize', updateHeight);
    };
  }, [isLoading]);

  const loadHomeData = useCallback(async () => {
    setIsLoading(true);
    setErrorState('');
    try {
      const dashboardData = await withHomeLoadDeadline(
        homeService.getDashboardData()
      );

      setStats(dashboardData.stats);
      setUpcomingDeadlines(dashboardData.deadlines);
    } catch (err) {
      setErrorState(err instanceof Error && err.message ? err.message : t('home_failed_load'));
    } finally {
      setIsLoading(false);
    }
  }, [t, setStats, setUpcomingDeadlines]);

  useEffect(() => {
    if (isGuest) {
      setIsLoading(false);
      return;
    }
    loadHomeData();
  }, [isGuest, loadHomeData]);

  const handleRefresh = () => {
    loadHomeData();
  };

  if (isLoading && !stats) {
    return (
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, my: { xs: 2, sm: 3, md: 4 } }}>
          <Box sx={{ height: 48, borderRadius: 2, bgcolor: 'action.hover' }} />
          <Box sx={{ height: 220, borderRadius: 2, bgcolor: 'action.hover' }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Box sx={{ height: 120, borderRadius: 2, bgcolor: 'action.hover' }} />
            <Box sx={{ height: 120, borderRadius: 2, bgcolor: 'action.hover' }} />
          </Box>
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
                <WelcomeBanner userName={getUserDisplayName(currentProfile || user, t('home_welcome'))} userRole={user?.role} transparent />
              </Box>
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
            </Grid>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, my: { xs: 2, sm: 3, md: 4 } }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {t('home_upcoming_deadlines')}
              </Typography>
              <Button variant="outlined" startIcon={<RefreshIcon />} onClick={handleRefresh} disabled={isLoading}>
                {t('home_refresh')}
              </Button>
            </Box>

            <Grid container spacing={{ xs: 2, sm: 2, md: 3 }}>
              <Grid item xs={12} lg={8} sx={{ minWidth: 0 }}>
                {!isGuest && (
                  <Box sx={{ height: deadlinesHeight, minWidth: 0 }}>
                    <UpcomingDeadlines deadlines={upcomingDeadlines || []} onNavigate={navigate} isGuest={isGuest} />
                  </Box>
                )}
              </Grid>
              <Grid item xs={12} lg={4}>
                <Box ref={rightColumnRef} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {!isGuest && (
                    <QuickActions
                      onNavigate={navigate}
                      onNewPost={() => setCreatePostOpen(true)}
                      onInviteTeam={() => setShowInviteTeam(true)}
                    />
                  )}
                </Box>
              </Grid>
            </Grid>

          </Box>

            <InviteTeamModal open={showInviteTeam} onClose={() => setShowInviteTeam(false)} />
            <ImageUploadDialog open={showImageUpload} onClose={() => setShowImageUpload(false)} />
            <CreatePost
              open={createPostOpen}
              onClose={() => setCreatePostOpen(false)}
              onPostCreated={() => navigate('/feed')}
            />
        </Container>
      </ErrorBoundary>
    );
  } catch (renderError) {
    console.error('HomeRounded render error:', renderError);
    const renderErrorMessage = renderError instanceof Error ? renderError.message : 'Unknown error';
    const renderErrorStack = renderError instanceof Error ? renderError.stack : String(renderError);
    return (
      <Container maxWidth="lg">
        <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
          <Alert severity="error">
            {t('home_render_error', { message: renderErrorMessage || 'Unknown error' })}
          </Alert>
          <pre style={{ whiteSpace: 'pre-wrap', marginTop: 16 }}>
            {renderErrorStack || String(renderError)}
          </pre>
        </Box>
      </Container>
    );
  }
};

export default Home;

