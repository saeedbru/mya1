import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardActions, IconButton, Typography, Box, Chip, Tooltip, Menu, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions, Button, Autocomplete, TextField as MuiTextField, CircularProgress, Alert, Avatar } from '@mui/material';
import {
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  ChatBubbleOutline as CommentIcon,
  Share as ShareIcon,
  BookmarkBorder as BookmarkBorderIcon,
  Bookmark as BookmarkIcon,
  MoreVert as MoreVertIcon,
  PlayArrow as PlayIcon,
  EditRounded as EditRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  PushPin as PushPinIcon,
  PersonAdd as PersonAddIcon,
} from '@mui/icons-material';
import postService from '../services/post.service';
import { usePostStore } from '../store/post.store';
import { Post } from '../types/post.types';
import { useTranslation } from 'react-i18next';
import { formatRelativeToNow } from '../../../utils/date';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../features/auth/context/AuthContext';
import UserAvatar from '../../../components/common/UserAvatar';
import userService from '../../../features/users/services/user.service';
import renderContentWithMentions, { type EntityLink } from '../../../utils/contentLinks.tsx';
import { useAllUsers } from '../../../utils/userLinks';
import { useEntityName } from '../../../utils/entityName';
import { formatNumber } from '@/utils/number';
import { normalizeAvatarUrl } from '@/utils/api';
import ResponsiveCoverImage from '../../../components/common/ResponsiveCoverImage';
import { useI18n } from '../../../contexts/I18nProvider';
import { getPostMedia, getPostCoverImage, isVideoUrl } from '../utils/postMedia';
import { getUserDisplayName } from '../../../utils/userDisplayName';

interface MasonryPostCardProps {
  post: Post;
  onClick?: () => void;
  onBookmarkChange?: (postId: string, bookmarked: boolean) => void;
  onPinChange?: (postId: string, pinned: boolean) => void;
}

