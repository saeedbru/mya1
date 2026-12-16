import React, { useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Button,
  CircularProgress,
  Alert,
  Card,
  Grid,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useNetworkStore } from '../store/network.store';
import { useUserStore } from '../../users/store/user.store';
import userService from '../../users/services/user.service';
import UserCard from '../components/UserCard';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { formatNumber } from '@/utils/number';

const NetworkPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const {
    following,
    followers,
    suggestions,
    loading,
    error,
    followUser,
    unfollowUser,
    fetchNetworkData,
  } = useNetworkStore();
  const { profile, setProfile } = useUserStore();

  const [tabValue, setTabValue] = React.useState(0);

  useEffect(() => {
    const loadProfileAndNetwork = async () => {
      let userId = user?.id || profile?.id;
      if (!userId) {
        try {
          const data = await userService.getProfile();
          if (data?.id) {
            setProfile(data);
            userId = data.id;
          }
        } catch {
          // profile load failed; fetchNetworkData will no-op without an id
        }
      }
      if (userId) {
        fetchNetworkData(userId);
      }
    };
    loadProfileAndNetwork();
  }, [fetchNetworkData, profile?.id, setProfile, user?.id]);

  if (isGuest) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('network')}
          </Typography>
          <Alert severity="info" sx={{ mt: 3 }}>
            {t('network_guest_message') || 'Please log in to view the network page.'}
          </Alert>
        </Box>
      </Container>
    );
  }

  const handleFollow = async (userId: string) => {
    await followUser(userId);
  };

  const handleUnfollow = async (userId: string) => {
    await unfollowUser(userId);
  };

  const handleMessageUser = (userId: string) => {
    navigate(`/messages?u=${userId}`);
  };

  const isFollowing = (userId: string) => {
    return following.some((u) => u.id === userId);
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 6, sm: 8 } }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '50vh',
            gap: 2,
          }}
        >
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
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: { xs: 2, sm: 3 },
            flexDirection: { xs: 'column', sm: 'row' },
            gap: 2,
          }}
        >
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('network')}
          </Typography>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => fetchNetworkData()}
            disabled={loading}
            size="medium"
          >
            {t('refresh') || 'Refresh'}
          </Button>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => {}}>
            {error}
          </Alert>
        )}

        <Card>
          <Tabs
            value={tabValue}
            onChange={(_, newValue) => setTabValue(newValue)}
            variant="scrollable"
            allowScrollButtonsMobile
            sx={{ borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label={`${t('followers')} (${formatNumber(followers.length)})`} />
            <Tab label={`${t('following')} (${formatNumber(following.length)})`} />
            <Tab label={`${t('suggested_for_you') || 'Suggested'} (${formatNumber(suggestions.length)})`} />
          </Tabs>

          <Box sx={{ p: { xs: 2, sm: 3 } }}>
            {tabValue === 0 && (
              followers.length > 0 ? (
                <Grid container spacing={3}>
                  {followers.map((user) => (
                    <Grid item xs={12} sm={6} md={4} key={user.id}>
                      <UserCard
                        user={user}
                        isFollowing={isFollowing(user.id)}
                        onFollow={() => handleFollow(user.id)}
                        onUnfollow={() => handleUnfollow(user.id)}
                        onMessage={() => handleMessageUser(user.id)}
                      />
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('no_followers_yet') || 'No followers yet'}
                  </Typography>
                </Box>
              )
            )}

            {tabValue === 1 && (
              following.length > 0 ? (
                <Grid container spacing={3}>
                  {following.map((user) => (
                    <Grid item xs={12} sm={6} md={4} key={user.id}>
                      <UserCard
                        user={user}
                        isFollowing
                        onFollow={() => handleFollow(user.id)}
                        onUnfollow={() => handleUnfollow(user.id)}
                        onMessage={() => handleMessageUser(user.id)}
                      />
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('not_following_anyone') || 'Not following anyone yet'}
                  </Typography>
                </Box>
              )
            )}

            {tabValue === 2 && (
              suggestions.length > 0 ? (
                <Grid container spacing={3}>
                  {suggestions.map((user) => (
                    <Grid item xs={12} sm={6} md={4} key={user.id}>
                      <UserCard
                        user={user}
                        isFollowing={false}
                        onFollow={() => handleFollow(user.id)}
                        onUnfollow={() => {}}
                        onMessage={() => handleMessageUser(user.id)}
                      />
                    </Grid>
                  ))}
                </Grid>
              ) : (
                <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    {t('no_suggested_users') || 'No suggested users available'}
                  </Typography>
                </Box>
              )
            )}
          </Box>
        </Card>
      </Box>
    </Container>
  );
};

export default NetworkPage;
