import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardMedia,
  CardContent,
  Typography,
  Chip,
  Grid,
  CircularProgress,
  Alert,
  IconButton, } from '@mui/material';
import {
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  Comment as CommentIcon,
  Share as ShareIcon,
  PlayArrow as PlayArrowIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import postService from '../services/post.service';
import UserAvatar from '../../../components/common/UserAvatar';
import ViewCount from '../../../components/common/ViewCount';
import { toDisplayDate, timeAgoDisplay } from '../../../utils/date';
import { formatNumber } from '@/utils/number';
import { useUserStore } from '../../../features/users/store/user.store';
import renderContentWithMentions, { type EntityLink } from '../../../utils/contentLinks';
import { useAllUsers } from '../../../utils/userLinks';
import { getPostMedia, getPostCoverImage, isVideoUrl } from '../utils/postMedia';

const PopularPostMedia: React.FC<{ post: any }> = ({ post }) => {
  const postMedia = getPostMedia(post);
  const coverUrl = getPostCoverImage(post);
  const hasMediaStrip = postMedia.length > 0;
  const showCoverAlone = !!coverUrl && (!hasMediaStrip || postMedia[0] !== coverUrl);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState<string>('');

  if (!showCoverAlone && !hasMediaStrip) return null;

  const activeUrl = selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : (postMedia[0] || coverUrl);

  return (
    <Box>
      {showCoverAlone && (
        <CardMedia component="img" height="270" image={coverUrl} alt={post.entityData?.title || 'Post media'} />
      )}
      {hasMediaStrip && (
        <>
          {isVideoUrl(activeUrl) ? (
            <video src={activeUrl} controls style={{ width: '100%', height: 270, objectFit: 'cover', display: 'block' }} />
          ) : (
            <CardMedia component="img" height="270" image={activeUrl} alt={post.entityData?.title || 'Post media'} />
          )}
          {postMedia.length > 1 && (
            <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', px: 1, py: 1 }}>
              {postMedia.map((url: string, idx: number) => {
                const active = activeUrl === url;
                if (isVideoUrl(url)) {
                  return (
                    <Box
                      key={`popular-video-${idx}`}
                      sx={{ position: 'relative', width: 56, minWidth: 56, height: 56, borderRadius: 1, overflow: 'hidden', bgcolor: 'grey.200', flexShrink: 0, cursor: 'pointer', border: '2px solid', borderColor: active ? 'primary.main' : 'divider' }}
                      onClick={() => setSelectedMediaUrl(url)}
                    >
                      <video src={url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.25)', color: 'white', pointerEvents: 'none' }}>
                        <PlayArrowIcon sx={{ fontSize: 18 }} />
                      </Box>
                    </Box>
                  );
                }
                return (
                  <Box
                    key={`popular-image-${idx}`}
                    sx={{ width: 56, minWidth: 56, height: 56, borderRadius: 1, overflow: 'hidden', bgcolor: 'grey.200', flexShrink: 0, cursor: 'pointer', border: '2px solid', borderColor: active ? 'primary.main' : 'divider' }}
                    onClick={() => setSelectedMediaUrl(url)}
                  >
                    <img src={url} alt={`post-media-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
                  </Box>
                );
              })}
            </Box>
          )}
        </>
      )}
    </Box>
  );
};

const PopularPosts: React.FC = () => {
  const { t } = useTranslation();
  const { settings } = useUserStore();
  const navigate = useNavigate();
  const users = useAllUsers();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPopularPosts();
  }, []);

  const fetchPopularPosts = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await postService.getPopularPosts();
      setPosts(data.data || data.posts || data || []);
    } catch (err: any) {
      console.error('Failed to fetch popular posts:', err);
      setError(err.message || 'Failed to load popular posts');
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId: string, currentIsLiked: boolean) => {
    try {
      if (currentIsLiked) {
        await postService.unlikePost(postId);
      } else {
        await postService.likePost(postId);
      }
      setPosts(posts.map(post => 
        post.id === postId 
          ? { 
              ...post, 
              likes: currentIsLiked ? post.likes - 1 : post.likes + 1,
              isLiked: !currentIsLiked 
            }
          : post
      ));
    } catch (err) {
      console.error('Failed to like post:', err);
    }
  };

  const formatDate = (dateString: string, dateFormat?: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / 86400000);

    if (diffDays < 7) return timeAgoDisplay(dateString);
    return toDisplayDate(dateString, dateFormat);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ m: 2 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" sx={{ mb: 3 }}>
        {t('popularPosts.title', 'Popular Posts')}
      </Typography>

      <Grid container spacing={2}>
        {posts.map((post, index) => (
          <Grid item xs={12} sm={6} md={4} key={post.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <PopularPostMedia post={post} />
              
              <CardContent sx={{ flexGrow: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Box
                    onClick={(e) => {
                      e.stopPropagation();
                      if (post.authorId) navigate(`/users/${post.authorId}`);
                    }}
                    sx={{ display: 'inline-flex', cursor: 'pointer' }}
                  >
                    <UserAvatar user={{
                      name: post.authorName,
                      username: post.authorUsername,
                      avatarThumb: post.authorAvatarThumb,
                      id: post.authorId,
                      email: post.authorEmail,
                    }} size={40} sx={{ mr: 2 }} />
                  </Box>
                  <Box>
                    <Typography
                      variant="subtitle2"
                      fontWeight="bold"
                      sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (post.authorId) navigate(`/users/${post.authorId}`);
                      }}
                    >
                      {post.authorName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                       {formatDate(post.createdAt, settings?.dateFormat)}
                    </Typography>
                  </Box>
                  {index < 3 && (
                    <Chip
                      label={`#${index + 1}`}
                      color="primary"
                      size="small"
                      sx={{ ml: 'auto' }}
                    />
                  )}
                </Box>

                  <Typography variant="body2" sx={{ mb: 2 }}>
                    {renderContentWithMentions({
                      text: post.content,
                      entities: [
                        post.projectName && post.projectId ? { name: post.projectName, type: 'project', id: post.projectId } : null,
                        post.activityName && post.activityId ? { name: post.activityName, type: 'activity', id: post.activityId } : null,
                        post.entityType === 'resource' && (post.entityData?.title || post.entityData?.name || post.entityData?.servicename) && post.entityId ? { name: post.entityData.title || post.entityData.name || post.entityData.servicename, type: 'resource', id: post.entityId } : null,
                        post.entityType && post.entityId && !post.projectName && !post.activityName && post.entityType !== 'resource' && (post.entityData?.title || post.entityData?.name || post.entityData?.servicename) ? { name: post.entityData.title || post.entityData.name || post.entityData.servicename, type: post.entityType, id: post.entityId } : null,
                      ].filter(Boolean) as EntityLink[],
                      users,
                      onEntityClick: (entity) => {
                        if (entity.type === 'project') navigate(`/projects/${entity.id}`);
                        else if (entity.type === 'activity') navigate(`/activities/${entity.id}`);
                        else if (entity.type === 'resource') navigate(`/resources/${entity.id}`);
                      },
                      onUserClick: (user) => navigate(`/users/${user.id}`),
                    })}
                  </Typography>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <ViewCount count={post.views || 0} />

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                     <FavoriteIcon fontSize="small" color="error" />
                    <Typography variant="caption" color="text.secondary">
                      {formatNumber(post.likes || 0)}
                    </Typography>
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <CommentIcon fontSize="small" color="disabled" />
                    <Typography variant="caption" color="text.secondary">
                      {formatNumber(post.comments || 0)}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>

              <Box sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-around' }}>
                  <IconButton
                    onClick={() => handleLike(post.id, !!post.isLiked)}
                    color={post.isLiked ? 'error' : 'default'}
                  >
                    {post.isLiked ? <FavoriteIcon color="error" /> : <FavoriteBorderIcon />}
                  </IconButton>
                  <IconButton>
                    <CommentIcon />
                  </IconButton>
                  <IconButton>
                    <ShareIcon />
                  </IconButton>
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {posts.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="body1" color="text.secondary">
            {t('popularPosts.noPosts', 'No popular posts yet')}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default PopularPosts;