const MasonryPostCard: React.FC<MasonryPostCardProps> = ({ post, onClick, onBookmarkChange, onPinChange }) => {
  const { user } = useAuth();
  const { updatePost, removePost } = usePostStore();
  const { t } = useTranslation();
  const { locale } = useI18n();
  const navigate = useNavigate();
  const resourceName = useEntityName(post.entityType, post.entityId, !!(post.projectName || post.activityName || post.entityData?.title || post.entityData?.name || post.entityData?.servicename));
  const users = useAllUsers();
  const contentEntityName = ((post.content || '').match(/^:([^:]+):\s/) || (post.content || '').match(/^([^:]+):\s/))?.[1].trim() || '';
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
  const contentText = locale === 'fa'
    ? (post.content_fa || post.content_en || post.content || '')
    : (post.content || post.content_en || post.content_fa || '');
  const [liked, setLiked] = useState(post.isLiked);
  const [bookmarked, setBookmarked] = useState(post.isBookmarked);
  const [likesCount, setLikesCount] = useState(post.likes || 0);
  const [isLiking, setIsLiking] = useState(false);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [sharesCount, setSharesCount] = useState(post.shares || 0);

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
const [isShared, setIsShared] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [shareUserOpen, setShareUserOpen] = useState(false);
  const [shareUserOptions, setShareUserOptions] = useState<any[]>([]);
  const shareSearchRequestId = useRef(0);
  const [selectedShareUsers, setSelectedShareUsers] = useState<any[]>([]);
  const [shareUserLoading, setShareUserLoading] = useState(false);
  const [shareUserError, setShareUserError] = useState('');
  const [alreadySharedUsers, setAlreadySharedUsers] = useState<any[]>([]);
  const [selectedMediaUrl, setSelectedMediaUrl] = useState<string>('');

  const canManagePost = () => {
    if (!user || !post) return false;
    const isAuthor = user.id === post.authorId;
    const isAdmin = (user.role || '').toLowerCase() === 'admin';
    return isAuthor || isAdmin;
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEntityMediaClick = (url: string) => {
    setSelectedMediaUrl(url);
  };

  const postMedia = getPostMedia(post);
  const coverUrl = getPostCoverImage(post);
  const hasMediaStrip = postMedia.length > 0;
  // Show the cover separately only when it is NOT already the first item of
  // the media strip. Otherwise the strip renders everything (matches PostCard).
  const showCoverAlone = !!coverUrl && (!hasMediaStrip || postMedia[0] !== coverUrl);

  const handleShareUserOpen = async () => {
    handleMenuClose();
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
    navigate(`/posts/${post.id}/edit`);
    handleMenuClose();
  };

  const handleDeleteClick = () => {
    setDeleteOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    setDeleteLoading(true);
    try {
      await postService.deletePost(post.id);
      removePost(post.id);
    } catch (error) {
      console.error('Failed to delete post:', error);
    } finally {
      setDeleteLoading(false);
      setDeleteOpen(false);
    }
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
    handleMenuClose();
  };

  const handleShareUserClose = () => {
    setShareUserOpen(false);
    setShareUserOptions([]);
    setSelectedShareUsers([]);
    setShareUserError('');
    setAlreadySharedUsers([]);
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
        } catch (error: any) {
          console.error('Failed to create and share post with user:', error);
          failed.push(selectedUser.query);
        }
        continue;
      }
      const userEmail = selectedUser.email || selectedUser.user_email || selectedUser.username;
      if (!userEmail) {
        failed.push(getUserDisplayName(selectedUser, 'Unknown'));
        continue;
      }
      try {
        await postService.sharePostWithUser(post.id, userEmail);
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
      }}
      onClick={onClick}
    >
{(showCoverAlone || hasMediaStrip) && (
        <Box sx={{ cursor: 'pointer' }}>
          {showCoverAlone && (
            <Box
              onClick={(e) => {
                e.stopPropagation();
                if (coverUrl) handleEntityMediaClick(coverUrl);
              }}
            >
              <ResponsiveCoverImage
                src={selectedMediaUrl || coverUrl}
                alt={post.content?.slice(0, 50) || 'Post'}
                loading="lazy"
                widthPercent={75}
                fixedHeight={270}
                sx={{ bgcolor: 'grey.200' }}
              >
                {postMedia.filter((url: string) => isVideoUrl(url)).length > 0 && (
                  <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.5)', borderRadius: '50%', width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', pointerEvents: 'none' }}>
                    <PlayIcon sx={{ fontSize: 28 }} />
                  </Box>
                )}
                {post.likes > 0 && (
                  <Box sx={{ position: 'absolute', bottom: 8, left: 8, display: 'flex', alignItems: 'center', gap: 0.5, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', px: 1, py: 0.25, borderRadius: 1, pointerEvents: 'none' }}>
                    <FavoriteIcon color="error" sx={{ fontSize: 14 }} />
                    <Typography variant="caption" sx={{ color: 'white' }}>{formatNumber(post.likes)}</Typography>
                  </Box>
                )}
              </ResponsiveCoverImage>
            </Box>
          )}

          {hasMediaStrip && (
            <Box>
              {postMedia.length === 1 ? (
                <Box
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEntityMediaClick(postMedia[0]);
                  }}
                >
                  <ResponsiveCoverImage
                    src={selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : postMedia[0]}
                    alt={post.content?.slice(0, 50) || 'Post'}
                    loading="lazy"
                    widthPercent={75}
                    fixedHeight={270}
                    sx={{ bgcolor: 'grey.200' }}
                  >
                    {isVideoUrl(postMedia[0]) && (
                      <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.5)', borderRadius: '50%', width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', pointerEvents: 'none' }}>
                        <PlayIcon sx={{ fontSize: 28 }} />
                      </Box>
                    )}
                    {post.likes > 0 && (
                      <Box sx={{ position: 'absolute', bottom: 8, left: 8, display: 'flex', alignItems: 'center', gap: 0.5, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', px: 1, py: 0.25, borderRadius: 1, pointerEvents: 'none' }}>
                        <FavoriteIcon color="error" sx={{ fontSize: 14 }} />
                        <Typography variant="caption" sx={{ color: 'white' }}>{formatNumber(post.likes)}</Typography>
                      </Box>
                    )}
                  </ResponsiveCoverImage>
                </Box>
              ) : (
                <>
                  <Box
                    onClick={(e) => {
                      e.stopPropagation();
                      const url = selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : postMedia[0];
                      handleEntityMediaClick(url);
                    }}
                  >
                    <ResponsiveCoverImage
                      src={selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : postMedia[0]}
                      alt={post.content?.slice(0, 50) || 'Post'}
                      loading="lazy"
                      widthPercent={75}
                      fixedHeight={270}
                      sx={{ bgcolor: 'grey.200' }}
                    >
                      {isVideoUrl(selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : postMedia[0]) && (
                        <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', bgcolor: 'rgba(0,0,0,0.5)', borderRadius: '50%', width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', pointerEvents: 'none' }}>
                          <PlayIcon sx={{ fontSize: 28 }} />
                        </Box>
                      )}
                      {post.likes > 0 && (
                        <Box sx={{ position: 'absolute', bottom: 8, left: 8, display: 'flex', alignItems: 'center', gap: 0.5, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', px: 1, py: 0.25, borderRadius: 1, pointerEvents: 'none' }}>
                          <FavoriteIcon color="error" sx={{ fontSize: 14 }} />
                          <Typography variant="caption" sx={{ color: 'white' }}>{formatNumber(post.likes)}</Typography>
                        </Box>
                      )}
                    </ResponsiveCoverImage>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.75, overflowX: 'auto', px: 1, py: 1 }}>
                    {postMedia.map((url: string, idx: number) => {
                      const activeUrl = selectedMediaUrl && postMedia.includes(selectedMediaUrl) ? selectedMediaUrl : postMedia[0];
                      const active = activeUrl === url;
                      if (isVideoUrl(url)) {
                        return (
                          <Box
                            key={`post-video-${idx}`}
                            sx={{ position: 'relative', width: 72, minWidth: 72, height: 72, borderRadius: 1, overflow: 'hidden', bgcolor: 'grey.200', flexShrink: 0, cursor: 'pointer', border: '2px solid', borderColor: active ? 'primary.main' : 'divider' }}
                            onClick={(e) => { e.stopPropagation(); setSelectedMediaUrl(url); }}
                          >
                            <video src={url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(0,0,0,0.25)', color: 'white', pointerEvents: 'none' }}>
                              <PlayIcon sx={{ fontSize: 20 }} />
                            </Box>
                          </Box>
                        );
                      }
                      return (
                        <Box
                          key={`post-image-${idx}`}
                          sx={{ width: 72, minWidth: 72, height: 72, borderRadius: 1, overflow: 'hidden', bgcolor: 'grey.200', flexShrink: 0, cursor: 'pointer', border: '2px solid', borderColor: active ? 'primary.main' : 'divider' }}
                          onClick={(e) => { e.stopPropagation(); setSelectedMediaUrl(url); }}
                        >
                          <img src={url} alt={`post-media-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
                        </Box>
                      );
                    })}
                  </Box>
                </>
              )}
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
            <UserAvatar user={{
              name: post.authorName,
              username: post.authorUsername,
              avatarThumb: post.authorAvatarThumb,
              id: post.authorId,
              email: post.authorEmail,
            }} size={28} />
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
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
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1 }}>
              {post.createdAt ? formatRelativeToNow(post.createdAt) : ''}
            </Typography>
          </Box>
{canManagePost() && !post.entityId && !post.entityType && (
            <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleMenuClick(e); }}>
              <MoreVertIcon sx={{ fontSize: 18 }} />
            </IconButton>
          )}
        </Box>

        <Typography
          variant="body2"
          sx={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            lineHeight: 1.4,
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
            {post.tags.slice(0, 3).map((tag) => (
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
          {formatNumber(likesCount)}
        </Typography>
        <Tooltip title={t('comments')}>
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); }}>
            <CommentIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 24 }}>
          {formatNumber(post.comments)}
        </Typography>
        <Tooltip title={t('bookmark')} disableInteractive>
          <IconButton size="small" onClick={handleBookmark} sx={{ color: bookmarked ? 'error.main' : 'default' }} disabled={isBookmarking}>
            {isBookmarking ? <CircularProgress size={20} /> : bookmarked ? <BookmarkIcon sx={{ fontSize: 20 }} /> : <BookmarkBorderIcon sx={{ fontSize: 20 }} />}
          </IconButton>
        </Tooltip>

<Tooltip title={t('share')}>
          <IconButton size="small" onClick={handleShareUserOpen} disabled={isShared}>
            <ShareIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 24 }}>
          {formatNumber(sharesCount)}
        </Typography>

        {canManagePost() && (
          <Tooltip title={post.pinned ? t('post_card_unpin') : t('post_card_pin')} disableInteractive>
            <IconButton size="small" onClick={handlePin} sx={{ color: post.pinned ? 'primary.main' : 'default' }}>
              <PushPinIcon sx={{ fontSize: 20, transform: post.pinned ? 'rotate(45deg)' : 'none', transition: 'transform 0.2s' }} />
            </IconButton>
          </Tooltip>
        )}

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          {!post.entityId && !post.entityType && (
            <MenuItem onClick={handleEditClick}>
              <EditRoundedIcon fontSize="small" sx={{ mr: 1 }} />
              {t('post_card_edit')}
            </MenuItem>
          )}
          {post.canDelete && (
            <MenuItem onClick={handleDeleteClick} sx={{ color: 'error.main' }}>
              <DeleteRoundedIcon fontSize="small" sx={{ mr: 1 }} />
              {t('post_card_delete')}
            </MenuItem>
          )}
        </Menu>

        <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth>
          <DialogTitle>{t('post_card_delete')}</DialogTitle>
          <DialogContent>
            <Typography>{t('deletePostConfirm') || 'Are you sure you want to delete this post?'}</Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteOpen(false)} disabled={deleteLoading}>
              {t('cancel')}
            </Button>
            <Button onClick={handleDeleteConfirm} variant="contained" color="error" disabled={deleteLoading}>
              {deleteLoading ? t('deleting') : t('delete')}
            </Button>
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
    </Card>
  );
};

export default MasonryPostCard;

