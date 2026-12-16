import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Avatar,
  Chip,
  Grid,
  CircularProgress,
  Alert,
  Button,
  Tab,
  Tabs,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Divider,
  TextField,
  InputAdornment,
} from '@mui/material';
import {
  PersonRounded as PersonRoundedIcon,
  GroupsRounded as GroupsRoundedIcon,
  TrendingUpRounded as TrendingIcon,
  Refresh as RefreshIcon,
  ManageSearchRounded as ManageSearchRoundedIcon,
  PersonAdd as FollowIcon,
  PersonAddDisabled as UnfollowIcon,
} from '@mui/icons-material';
import userService from '../services/user.service';
import networkService from '../../network/services/network.service';
import { useUserStore } from '../store/user.store';
import { useNetworkStore } from '../../network/store/network.store';
import { useTranslation } from 'react-i18next';
import { normalizeAvatarUrl } from '@/utils/api';
import { getUserDisplayName } from '@/utils/userDisplayName';
import { formatNumber } from '@/utils/number';

interface Connection {
  id: string;
  email: string;
  username?: string;
  name?: string;
  displayName?: string;
  display_name?: string;
  firstName?: string;
  lastName?: string;
  role: string;
  type?: string;
  avatar_url?: string;
  avatar?: string;
  bio?: string;
  created_at?: string;
}

const TabPanelWrapper = ({ children, isLoading }: { children: React.ReactNode; isLoading?: boolean }) => (
  <Box sx={{ p: { xs: 2, sm: 3 } }}>
    {isLoading ? (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
        <CircularProgress size={24} />
      </Box>
    ) : (
      children
    )}
  </Box>
);

