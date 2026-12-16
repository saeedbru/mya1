import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { formatNumber } from '@/utils/number';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Avatar,
  Chip,
  IconButton,
  CircularProgress,
  Alert,
  Button,
  Divider,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tooltip,
} from '@mui/material';
import {
  MoreVert as MoreVertIcon,
  Share as ShareIcon,
  Bookmark as BookmarkIcon,
  BookmarkBorder as BookmarkBorderIcon,
  Favorite as LikeIcon,
  FavoriteBorder as LikeBorderIcon,
  Comment as CommentIcon,
  LocationOn as LocationIcon,
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  PushPin as PushPinIcon,
  NavigateBefore as PrevIcon,
  NavigateNext as NextIcon,
  PersonRounded as PersonRoundedIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  History as HistoryIcon,
  CloseRounded as CloseRoundedIcon,
} from '@mui/icons-material';
import { useTheme } from '@mui/material/styles';
import { formatDistanceToNow } from 'date-fns';
import { faIR } from 'date-fns/locale';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import postService from '../services/post.service';
import { messagingService } from '../../messaging/services/messaging.service';
import { Post } from '../types/post.types';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { useTranslation } from 'react-i18next';
import { useI18n } from '../../../contexts/I18nProvider';
import EntityComments from '../../../components/common/EntityComments';
import renderContentWithMentions, { type EntityLink } from '../../../utils/contentLinks';
import { useAllUsers } from '../../../utils/userLinks';
import { useEntityName } from '../../../utils/entityName';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { getPostMedia, getPostCoverImage, isVideoUrl } from '../utils/postMedia';
import { getUserDisplayName } from '../../../utils/userDisplayName';

