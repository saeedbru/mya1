import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  IconButton,
  Typography,
  TextField,
  Avatar,
  Collapse,
  Divider,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  Favorite as LikeIcon,
  FavoriteBorder as LikeBorderIcon,
  Reply as ReplyIcon,
  Send as SendIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  DeleteRounded as DeleteRoundedIcon,
} from '@mui/icons-material';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useUserStore } from '../../features/users/store/user.store';
import { toDisplayDate } from '../../utils/date';
import { apiFetch } from '../../utils/api';
import renderContentWithMentions from '../../utils/contentLinks';
import { useAllUsers } from '../../utils/userLinks';
import { getUserDisplayName } from '../../utils/userDisplayName';

export interface UnifiedComment {
  id: string;
  comment: string;
  authorName: string;
  authorEmail?: string;
  authorId?: string;
  authorUsername?: string;
  authorRole?: string;
  authorAvatar?: string;
  authorAvatarThumb?: string;
  parentId?: string | null;
  likes: number;
  liked: boolean;
  likedBy?: string[];
  createdAt?: string;
  updatedAt?: string;
  replies?: UnifiedComment[];
}

export interface EntityCommentsProps {
  entityType: 'project' | 'activity' | 'resource' | 'post';
  entityId: string;
  currentUser?: { id?: string; email?: string; name?: string } | null;
  onCommentAdded?: () => void;
  onCommentDeleted?: () => void;
}

const toEntityBase = (entityType: EntityCommentsProps['entityType']) => {
  switch (entityType) {
    case 'project':
      return '/api/v1/projects';
    case 'activity':
      return '/api/v1/activities';
    case 'resource':
      return '/api/v1/resources';
    case 'post':
      return '/api/v1/posts';
  }
};

const normalizeComment = (raw: any, currentEmail: string): UnifiedComment => {
  const likedBy = Array.isArray(raw?.likedBy) ? raw.likedBy : [];
  const normalizedReplies = Array.isArray(raw?.replies)
    ? raw.replies.map((reply: any) => normalizeComment(reply, currentEmail))
    : [];
  return {
    id: String(raw?.id || ''),
    comment: raw?.comment || raw?.content || '',
    authorName: getUserDisplayName({
      displayName: raw?.displayName || raw?.display_name || raw?.authorName || raw?.author_name,
      username: raw?.username || raw?.authorUsername || raw?.author_username,
      email: raw?.authorEmail || raw?.user_email,
    }, 'User'),
    authorEmail: raw?.authorEmail || raw?.user_email || '',
    authorId: raw?.authorId || raw?.user_id || '',
    authorUsername: raw?.authorUsername || raw?.author_username || raw?.username || '',
    authorRole: raw?.authorRole || raw?.author_role || '',
    authorAvatar: raw?.authorAvatar || raw?.author_avatar || '',
    authorAvatarThumb: raw?.authorAvatarThumb || raw?.author_avatar_thumb || raw?.author_avatar || '',
    parentId: raw?.parentId || raw?.parent_id || null,
    likes: typeof raw?.likes === 'number' ? raw.likes : (typeof raw?.likes_count === 'number' ? raw.likes_count : 0),
    liked: likedBy.length > 0
      ? likedBy.some((email: string) => String(email || '').toLowerCase() === currentEmail)
      : !!raw?.isLiked,
    likedBy,
    createdAt: raw?.createdAt || raw?.created_at,
    updatedAt: raw?.updatedAt || raw?.updated_at,
replies: normalizedReplies,
  };
};

