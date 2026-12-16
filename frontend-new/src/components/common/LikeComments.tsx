import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ThumbUp, ChatBubbleOutline, Send } from '@mui/icons-material';
import {
  IconButton,
  Typography,
  Box,
  Tooltip,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText, CircularProgress,
  Alert,
} from '@mui/material';
import { formatNumber } from '@/utils/number';
import { useUserStore } from '../../features/users/store/user.store';
import { useAuth } from '../../features/auth/context/AuthContext';
import { toDisplayDate } from '../../utils/date';

interface LikeCommentsProps {
  likes: number;
  comments: number;
  isLiked?: boolean;
  onLike?: () => void | Promise<void>;
  onComment?: (text: string, parentId?: string | null) => void | Promise<void>;
  onLoadComments?: () => Promise<any[]>;
  showComments?: boolean;
  entityType?: string;
  entityId?: string;
}

const LikeComments: React.FC<LikeCommentsProps> = ({
  likes,
  comments,
  isLiked = false,
  onLike,
  onComment,
  onLoadComments,
  showComments = true,
}) => {
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentList, setCommentList] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const { settings } = useUserStore();
  const { isGuest } = useAuth();
  const { t } = useTranslation();

  const handleSubmitComment = async () => {
    if (!commentText.trim() || !onComment) return;
    setSubmitting(true);
    setCommentError(null);
    try {
      await onComment(commentText.trim(), null);
      setCommentText('');
      if (onLoadComments) {
        const updated = await onLoadComments();
        setCommentList(Array.isArray(updated) ? updated : []);
      }
    } catch (err: any) {
      setCommentError(err?.message || t('failed_to_post_comment'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {onLike && (
          <Tooltip title={isLiked ? t('like_unlike') : t('like_like')}>
            <IconButton
              size="small"
              onClick={onLike}
              color={isLiked ? 'primary' : 'default'}
              sx={{ p: 0.5 }}
            >
              <ThumbUp fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        <Typography variant="body2" color="text.secondary">
          {formatNumber(likes)} {likes === 1 ? t('like_singular') || 'لایک' : t('like_plural') || 'لایک‌ها'}
        </Typography>
        {showComments && (
          <>
            <ChatBubbleOutline fontSize="small" color="action" sx={{ ml: 1 }} />
            <Typography variant="body2" color="text.secondary">
              {formatNumber(comments)} {comments === 1 ? t('comment_singular') || 'نظر' : t('comment_plural') || 'نظرات'}
            </Typography>
          </>
        )}
      </Box>

      {showComments && (
        <Box sx={{ mt: 1 }}>
          {commentError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {commentError}
            </Alert>
          )}
          {onLoadComments && (
            <Button
              size="small"
              variant="text"
               onClick={async () => {
                 setLoadingComments(true);
                 try {
                   const data = await onLoadComments();
                   setCommentList(Array.isArray(data) ? data : []);
                 } catch (err: any) {
                    let errorMessage = t('comments_failed_to_load') || 'بارگذاری نظرات ناموفق بود';
                   if (err?.message) {
                     errorMessage = err.message;
                   } else if (err?.response?.data?.message) {
                     errorMessage = err.response.data.message;
                   } else if (err?.response?.data?.error) {
                     errorMessage = err.response.data.error;
                   }
                   setCommentError(errorMessage);
                 } finally {
                   setLoadingComments(false);
                 }
               }}
            >
              {loadingComments ? <CircularProgress size={14} /> : t('load_comments')}
            </Button>
          )}

          {commentList.length > 0 && (
            <List dense sx={{ mt: 1, bgcolor: 'background.paper', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
              {commentList.map((c, idx) => (
                <ListItem key={c.id || idx} sx={{ py: 0.5 }}>
                  <ListItemText
                     primary={c.text || c.comment || c.content || t('comment_label')}
                    secondary={c.createdAt || c.date ? toDisplayDate(c.createdAt || c.date, settings?.dateFormat) : ''}
                  />
                </ListItem>
              ))}
            </List>
          )}

          {!isGuest && onComment && (
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <TextField
                size="small"
                placeholder={t('write_comment_placeholder')}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmitComment();
                  }
                }}
                sx={{ flexGrow: 1 }}
              />
              <IconButton
                size="small"
                color="primary"
                onClick={handleSubmitComment}
                disabled={submitting || !commentText.trim()}
              >
                {submitting ? <CircularProgress size={18} /> : <Send fontSize="small" />}
              </IconButton>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default LikeComments;