const PostDetails: React.FC = () => {
  const theme = useTheme();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [post, setPost] = useState<Post | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [sharesCount, setSharesCount] = useState(0);
  const [isShared, setIsShared] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUserOpen, setShareUserOpen] = useState(false);
  const [shareUserOptions, setShareUserOptions] = useState<any[]>([]);
  const [shareUserError, setShareUserError] = useState('');
  const [alreadySharedUsers, setAlreadySharedUsers] = useState<any[]>([]);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(5);
  const [canEdit, setCanEdit] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [, setCanViewHistory] = useState(false);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState<string>('');

  const computedCanViewHistory = post
    ? post.authorId === user?.id || (user?.role || '').toLowerCase() === 'admin'
    : false;
  const postsList = (location.state as any)?.posts || [];
  const currentIndex = (location.state as any)?.currentIndex ?? -1;
  const { t, i18n } = useTranslation();
  const { locale } = useI18n();
  const resourceName = useEntityName(post?.entityType, post?.entityId, !!(post?.projectName || post?.activityName || post?.entityData?.title || post?.entityData?.name || post?.entityData?.servicename));
  const users = useAllUsers();
  const contentEntityName = (post?.content || post?.content_en || post?.content_fa || '').match(/^(.+?):\s/)?.[1].trim() || '';
  const entityName = post?.projectName || post?.activityName || resourceName || post?.entityData?.title || post?.entityData?.name || post?.entityData?.servicename || contentEntityName || '';
  const entities: EntityLink[] = [];
  if (post?.projectName && post?.projectId) {
    entities.push({ name: post.projectName, type: 'project', id: post.projectId });
  }
  if (post?.activityName && post?.activityId) {
    entities.push({ name: post.activityName, type: 'activity', id: post.activityId });
  }
  if (post?.entityType && post?.entityId && entityName && (post.entityType === 'project' || post.entityType === 'activity' || post.entityType === 'resource')) {
    entities.push({ name: entityName, type: post.entityType as 'project' | 'activity' | 'resource', id: post.entityId });
  }

  useEffect(() => {
    console.log('[PostDetails] render content=' + JSON.stringify(post?.content) + ' contentEntityName=' + contentEntityName + ' entityName=' + entityName + ' entityType=' + post?.entityType + ' entityId=' + post?.entityId + ' entities=' + JSON.stringify(entities.map(e => e.name)) + ' entityData=' + JSON.stringify(post?.entityData));
  });

  useEffect(() => {
    if (id) {
      loadPost(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadPost defined below
  }, [id]);

  const loadPost = async (postId: string, retries = 2) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await postService.getPost(postId);
      const normalized = data?.post || data;
      if (normalized && typeof normalized === 'object' && normalized.id) {
        setPost(normalized);
        setIsLiked(!!normalized.isLiked);
        setIsBookmarked(!!normalized.isBookmarked);
        setSharesCount(normalized.shares || 0);
        setCanEdit(!!normalized.canEdit);
        setCanDelete(!!normalized.canDelete);
        setCanViewHistory(!!normalized.canViewHistory);
      } else {
        setPost(null);
        setCanEdit(false);
        setCanDelete(false);
        setCanViewHistory(false);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404 || status === 403) {
        setPost(null);
        setCanEdit(false);
        setCanDelete(false);
        setCanViewHistory(false);
        setError('');
      } else if (status === 503 && retries > 0) {
        setTimeout(() => {
          loadPost(postId, retries - 1);
        }, 1000);
      } else {
        setPost(null);
        setCanEdit(false);
        setCanDelete(false);
        setCanViewHistory(false);
        setError(status === 503 ? t('post_details_service_unavailable') : (err.message || 'Failed to load post'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loadVersions = async (postId: string) => {
    setIsLoadingHistory(true);
    try {
      const data = await postService.getPostVersions(postId);
      setVersions(Array.isArray(data) ? data : []);
    } catch {
      setVersions([]);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (isHistoryExpanded && id) {
      loadVersions(id);
      setHistoryLimit(5);
    }
  }, [isHistoryExpanded, id]);

  const handleLike = async () => {
    if (!id || !post) return;
    const previousLikes = post.likes;
    const previousIsLiked = isLiked;
    try {
      if (isLiked) {
        await postService.unlikePost(id);
        setPost({ ...post, likes: post.likes - 1 });
        setIsLiked(false);
      } else {
        const response = await postService.likePost(id);
        const apiLiked = response?.liked ?? true;
        const apiLikes = typeof response?.likes === 'number' ? response.likes : post.likes + 1;
        setPost({ ...post, likes: apiLikes });
        setIsLiked(apiLiked);
      }
    } catch (err: any) {
      console.error('Like action failed:', err);
      setPost({ ...post, likes: previousLikes });
      setIsLiked(previousIsLiked);
    }
  };

  const handleBookmark = async () => {
    if (!id || !post) return;
    const previousIsBookmarked = isBookmarked;
    try {
      if (isBookmarked) {
        await postService.unbookmarkPost(id);
        setIsBookmarked(false);
      } else {
        const response = await postService.bookmarkPost(id);
        const apiBookmarked = response?.bookmarked ?? true;
        setIsBookmarked(apiBookmarked);
      }
    } catch (err: any) {
      console.error('Bookmark action failed:', err);
      setIsBookmarked(previousIsBookmarked);
    }
  };

  const handleShare = async (platform: string) => {
    if (!id || !post) return;
    const previousShares = post.shares;
    try {
      await postService.sharePost(id, platform);
      setPost({ ...post, shares: post.shares + 1 });
      setSharesCount(post.shares + 1);
      setIsShared(true);
    } catch (err: any) {
      console.error('Share action failed:', err);
      setPost({ ...post, shares: previousShares });
      setSharesCount(previousShares);
    }
    setShareOpen(false);
  };

  const handleShareUserOpen = async () => {
    setShareOpen(false);
    setShareUserOpen(true);
    setShareUserOptions([]);
    setShareUserError('');
    setAlreadySharedUsers([]);
    if (!id || !post) return;
    try {
      const recipients = await postService.getShareRecipients(id);
      setAlreadySharedUsers(Array.isArray(recipients) ? recipients : []);
    } catch (err) {
      console.error('Failed to load share recipients:', err);
    }
  };

  const handleShareUserClose = () => {
    setShareUserOpen(false);
    setShareUserOptions([]);
    setShareUserError('');
    setAlreadySharedUsers([]);
  };

  const handleShareWithUser = async (selectedUser: any) => {
    if (!selectedUser || !id || !post) return;
    const userEmail = selectedUser.email || selectedUser.user_email || selectedUser.username;
    const userId = selectedUser.id;
    if (!userEmail) {
      setShareUserError('Selected user has no email');
      return;
    }
    const previousShares = post.shares;
    try {
      await postService.sharePostWithUser(id, userEmail);
      // Also send the post as a chat message
      if (userId) {
        try {
          await messagingService.sharePostAsMessage(post, userId);
        } catch (msgErr) {
          console.error('Failed to send shared post as message:', msgErr);
        }
      }
      setPost({ ...post, shares: post.shares + 1 });
      setSharesCount(post.shares + 1);
      setIsShared(true);
      handleShareUserClose();
    } catch (err: any) {
      console.error('Share with user failed:', err);
      setPost({ ...post, shares: previousShares });
      setSharesCount(previousShares);
      const name = getUserDisplayName(selectedUser, '') || userEmail;
      if (err?.response?.status === 409 || String(err?.message || '').includes('duplicate')) {
        setShareUserError(t('post_already_shared_with', { name }));
      } else {
        setShareUserError(t('share_with_user_error'));
      }
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setDeleteLoading(true);
    try {
      await postService.deletePost(id);
      navigate('/feed');
    } catch (err: any) {
      console.error('DeleteRounded post failed:', err);
      setError(err.message || 'Failed to delete post');
    } finally {
      setDeleteLoading(false);
      setDeleteOpen(false);
    }
  };

  const handleEditClick = () => {
    if (!post || !id || !canEdit) return;
    navigate(`/posts/${id}/edit`);
    handleMenuClose();
  };

  const handlePin = async () => {
    if (!id || !post) return;
    try {
      if (post.pinned) {
        await postService.unpinPost(id);
        setPost({ ...post, pinned: false });
      } else {
        await postService.pinPost(id);
        setPost({ ...post, pinned: true });
      }
    } catch (err: any) {
      console.error('Pin post failed:', err);
    }
    handleMenuClose();
  };

  const canManagePost = () => {
    return canEdit || canDelete;
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const goToPost = (index: number) => {
    if (index >= 0 && index < postsList.length) {
      const target = postsList[index];
      navigate(`/posts/${target.id}`, { state: { posts: postsList, currentIndex: index } });
    }
  };

  const handlePrevPost = () => {
    goToPost(currentIndex - 1);
  };

  const handleNextPost = () => {
    goToPost(currentIndex + 1);
  };

  if (isLoading) {
    return (
      <Container maxWidth="md">
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (!post) {
    return (
      <Container maxWidth="md">
        <Box sx={{ my: 4, textAlign: 'center' }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {t('post_details_not_found')}
          </Alert>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {error || t('post_details_post_removed')}
          </Typography>
          <Button variant="contained" onClick={() => navigate('/feed')}>
            {t('feed_title')}
          </Button>
        </Box>
      </Container>
    );
  }

  const postMedia = getPostMedia(post);
  const coverUrl = getPostCoverImage(post);
  const hasMediaStrip = postMedia.length > 0;
  const showCoverAlone = !!coverUrl && (!hasMediaStrip || postMedia[0] !== coverUrl);

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Button
                startIcon={<PrevIcon />}
                onClick={handlePrevPost}
                disabled={currentIndex <= 0}
                variant="outlined"
                size="small"
              >
                {t('post_details_prev') || 'Previous'}
              </Button>
              <Typography variant="caption" color="text.secondary">
                {currentIndex >= 0 ? `${formatNumber(currentIndex + 1)} / ${formatNumber(postsList.length)}` : ''}
              </Typography>
              <Button
                endIcon={<NextIcon />}
                onClick={handleNextPost}
                disabled={currentIndex < 0 || currentIndex >= postsList.length - 1}
                variant="outlined"
                size="small"
              >
                {t('post_details_next') || 'Next'}
              </Button>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <Box
                onClick={(e) => {
                  e.stopPropagation();
                  if (post.authorId) navigate(`/users/${post.authorId}`);
                }}
                sx={{ display: 'inline-flex', cursor: 'pointer' }}
              >
                <Avatar src={post.authorAvatar} sx={{ bgcolor: 'primary.main' }}>
                  {(post.authorName || '?')[0]}
                </Avatar>
              </Box>
              <Box>
                  <Typography
                    variant="subtitle1"
                    sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (post.authorId) navigate(`/users/${post.authorId}`);
                    }}
                  >
                    {post.authorName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {post.authorRole || post.authorUsername || ''}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                    {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true, locale: (i18n.language?.startsWith('fa')) ? faIR : undefined })}
                  </Typography>
                </Box>
              </Box>
              <Box>
                {canManagePost() && (
                  <IconButton onClick={handleMenuClick}>
                    <MoreVertIcon />
                  </IconButton>
                )}
              </Box>
            </Box>

            {showCoverAlone && (
              <Box
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  const url = selectedMediaUrl || coverUrl || '';
                  if (url) setSelectedMediaUrl(url);
                }}
                sx={{ cursor: 'pointer' }}
              >
                <ResponsiveCoverImage
                  src={selectedMediaUrl || coverUrl}
                  alt={post.entityData?.title || 'Post cover'}
                  widthPercent={75}
                  fixedHeight={270}
                  sx={{ mb: 1 }}
                />
              </Box>
            )}
            {hasMediaStrip && (
              <Box sx={{ mb: 2, display: 'flex', gap: 1, overflowX: 'auto' }}>
                {postMedia.map((url, idx) => {
                  if (isVideoUrl(url)) {
                    return (
                      <Box
                        key={`post-video-${idx}`}
                        sx={{
                          position: 'relative',
                          width: 320,
                          minWidth: 320,
                          height: 180,
                          borderRadius: 1,
                          overflow: 'hidden',
                          bgcolor: 'grey.200',
                          flexShrink: 0,
                          cursor: 'pointer',
                        }}
                        onClick={() => {
                          setSelectedMediaUrl(url);
                        }}
                      >
                        <video
                          src={url}
                          controls
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Box>
                    );
                  }
                  return (
                    <Box
                      key={`post-image-${idx}`}
                      sx={{
                        width: 320,
                        minWidth: 320,
                        height: 180,
                        borderRadius: 1,
                        overflow: 'hidden',
                        bgcolor: 'grey.200',
                        flexShrink: 0,
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        setSelectedMediaUrl(url);
                      }}
                    >
                      <img
                        src={url}
                        alt={`post-media-${idx}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </Box>
                  );
                })}
              </Box>
            )}

<Typography variant="h5" gutterBottom>
            {renderContentWithMentions({
              text: locale === 'fa' ? (post.content_fa || post.content_en || post.content || '') : (post.content || post.content_en || post.content_fa || ''),
              entities,
              users,
              onEntityClick: (entity) => {
                if (entity.type === 'project') navigate(`/projects/${entity.id}`);
                else if (entity.type === 'activity') navigate(`/activities/${entity.id}`);
                else if (entity.type === 'resource') navigate(`/resources/${entity.id}`);
              },
              onUserClick: (user) => navigate(`/users/${user.id}`),
            })}
            </Typography>

            {post.location && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <LocationIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                <Typography variant="body2" color="text.secondary">
                  {typeof post.location === 'string' ? post.location : post.location.name || post.location.address || ''}
                </Typography>
              </Box>
            )}

            {post.tags && post.tags.length > 0 && (
              <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                {post.tags.map((tag) => (
                  <Chip key={tag} label={`#${tag}`} size="small" />
                ))}
              </Box>
            )}

            <Divider sx={{ my: 2 }} />

            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
              <Tooltip title={t('like')}>
                <IconButton onClick={handleLike} color={isLiked ? 'error' : 'default'}>
                  {isLiked ? <LikeIcon color="error" /> : <LikeBorderIcon />}
                </IconButton>
              </Tooltip>
              <Typography variant="body2" color="text.secondary">
                {post.likes}
              </Typography>

              <Tooltip title={t('comments')}>
                <IconButton>
                  <CommentIcon />
                </IconButton>
              </Tooltip>
              <Typography variant="body2" color="text.secondary">
                {post.comments}
              </Typography>

<Tooltip title={t('share')}>
                <IconButton onClick={handleShareUserOpen} disabled={isShared}>
                  <ShareIcon />
                </IconButton>
              </Tooltip>
              <Typography variant="body2" color="text.secondary">
                {sharesCount}
              </Typography>

              {canManagePost() && (
                <Tooltip title={post.pinned ? t('post_card_unpin') : t('post_card_pin')} disableInteractive>
                  <IconButton onClick={handlePin} sx={{ color: post.pinned ? 'primary.main' : 'default' }}>
                    <PushPinIcon sx={{ transform: post.pinned ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
                  </IconButton>
                </Tooltip>
              )}

              <Tooltip title={t('bookmark')} disableInteractive>
                <IconButton onClick={handleBookmark} sx={{ color: isBookmarked ? 'error.main' : 'default' }}>
                  {isBookmarked ? <BookmarkIcon /> : <BookmarkBorderIcon />}
                </IconButton>
              </Tooltip>
            </Box>
          </CardContent>
        </Card>

        {computedCanViewHistory && post && (
          <Card sx={{ mt: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: isHistoryExpanded ? 2 : 0 }}>
                <Button
                  startIcon={<HistoryIcon />}
                  onClick={() => setIsHistoryExpanded((prev) => !prev)}
                  variant="text"
                >
                  {t('post_details_history') || 'History'}
                </Button>
                {isHistoryExpanded && (
                  <IconButton size="small" onClick={() => { setIsHistoryExpanded(false); setHistoryLimit(5); }}>
                    {isHistoryExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </IconButton>
                )}
              </Box>

              {isHistoryExpanded && (
                <Box sx={{ mt: 2 }}>
                  {isLoadingHistory ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                      <CircularProgress size={24} />
                    </Box>
                  ) : versions.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      {t('post_details_no_history') || 'No history available'}
                    </Typography>
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {(historyLimit ? versions.slice(0, historyLimit) : versions).map((version: any) => (
                        <Box
                          key={version.id || version.version}
                          sx={{
                            p: 1.5,
                            borderRadius: 1,
                            bgcolor: theme.palette.background.paper,
                            border: `1px solid ${theme.palette.divider}`,
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                            <Typography variant="caption" color="text.secondary">
                              {t('post_details_version') || 'Version'} {version.version}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatDistanceToNow(new Date(version.created_at), { addSuffix: true, locale: (i18n.language?.startsWith('fa')) ? faIR : undefined })}
                            </Typography>
                          </Box>
                          <Typography variant="body2">
                            {locale === 'fa' ? (version.content_fa || version.content_en || version.content || '(no content)') : (version.content || version.content_en || version.content_fa || '(no content)')}
                          </Typography>
                          {version.change_type && (
                            <Chip
                              size="small"
                              label={t(`post_details_change_${version.change_type}`) || version.change_type}
                              sx={{ mt: 1 }}
                              variant="outlined"
                            />
                          )}
                        </Box>
                      ))}
                      {versions.length > 5 && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
                          <Button size="small" onClick={() => setHistoryLimit((prev) => (prev === 5 ? versions.length : 5))}>
                            {historyLimit === 5 ? t('showMore') || 'Show more' : t('showLess') || 'Show less'}
                          </Button>
                        </Box>
                      )}
                    </Box>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>
        )}

        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>{t('post_details_comments')}</Typography>
            <EntityComments entityType="post" entityId={post.id} currentUser={user} onCommentAdded={() => setPost(p => p ? { ...p, comments: p.comments + 1 } : p)} onCommentDeleted={() => setPost(p => p ? { ...p, comments: Math.max(0, p.comments - 1) } : p)} />
          </CardContent>
        </Card>

        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
          {canEdit && (
              <MenuItem onClick={handleEditClick}>
                <EditRoundedIcon fontSize="small" sx={{ mr: 1 }} />
                {t('post_card_edit')}
              </MenuItem>
          )}
          {canDelete && (
              <MenuItem onClick={() => setDeleteOpen(true)} sx={{ color: 'error.main' }}>
                <DeleteRoundedIcon fontSize="small" sx={{ mr: 1 }} />
                {t('post_card_delete')}
              </MenuItem>
          )}
        </Menu>

        <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth scroll="paper">
          <DialogTitle>{t('post_card_delete')}</DialogTitle>
          <DialogContent>
            <Typography>{t('deletePostConfirm') || 'Are you sure you want to delete this post?'}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteOpen(false)} disabled={deleteLoading}>
              {t('cancel')}
            </Button>
            <Button onClick={handleDelete} variant="contained" color="error" disabled={deleteLoading}>
              {deleteLoading ? t('deleting') : t('delete')}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog open={shareOpen} onClose={() => setShareOpen(false)}>
          <DialogTitle>{t('post_details_share_post')}</DialogTitle>
          <DialogContent>
            <Button onClick={() => handleShare('copy')} sx={{ mb: 1 }}>{t('post_details_copy_link')}</Button>
            <br />
            <Button onClick={handleShareUserOpen} variant="outlined" startIcon={<PersonRoundedIcon />}>
              {t('share_with_user')}
            </Button>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setShareOpen(false)}>{t('post_details_close')}</Button>
          </DialogActions>
        </Dialog>

<Dialog open={shareUserOpen} onClose={handleShareUserClose} maxWidth="xs" fullWidth>
          <DialogTitle>{t('share_with_user_title')}</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t('select_user_to_share')}
            </Typography>
            {alreadySharedUsers.length > 0 && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  {t('already_shared_users_title')}:
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {alreadySharedUsers.map((u: any, idx: number) => (
                    <Chip
                      key={idx}
                      size="small"
                      label={getUserDisplayName({ ...u, id: undefined }, '') || u.target_user_email || 'Unknown'}
                    />
                  ))}
                </Box>
              </Box>
            )}
            {shareUserError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {shareUserError}
              </Alert>
            )}
             <EntityAutocomplete
               entityType="user"
               onSelect={(user) => {
                 if (user?.id || user?.email || user?.username) {
                   handleShareWithUser(user);
                 }
               }}
               onValueChange={() => {}}
               inputName="no-autofill-share-user"
               placeholder={t('search_users') || 'ManageSearchRounded users'}
               showAllOnFocus={true}
               allowCreate={true}
               allUsers={shareUserOptions}
               createEndpoint="/users/create-placeholder"
               createPayload={{ role: 'user', entityType: t('post'), roleLabel: t('viewer') }}
             />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleShareUserClose}>{t('cancel')}</Button>
          </DialogActions>
        </Dialog>

        <Dialog
          open={Boolean(selectedMediaUrl)}
          onClose={() => setSelectedMediaUrl('')}
          maxWidth={false}
          fullWidth
          PaperProps={{ sx: { bgcolor: 'rgba(0,0,0,0.9)', color: 'white', maxWidth: '95vw', maxHeight: '95vh' } }}
        >
          <IconButton
            onClick={() => setSelectedMediaUrl('')}
            sx={{ position: 'absolute', right: 8, top: 8, color: 'white' }}
          >
            <CloseRoundedIcon />
          </IconButton>
          {selectedMediaUrl && (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '80vh', p: 2 }}>
              {isVideoUrl(selectedMediaUrl) ? (
                <video
                  src={selectedMediaUrl}
                  controls
                  style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain' }}
                />
              ) : (
                <img
                  src={selectedMediaUrl}
                  alt="Post media"
                  style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain' }}
                />
              )}
            </Box>
          )}
        </Dialog>
      </Box>
    </Container>
  );
};

export default PostDetails;