const EntityComments: React.FC<EntityCommentsProps> = ({ entityType, entityId, currentUser, onCommentAdded, onCommentDeleted }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isGuest } = useAuth();
  const { settings } = useUserStore();
  const resolvedUser = currentUser || user || null;
  const currentEmail = String(resolvedUser?.email || '').toLowerCase();
  const base = toEntityBase(entityType);
  const users = useAllUsers();

  const [comments, setComments] = useState<UnifiedComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await apiFetch(`${base}/${entityId}/comments`);
      if (!resp.ok) {
        let errorMessage = t('comments_failed_to_load') || 'بارگذاری نظرات ناموفق بود';
        try {
          const errorData = await resp.json();
          errorMessage = errorData?.message || errorData?.error || errorMessage;
        } catch {
          const text = await resp.text().catch(() => '');
          if (text) errorMessage = text;
        }
        throw new Error(`[${resp.status}] ${errorMessage}`);
      }
      const data = await resp.json();
      let raw: any[] = [];
      if (Array.isArray(data)) raw = data;
      else if (Array.isArray(data?.data)) raw = data.data;
      else if (Array.isArray(data?.comments)) raw = data.comments;
      else raw = [];

      const normalized = raw.map((item) => normalizeComment(item, currentEmail));
      setComments(normalized);
    } catch (err: any) {
      setError(err?.message || t('comments_failed_to_load') || 'بارگذاری نظرات ناموفق بود');
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [base, entityId, currentEmail, t]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  const handleAddComment = async (text: string, parentId?: string | null) => {
    if (!text.trim() || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const commentUrl = entityType === 'post'
        ? `${base}/${entityId}/comments`
        : `${base}/${entityId}/comment`;
      const body = entityType === 'post'
        ? { content: text.trim(), parent_id: parentId || null }
        : { comment: text.trim(), parent_id: parentId || null };

      const resp = await apiFetch(commentUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const textBody = await resp.text().catch(() => '');
        throw new Error(textBody || t('comments_failed_to_post') || 'ارسال نظر ناموفق بود');
      }
      onCommentAdded?.();
      await loadComments();
      if (!parentId) {
        setCommentText('');
      }
    } catch (err: any) {
      setError(err?.message || t('comments_failed_to_post') || 'ارسال نظر ناموفق بود');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    await handleAddComment(replyText, parentId);
    setReplyText('');
    setReplyTo(null);
  };

  const handleCommentLike = async (commentId: string, likedState: boolean) => {
    try {
      const resp = await apiFetch(`/api/v1/comments/${commentId}/like`, {
        method: likedState ? 'DELETE' : 'POST',
      });
      if (resp.ok) {
        await loadComments();
      }
    } catch {
      // ignore like error
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const deleteUrl = `${base}/${entityId}/comments/${commentId}`;
      const resp = await apiFetch(deleteUrl, {
        method: 'DELETE',
      });
      if (resp.ok) {
        onCommentDeleted?.();
        await loadComments();
      }
    } catch {
      // ignore delete error
    }
  };

  const toggleExpand = (commentId: string) => {
    setExpandedComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const renderComment = (comment: UnifiedComment, depth = 0) => {
    const hasReplies = comment.replies && comment.replies.length > 0;
    const isExpanded = expandedComments.has(comment.id);
    const isOwner = !!comment.authorEmail && String(comment.authorEmail).toLowerCase() === currentEmail;

    return (
      <Box
        key={comment.id}
        sx={{
          mb: 1.5,
          ...(depth > 0
            ? {
                ml: 6,
                borderLeft: '2px solid',
                borderColor: 'divider',
                pl: 1,
              }
            : {}),
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <Box
            onClick={(e) => {
              e.stopPropagation();
              if (comment.authorId) navigate(`/users/${comment.authorId}`);
            }}
            sx={{ display: 'inline-flex', cursor: 'pointer' }}
          >
            <Avatar
              sx={{ width: 28, height: 28, fontSize: '12px', bgcolor: 'primary.main' }}
              src={comment.authorAvatar || comment.authorAvatarThumb || ''}
            >
              {(comment.authorName || 'U').charAt(0).toUpperCase()}
            </Avatar>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
              <Typography
                variant="subtitle2"
                sx={{ fontSize: '13px', textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (comment.authorId) navigate(`/users/${comment.authorId}`);
                }}
              >
                {comment.authorName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {comment.createdAt ? toDisplayDate(comment.createdAt, settings?.dateFormat) : ''}
              </Typography>
              {isOwner && (
                <IconButton size="small" onClick={() => handleDeleteComment(comment.id)} sx={{ ml: 'auto', minWidth: 'auto', p: 0 }}>
                  <DeleteRoundedIcon sx={{ fontSize: 16 }} />
                </IconButton>
              )}
            </Box>
            <Typography variant="body2" sx={{ mt: 0.25, wordBreak: 'break-word' }}>
              {renderContentWithMentions({
                text: comment.comment,
                users,
                onUserClick: (user) => navigate(`/users/${user.id}`),
              })}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
              <IconButton
                size="small"
                onClick={() => handleCommentLike(comment.id, !!comment.liked)}
                color={comment.liked ? 'error' : 'default'}
              >
                {comment.liked ? <LikeIcon sx={{ fontSize: 16, color: 'error.main' }} /> : <LikeBorderIcon sx={{ fontSize: 16 }} />}
              </IconButton>
              <Typography variant="caption" color="text.secondary">
                {comment.likes ?? 0}
              </Typography>
              {!isGuest && (
              <Button
                size="small"
                startIcon={<ReplyIcon />}
                onClick={() => setReplyTo(comment.id)}
                sx={{ minWidth: 'auto', p: 0, ml: 1 }}
              >
                <ReplyIcon sx={{ fontSize: 16 }} />
              </Button>
              )}
              {hasReplies && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    {comment.replies?.length || 0}
                  </Typography>
                  <IconButton size="small" onClick={() => toggleExpand(comment.id)}>
                    {isExpanded ? <ExpandLessIcon sx={{ fontSize: 16 }} /> : <ExpandMoreIcon sx={{ fontSize: 16 }} />}
                  </IconButton>
                </Box>
              )}
            </Box>
            {!isGuest && replyTo === comment.id && (
              <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, alignItems: 'center' }}>
                <TextField
                  size="small"
                  placeholder={t('comment_reply_placeholder') || 'Write a reply...'}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleReply(comment.id);
                  }}
                  sx={{ flex: 1 }}
                />
                <IconButton size="small" color="primary" onClick={() => handleReply(comment.id)} disabled={!replyText.trim()}>
                  <SendIcon sx={{ fontSize: 18 }} />
                </IconButton>
                <IconButton size="small" onClick={() => { setReplyTo(null); setReplyText(''); }}>
                  <DeleteRoundedIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </Box>
            )}
          </Box>
        </Box>
        {hasReplies && (
          <Collapse in={isExpanded}>
            <Box sx={{ mt: 0.5 }}>
              {comment.replies?.map((reply) => renderComment(reply, depth + 1))}
            </Box>
          </Collapse>
        )}
      </Box>
    );
  };

   return (
     <Box>
       {error && (
         <Alert severity="error" sx={{ mb: 2 }}>
           {error}
         </Alert>
       )}
       <Divider sx={{ mb: 1 }} />
       {loading ? (
         <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
           <CircularProgress />
         </Box>
       ) : (
         <Box>
           {comments.length === 0 ? (
             <Typography variant="body2" color="text.secondary">
               {t('no_comments_yet') || 'No comments yet.'}
             </Typography>
           ) : (
             comments.map((comment) => renderComment(comment))
           )}
         </Box>
       )}
        {!isGuest && (
        <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
          <Avatar sx={{ width: 32, height: 32, fontSize: '14px', bgcolor: 'primary.main' }}>
            {(getUserDisplayName(resolvedUser, 'U')).charAt(0).toUpperCase()}
          </Avatar>
          <Box sx={{ display: 'flex', gap: 0.5, flex: 1, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder={t('comment_placeholder') || 'Write a comment...'}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAddComment(commentText, null);
                }
              }}
              sx={{ flex: 1 }}
            />
            <IconButton
              size="small"
              color="primary"
              onClick={() => handleAddComment(commentText, null)}
              disabled={!commentText.trim() || submitting}
            >
              {submitting ? <CircularProgress size={18} /> : <SendIcon sx={{ fontSize: 18 }} />}
            </IconButton>
          </Box>
        </Box>
        )}
     </Box>
   );
};

export default EntityComments;