const NetworkPage: React.FC = () => {
  const { profile } = useUserStore();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tabValue, setTabValue] = useState(0);
  const [allUsers, setAllUsers] = useState<Connection[]>([]);
  const [following, setFollowing] = useState<Connection[]>([]);
  const [followers, setFollowers] = useState<Connection[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<Connection[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Connection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadNetworkData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const loadNetworkData = async () => {
    if (!profile?.id) return;

    setIsLoading(true);
    setError('');
    let users: Connection[] = [];
    let followingList: Connection[] = [];
    let followersList: Connection[] = [];
    try {
      const usersPromise = userService.getAllUsers().catch((err: any) => {
        console.error('Failed to load users:', err);
        return null;
      });
      const followingPromise = networkService.getFollowing(profile.id).catch((err: any) => {
        console.error('Failed to load following:', err);
        return null;
      });
      const followersPromise = networkService.getFollowers(profile.id).catch((err: any) => {
        console.error('Failed to load followers:', err);
        return null;
      });
      const [usersData, followingData, followersData] = await Promise.all([
        usersPromise,
        followingPromise,
        followersPromise,
      ]);

      users = (usersData?.data || usersData || []) as Connection[];
      followingList = (followingData?.data || followingData || []) as Connection[];
      followersList = (followersData?.data || followersData || []) as Connection[];
      setAllUsers(users);
      setFollowing(followingList);
      setFollowers(followersList);
      useNetworkStore.getState().setFollowing(followingList);
      useNetworkStore.getState().setFollowers(followersList);

      const followingIds = new Set(followingList.map((u: Connection) => u.id));
      const suggested = users
        .filter((u: Connection) => u.id !== profile.id && !followingIds.has(u.id))
        .sort((a: Connection, b: Connection) => {
          const aMatchRole = a.role === profile.role ? 1 : 0;
          const bMatchRole = b.role === profile.role ? 1 : 0;
          if (aMatchRole !== bMatchRole) return bMatchRole - aMatchRole;
          const aHasBio = a.bio ? 1 : 0;
          const bHasBio = b.bio ? 1 : 0;
          if (aHasBio !== bHasBio) return bHasBio - aHasBio;
          return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
        })
        .slice(0, 10);
      setSuggestedUsers(suggested);
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message || err?.response?.data?.error;
      const finalMessage = backendMessage || err.message || 'Failed to load network data';
      console.error('Network load error:', err);
      setError(finalMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFollow = async (userId: string) => {
    try {
      await networkService.followUser(userId);
      await loadNetworkData();
      await useNetworkStore.getState().fetchNetworkData(profile?.id);
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message || err?.response?.data?.error;
      const message = backendMessage || err.message || 'Follow failed';
      console.error('Failed to follow user:', message, err);
      setError(message);
    }
  };

  const handleUnfollow = async (userId: string) => {
    try {
      await networkService.unfollowUser(userId);
      await loadNetworkData();
      await useNetworkStore.getState().fetchNetworkData(profile?.id);
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message || err?.response?.data?.error;
      const message = backendMessage || err.message || 'Unfollow failed';
      console.error('Failed to unfollow user:', message, err);
      setError(message);
    }
  };

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      setTabValue(0);
      return;
    }

    setIsSearching(true);
    try {
      const response = await userService.searchUsers(query, 50, 0);
      const results = (response?.data || []) as Connection[];
      setSearchResults(results);
      setTabValue(3);
    } catch (err: any) {
      console.error('ManageSearchRounded failed:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const isFollowing = (userId: string) => {
    return following.some((u) => u.id === userId);
  };

  const getUserDisplayNameLocal = (user: Connection) => {
    return getUserDisplayName(user, '');
  };

  const _getUserInitial = (user: Connection) => {
    const name = getUserDisplayNameLocal(user);
    return name.charAt(0).toUpperCase();
  };

  const renderUserItem = (user: Connection, showFollowButton = true) => (
    <React.Fragment key={user.id}>
      <ListItem alignItems="flex-start" sx={{ px: { xs: 2, sm: 3 } }}>
        <ListItemAvatar>
          <Box
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/users/${user.id}`);
            }}
            sx={{ display: 'inline-flex', cursor: 'pointer' }}
          >
            <Avatar src={normalizeAvatarUrl(user.avatar_url || user.avatar, user.id)}>
              <PersonRoundedIcon />
            </Avatar>
          </Box>
        </ListItemAvatar>
        <ListItemText
          primary={
            <Typography
              variant="subtitle2"
              sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main', fontWeight: 600 }}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/users/${user.id}`);
              }}
            >
              {getUserDisplayName(user)}
            </Typography>
          }
          secondary={
            <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 0.5 }}>
              <Typography variant="body2" color="text.secondary" component="span">
                {user.email}
              </Typography>
              {user.role && (
                <Chip label={user.role} size="small" variant="outlined" sx={{ alignSelf: 'flex-start', mt: 0.5 }} />
              )}
            </Box>
          }
        />
        {showFollowButton && user.id !== profile?.id && (
          <Box sx={{ ml: { xs: 1, sm: 2 }, flexShrink: 0, alignSelf: 'center' }}>
            <Button
              variant={isFollowing(user.id) ? 'outlined' : 'contained'}
              size="small"
              startIcon={isFollowing(user.id) ? <UnfollowIcon /> : <FollowIcon />}
              onClick={() => isFollowing(user.id) ? handleUnfollow(user.id) : handleFollow(user.id)}
            >
              {isFollowing(user.id) ? t('unfollow') : t('follow')}
            </Button>
          </Box>
        )}
      </ListItem>
      <Divider />
    </React.Fragment>
  );

  const renderEmptyState = (messageKey: string) => (
    <Box sx={{ py: { xs: 4, sm: 6 }, textAlign: 'center' }}>
      <Typography variant="body2" color="text.secondary">
        {t(messageKey)}
      </Typography>
    </Box>
  );

  if (isLoading && !allUsers.length) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 6, sm: 8 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: 2 }}>
          <CircularProgress />
          <Typography variant="body2" color="text.secondary">
            {t('loading')}
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('network_my_network')}
          </Typography>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadNetworkData}
            disabled={isLoading}
            size="small"
          >
            {t('network_refresh')}
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: { xs: 2, sm: 3, md: 4 } }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'primary.main' }}>
                  <GroupsRoundedIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
                    {formatNumber(allUsers.length)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('network_total_users')}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'success.main' }}>
                  <PersonRoundedIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
{formatNumber(following.length)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('network_following')}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'warning.main' }}>
                  <TrendingIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
{formatNumber(followers.length)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('network_followers')}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'info.main' }}>
                  <PersonRoundedIcon />
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 700 }}>
{formatNumber(suggestedUsers.length)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t('network_suggested')}
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ManageSearchRounded */}
      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <TextField
          size="small"
          fullWidth
          label={t('search_users_placeholder')}
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          InputLabelProps={{ shrink: true }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                {isSearching ? <CircularProgress size={20} /> : <ManageSearchRoundedIcon />}
              </InputAdornment>
            ),
          }}
        />
      </Box>

      {/* Content */}
      <Card>
        <Tabs
          value={tabValue}
          onChange={(_, newValue) => setTabValue(newValue)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label={`${t('network_suggested')} (${formatNumber(suggestedUsers.length)})`} />
          <Tab label={`${t('network_following')} (${formatNumber(following.length)})`} />
          <Tab label={`${t('network_followers')} (${formatNumber(followers.length)})`} />
          {searchQuery && <Tab label={`${t('search_results')} (${formatNumber(searchResults.length)})`} />}
        </Tabs>
        <Divider />

        {/* Suggested Users */}
        {tabValue === 0 && (
          <TabPanelWrapper isLoading={isLoading}>
            {suggestedUsers.length > 0 ? (
              <List>{suggestedUsers.map((user) => renderUserItem(user))}</List>
            ) : (
              renderEmptyState('network_no_suggested_users')
            )}
          </TabPanelWrapper>
        )}

        {/* Following */}
        {tabValue === 1 && (
          <TabPanelWrapper>
            {following.length > 0 ? (
              <List>{following.map((user) => renderUserItem(user))}</List>
            ) : (
              renderEmptyState('network_not_following_anyone')
            )}
          </TabPanelWrapper>
        )}

        {/* Followers */}
        {tabValue === 2 && (
          <TabPanelWrapper>
            {followers.length > 0 ? (
              <List>{followers.map((user) => renderUserItem(user))}</List>
            ) : (
              renderEmptyState('network_no_followers_yet')
            )}
          </TabPanelWrapper>
        )}

        {/* ManageSearchRounded Results */}
        {searchQuery && tabValue === 3 && (
          <TabPanelWrapper isLoading={isSearching}>
            {searchResults.length > 0 ? (
              <List>{searchResults.map((user) => renderUserItem(user))}</List>
            ) : (
              renderEmptyState('network_no_search_results')
            )}
          </TabPanelWrapper>
        )}
      </Card>
    </Container>
  );
};

export default NetworkPage;
