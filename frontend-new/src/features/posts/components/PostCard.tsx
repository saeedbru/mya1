import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  IconButton,
  Typography,
  Box,
  Chip,
  Tooltip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Autocomplete,
  TextField as MuiTextField,
  CircularProgress,
  Alert,
  Avatar,
} from '@mui/material';
import {
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  ChatBubbleOutline as CommentIcon,
  Share as ShareIcon,
  BookmarkBorder as BookmarkBorderIcon,
  Bookmark as BookmarkIcon,
  EditRounded as EditRoundedIcon,
  PushPin as PushPinIcon,
  PersonAdd as PersonAddIcon,
  History as HistoryIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import postService from '../services/post.service';
import { messagingService } from '../../messaging/services/messaging.service';
import { usePostStore } from '../store/post.store';
import { Post } from '../types/post.types';
import { useTranslation } from 'react-i18next';
import { formatRelativeToNow } from '../../../utils/date';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/context/AuthContext';
import EntityComments from '../../../components/common/EntityComments';
import UserAvatar from '../../../components/common/UserAvatar';
import userService from '../../../features/users/services/user.service';
import renderContentWithMentions, { type EntityLink } from '../../../utils/contentLinks';
import { useAllUsers } from '../../../utils/userLinks';
import { useEntityName } from '../../../utils/entityName';
import { normalizeAvatarUrl } from '@/utils/api';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { useI18n } from '../../../contexts/I18nProvider';
import { getPostMedia, getPostCoverImage, isVideoUrl } from '../utils/postMedia';
import { getUserDisplayName } from '../../../utils/userDisplayName';

interface PostCardProps {
  post: Post;
  onClick?: () => void;
  onBookmarkChange?: (postId: string, bookmarked: boolean) => void;
  onPinChange?: (postId: string, pinned: boolean) => void;
  onEdit?: (post: Post) => void;
  full?: boolean;
  highlight?: boolean;
}

const PostCard: React.FC<PostCardProps> = ({ post, onClick, onBookmarkChange, onEdit, onPinChange, full, highlight }) => {
  const { user, isGuest } = useAuth();
  const { updatePost } = usePostStore();
  const { t } = useTranslation();
  const { locale } = useI18n();
  const navigate = useNavigate();
  const resourceName = useEntityName(post.entityType, post.entityId, !!(post.projectName || post.activityName || post.entityData?.title || post.entityData?.name || post.entityData?.servicename));
  const users = useAllUsers();
  const contentEntityName = ((post.content || post.content_en || post.content_fa || '').match(/^:([^:]+):\s/) || (post.content || post.content_en || post.content_fa || '').match(/^([^:]+):\s/))?.[1].trim() || '';
  const entityName = post.projectName || post.activityName || resourceName || post.entityData?.title || post.entityData?.name || post.entityData?.servicename || contentEntityName || '';
  const entities: EntityLink[] = [];
  if (post.projectName && post.projectId) {
    entities.push({ name: post.projectName, type: 'project', id: post.projectId });
  }
  if (post.activityName && post.activityId) {
    entities.push({ name: post.activityName, type: 'activity', id: post.activityId });
  }
  if (post.entityType && post.entityId && entityName && (post.entityType === 'project' || post.entityType === 'activity' || post.entityType === 'resource')) {
    entities.push({ name: entityName, type: post.entityType as 'project' | 'activity' | 'resource', id: post.entityId });
  }

  const [liked, setLiked] = useState(post.isLiked);
  const [bookmarked, setBookmarked] = useState(post.isBookmarked);
  const [likesCount, setLikesCount] = useState(post.likes || 0);
  const [isLiking, setIsLiking] = useState(false);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [sharesCount, setSharesCount] = useState(post.shares || 0);
  const [isShared, setIsShared] = useState(false);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    setLiked(post.isLiked);
  }, [post.id, post.isLiked]);

  useEffect(() => {
    setBookmarked(post.isBookmarked);
  }, [post.id, post.isBookmarked]);

  useEffect(() => {
    setLikesCount(post.likes || 0);
  }, [post.id, post.likes]);

  useEffect(() => {
    setSharesCount(post.shares || 0);
  }, [post.id, post.shares]);

  const [shareUserOpen, setShareUserOpen] = useState(false);
  const [shareUserOptions, setShareUserOptions] = useState<any[]>([]);
  const shareSearchRequestId = useRef(0);
  const [selectedShareUsers, setSelectedShareUsers] = useState<any[]>([]);
  const [shareUserLoading, setShareUserLoading] = useState(false);
  const [shareUserError, setShareUserError] = useState('');
  const [alreadySharedUsers, setAlreadySharedUsers] = useState<any[]>([]);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState<string>('');
  const [versions, setVersions] = useState<any[]>([]);
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(5);

  const canManagePost = () => {
    if (!user || !post) return false;
    const isAuthor = user.id === post.authorId;
    const isAdmin = (user.role || '').toLowerCase() === 'admin';
    return isAuthor || isAdmin;
  };

  const canEditThisPost = () => {
    if (!user || !post) return false;
    if (typeof post.canEdit === 'boolean') return post.canEdit;
    if (post.entityId && post.entityType) return false;
    return user.id === post.authorId || (user.role || '').toLowerCase() === 'admin';
  };

  const handleEntityMediaClick = (url: string) => {
    setSelectedMediaUrl(url);
  };

  const handleShareUserOpen = async () => {
    setShareUserOpen(true);
    setShareUserOptions([]);
    setSelectedShareUsers([]);
    setShareUserError('');
    setAlreadySharedUsers([]);
    try {
      const recipients = await postService.getShareRecipients(post.id);
      setAlreadySharedUsers(Array.isArray(recipients) ? recipients : []);
    } catch (err) {
      console.error('Failed to load share recipients:', err);
    }
  };

  const handleEditClick = () => {
    if (!canEditThisPost()) return;
    if (onEdit) {
      onEdit(post);
      return;
    }
    navigate(`/posts/${post.id}/edit`);
  };

  const handlePin = async () => {
    try {
      if (post.pinned) {
        await postService.unpinPost(post.id);
        updatePost(post.id, { pinned: false });
        onPinChange?.(post.id, false);
      } else {
        await postService.pinPost(post.id);
        updatePost(post.id, { pinned: true });
        onPinChange?.(post.id, true);
      }
    } catch (error) {
      console.error('Failed to pin post:', error);
    }
  };

  const handleShareUserClose = () => {
    setShareUserOpen(false);
    setShareUserOptions([]);
    setSelectedShareUsers([]);
    setShareUserError('');
    setAlreadySharedUsers([]);
    setIsShared(false);
  };

  const handleShareUserSearch = async (query: string) => {
    const requestId = ++shareSearchRequestId.current;
    if (!query.trim()) {
      setShareUserOptions([]);
      setShareUserLoading(false);
      return;
    }
    setShareUserLoading(true);
    try {
      const results = await userService.searchUsers(query, 10, 0);
      if (requestId !== shareSearchRequestId.current) return;
      const users = Array.isArray(results) ? results : results?.data || results?.users || [];
      const sharedEmails = new Set(
        alreadySharedUsers.map((u: any) => (u.target_user_email || '').toLowerCase())
      );
      const filtered = users.filter((u: any) => {
        const email = (u.email || u.user_email || '').toLowerCase();
        return !sharedEmails.has(email);
      });
      if (filtered.length === 0) {
        setShareUserOptions([{ type: 'create', query }]);
      } else {
        setShareUserOptions(filtered);
      }
    } catch (err) {
      if (requestId === shareSearchRequestId.current) {
        console.error('Failed to search users:', err);
        setShareUserOptions([]);
      }
    } finally {
      if (requestId === shareSearchRequestId.current) setShareUserLoading(false);
    }
  };

  const handleShareWithUser = async (selectedUsers: any[]) => {
    if (!Array.isArray(selectedUsers) || selectedUsers.length === 0) return;
    const failed: string[] = [];
    for (const selectedUser of selectedUsers) {
      if (selectedUser.type === 'create') {
        try {
          const token = localStorage.getItem('access_token') || localStorage.getItem('token');
          const res = await fetch('/users/create-placeholder', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ username: selectedUser.query, role: 'user', entityType: t('post'), roleLabel: t('viewer') }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            failed.push(selectedUser.query);
            continue;
          }
          const created = data.data || data.item || data.user || data;
          const createdUser = created?.user || created;
          if (!createdUser?.id) {
            failed.push(selectedUser.query);
            continue;
          }
          const userEmail = createdUser.email || createdUser.username;
          if (!userEmail) {
            failed.push(selectedUser.query);
            continue;
          }
          await postService.sharePostWithUser(post.id, userEmail);
          // Also send the post as a chat message
          try {
            await messagingService.sharePostAsMessage(post, createdUser.id);
          } catch (msgErr) {
            console.error('Failed to send shared post as message:', msgErr);
          }
        } catch (error: any) {
          console.error('Failed to create and share post with user:', error);
          failed.push(selectedUser.query);
        }
        continue;
      }
      const userEmail = selectedUser.email || selectedUser.user_email || selectedUser.username;
      const userId = selectedUser.id;
      if (!userEmail) {
        failed.push(getUserDisplayName(selectedUser, 'Unknown'));
        continue;
      }
      try {
        await postService.sharePostWithUser(post.id, userEmail);
        // Also send the post as a chat message
        if (userId) {
          try {
            await messagingService.sharePostAsMessage(post, userId);
          } catch (msgErr) {
            console.error('Failed to send shared post as message:', msgErr);
          }
        }
      } catch (error: any) {
        console.error('Failed to share post with user:', error);
        const name = getUserDisplayName(selectedUser, '') || userEmail;
        if (error?.response?.status === 409 || String(error?.message || '').includes('duplicate')) {
          failed.push(t('post_already_shared_with', { name }));
        } else {
          failed.push(name);
        }
      }
    }
    if (failed.length > 0) {
      setShareUserError(failed.join(', '));
    } else {
      setIsShared(true);
      setSharesCount((c) => c + selectedUsers.length);
      handleShareUserClose();
    }
  };

  const handleLike = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isLiking) return;
    setIsLiking(true);
    const previousLiked = liked;
    const previousLikesCount = likesCount;
    try {
      if (liked) {
        setLiked(false);
        setLikesCount((c) => Math.max(0, c - 1));
        const response = await import('../services/post.service').then((m) => m.default.unlikePost(post.id));
        const apiLiked = response?.liked ?? false;
        const apiLikes = typeof response?.likes === 'number' ? response.likes : Math.max(0, previousLikesCount - 1);
        setLiked(apiLiked);
        setLikesCount(apiLikes);
      } else {
        setLiked(true);
        setLikesCount((c) => c + 1);
        const response = await import('../services/post.service').then((m) => m.default.likePost(post.id));
        const apiLiked = response?.liked ?? !previousLiked;
        const apiLikes = typeof response?.likes === 'number' ? response.likes : previousLikesCount + 1;
        setLiked(apiLiked);
        setLikesCount(apiLikes);
      }
    } catch (error) {
      console.error('Failed to like post:', error);
      setLiked(previousLiked);
      setLikesCount(previousLikesCount);
    } finally {
      setIsLiking(false);
    }
  };

  const handleBookmark = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (isBookmarking) return;
    setIsBookmarking(true);
    const previousBookmarked = bookmarked;
    try {
      if (bookmarked) {
        setBookmarked(false);
        await import('../services/post.service').then((m) => m.default.unbookmarkPost(post.id));
        onBookmarkChange?.(post.id, false);
      } else {
        setBookmarked(true);
        const response = await import('../services/post.service').then((m) => m.default.bookmarkPost(post.id));
        const apiBookmarked = response?.bookmarked ?? !previousBookmarked;
        setBookmarked(apiBookmarked);
        onBookmarkChange?.(post.id, apiBookmarked);
      }
    } catch (error) {
      console.error('Failed to bookmark post:', error);
      setBookmarked(previousBookmarked);
    } finally {
      setIsBookmarking(false);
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

  const handleHistoryToggle = () => {
    const next = !isHistoryExpanded;
    setIsHistoryExpanded(next);
    if (next) {
      loadVersions(post.id);
      setHistoryLimit(5);
    }
  };

  const contentText = locale === 'fa'
    ? (post.content_fa || post.content_en || post.content || '')
    : (post.content || post.content_en || post.content_fa || '');

  const postMedia = getPostMedia(post);
  const coverUrl = getPostCoverImage(post);
  const hasMediaStrip = postMedia.length > 0;
  // Show the cover separately only when it is NOT already the first item of
  // the media strip (e.g. an entity cover image that is not part of the
  // post's own media list). Otherwise the strip renders everything.
  const showCoverAlone = !!coverUrl && (!hasMediaStrip || postMedia[0] !== coverUrl);

  return (
    <Card
      sx={{
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: 3,
        },
        borderRadius: 1.5,
        overflow: 'hidden',
        border: highlight ? '2px solid' : 'none',
        borderColor: highlight ? 'primary.main' : 'transparent',
        boxShadow: highlight ? 3 : undefined,
        backgroundColor: highlight ? 'action.hover' : undefined,
      }}
      onClick={onClick}
    >
      {(showCoverAlone || hasMediaStrip) && (
        <Box
          sx={{ cursor: 'pointer', mt: '10px' }}
          onClick={(e) => {
            e.stopPropagation();
            const url = selectedMediaUrl || coverUrl;
            if (url) handleEntityMediaClick(url);
          }}
        >
          {showCoverAlone && (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <ResponsiveCoverImage
                src={selectedMediaUrl || coverUrl}
                alt={post.entityData?.title || 'Post cover'}
                loading="lazy"
                widthPercent={75}
                fixedHeight={270}
                sx={{ bgcolor: 'grey.200', border: '5px solid', borderColor: 'divider', borderRadius: 1 }}
              />
            </Box>
          )}

          {hasMediaStrip && (
            <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', px: 1, pb: 1, justifyContent: 'center' }}>
              {postMedia.map((url: string, idx: number) => {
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
                        border: '5px solid',
                        borderColor: 'divider',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMediaUrl(url);
                        handleEntityMediaClick(url);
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
                      border: '5px solid',
                      borderColor: 'divider',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedMediaUrl(url);
                      handleEntityMediaClick(url);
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
          </Box>
        )}

      <CardContent sx={{ p: 1.5, pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Box
            onClick={(e) => {
              e.stopPropagation();
              if (post.authorId) navigate(`/users/${post.authorId}`);
            }}
            sx={{ display: 'inline-flex', cursor: 'pointer' }}
          >
            <UserAvatar
              user={{
                name: post.authorName,
                username: post.authorUsername,
                avatarThumb: post.authorAvatarThumb,
                id: post.authorId,
                email: post.authorEmail,
              }}
              size={28}
            />
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
              <Typography
                variant="body2"
                sx={{ fontWeight: 600, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (post.authorId) navigate(`/users/${post.authorId}`);
                }}
              >
                {post.authorName || t('post_card_unknown')}
              </Typography>
              {post.pinned && (
                <Tooltip title={t('post_card_pinned') || 'Pinned'}>
                  <PushPinIcon sx={{ fontSize: 14, color: 'primary.main' }} />
                </Tooltip>
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1 }}>
              {[post.authorRole || post.authorUsername, post.createdAt ? formatRelativeToNow(post.createdAt) : ''].filter(Boolean).join(' · ')}
            </Typography>
          </Box>
          {canEditThisPost() && (
            <Tooltip title={t('post_card_edit')}>
              <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleEditClick(); }}>
                <EditRoundedIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        <Typography
          variant="body2"
          sx={{
            display: '-webkit-box',
            WebkitLineClamp: full ? 0 : 2,
            WebkitBoxOrient: 'vertical',
            overflow: full ? 'visible' : 'hidden',
            lineHeight: 1.4,
            whiteSpace: full ? 'pre-wrap' : 'normal',
          }}
        >
          {renderContentWithMentions({
            text: contentText,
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

        {post.tags && post.tags.length > 0 && (
          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 1 }}>
            {post.tags.slice(0, full ? post.tags.length : 3).map((tag) => (
              <Chip key={tag} label={`#${tag}`} size="small" sx={{ height: 22, fontSize: '0.7rem' }} />
            ))}
          </Box>
        )}
      </CardContent>

      <CardActions disableSpacing sx={{ px: 1, pb: 1, pt: 0, minHeight: 36 }}>
        <Tooltip title={t('like')}>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleLike(e); }} color={liked ? 'error' : 'default'} disabled={isLiking}>
            {isLiking ? <CircularProgress size={20} /> : liked ? <FavoriteIcon sx={{ fontSize: 20 }} /> : <FavoriteBorderIcon sx={{ fontSize: 20 }} />}
          </IconButton>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 24 }}>
          {likesCount}
        </Typography>
        <Tooltip title={t('comments')}>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); setShowComments((v) => !v); }}>
            <CommentIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 24 }}>
          {post.comments}
        </Typography>
        <Tooltip title={t('bookmark')} disableInteractive>
          <IconButton size="small" onClick={handleBookmark} sx={{ color: bookmarked ? 'error.main' : 'default' }} disabled={isBookmarking}>
            {isBookmarking ? <CircularProgress size={20} /> : bookmarked ? <BookmarkIcon sx={{ fontSize: 20 }} /> : <BookmarkBorderIcon sx={{ fontSize: 20 }} />}
          </IconButton>
        </Tooltip>

        {!isGuest && (
          <>
        <Tooltip title={t('share')}>
          <IconButton size="small" onClick={handleShareUserOpen} disabled={isShared}>
            <ShareIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 24 }}>
          {sharesCount}
        </Typography>
          </>
        )}

        {canManagePost() && (
          <Tooltip title={post.pinned ? t('post_card_unpin') : t('post_card_pin')} disableInteractive>
            <IconButton size="small" onClick={handlePin} sx={{ color: post.pinned ? 'primary.main' : 'default' }}>
              <PushPinIcon sx={{ fontSize: 20, transform: post.pinned ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
            </IconButton>
          </Tooltip>
        )}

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
            <Autocomplete
              multiple
              options={shareUserOptions}
              slotProps={{ paper: { sx: { maxWidth: 'calc(100vw - 32px)' } } }}
              value={selectedShareUsers}
              getOptionLabel={(option: any) => (option.type === 'create' ? t('add_user_from_search', { query: option.query }) : getUserDisplayName(option, '').trim())}
              filterOptions={(options) => options}
              loading={shareUserLoading}
              onInputChange={(_, value, reason) => {
                if (reason === 'input' || reason === 'clear') handleShareUserSearch(value);
              }}
              onChange={(_, value) => {
                const createOptions = value.filter((v: any) => v.type === 'create');
                const normalOptions = value.filter((v: any) => v.type !== 'create');
                if (createOptions.length > 0) {
                  handleShareWithUser([...normalOptions, ...createOptions]);
                } else {
                  setSelectedShareUsers(value || []);
                }
              }}
              renderOption={(props, option: any) => {
                if (option.type === 'create') {
                  return (
                    <li {...props} key="create-user-option">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.75, bgcolor: 'action.hover', borderLeft: 3, borderColor: 'primary.main', borderRadius: 1 }}>
                        <PersonAddIcon fontSize="small" />
                        <Typography>
                          {t('add_user_from_search', { query: option.query })}
                        </Typography>
                      </Box>
                    </li>
                  );
                }
                return (
                  <li {...props} key={option.id || option.email || option.username}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Avatar src={normalizeAvatarUrl(option.avatar || option.avatar_url || option.avatarUrl || option.avatarThumb, option.id)} sx={{ width: 24, height: 24 }}>
                        {(getUserDisplayName(option, 'U'))[0]}
                      </Avatar>
                      <Typography>{getUserDisplayName(option, 'Unknown')}</Typography>
                    </Box>
                  </li>
                );
              }}
              renderInput={(params) => (
                <MuiTextField
                  {...params}
                  label={t('search_users') || 'ManageSearchRounded users'}
                  variant="outlined"
                  fullWidth
                  autoComplete="off"
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {shareUserLoading ? <CircularProgress color="inherit" size={20} /> : null}
                        {params.InputProps.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleShareUserClose}>{t('cancel')}</Button>
            <Button onClick={() => handleShareWithUser(selectedShareUsers)} variant="contained">
              {t('share_with_user')}
            </Button>
          </DialogActions>
        </Dialog>
      </CardActions>

      {showComments && (
        <Box sx={{ px: 1.5, pb: 1.5 }}>
          <EntityComments entityType="post" entityId={post.id} currentUser={user} onCommentAdded={() => updatePost(post.id, { comments: (post.comments || 0) + 1 })} onCommentDeleted={() => updatePost(post.id, { comments: Math.max(0, (post.comments || 0) - 1) })} />
        </Box>
      )}

      {(full || isHistoryExpanded) && post.canViewHistory !== false && !isGuest && (
        <Box sx={{ px: 1.5, pb: 1.5, pt: 0 }}>
          <Divider sx={{ my: 1 }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: isHistoryExpanded ? 1 : 0 }}>
            <Button
              startIcon={<HistoryIcon />}
              onClick={handleHistoryToggle}
              variant="text"
              size="small"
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
            <Box sx={{ mt: 1 }}>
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
                        bgcolor: 'background.paper',
                        border: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          {t('post_details_version') || 'Version'} {version.version}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatRelativeToNow(version.created_at)}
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
        </Box>
      )}
    </Card>
  );
};

export default PostCard;
