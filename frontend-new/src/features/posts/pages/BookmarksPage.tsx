import React, { useState, useEffect, useTransition } from 'react';
import {
  Box,
  Container,
  Typography,
  CircularProgress,
  Alert,
  Button,
  Paper,
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import postService from '../services/post.service';
import { usePostStore } from '../store/post.store';
import PostCard from '../components/PostCard';
import ErrorBoundary from '../../home/components/ErrorBoundary';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { Post } from '../types/post.types';

const BookmarksPage: React.FC = () => {
  const navigate = useNavigate();
  const [, startTransition] = useTransition();
  const { user } = useAuth();
  const { setCurrentPost } = usePostStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [bookmarkedPosts, setBookmarkedPosts] = useState<Post[]>([]);
  const { t } = useTranslation();

  const loadBookmarks = async () => {
    startTransition(() => {
      setIsLoading(true);
      setErrorState('');
      setBookmarkedPosts([]);
    });

    try {
      const bookmarks = await postService.getBookmarks();
      const postBookmarks = (bookmarks || []).filter((b: any) => b.entity_type === 'post');
      
      if (postBookmarks.length === 0) {
        startTransition(() => {
          setBookmarkedPosts([]);
        });
        return;
      }

      const posts = await Promise.all(
        postBookmarks.map(async (bookmark: any) => {
          try {
            const post = await postService.getPost(bookmark.entity_id);
            return post;
          } catch {
            return null;
          }
        })
      );

      const validPosts = posts.filter((p): p is Post => p !== null);
      startTransition(() => {
        setBookmarkedPosts(validPosts);
      });
    } catch (err: any) {
      startTransition(() => {
        setErrorState(err.message || 'Failed to load bookmarks');
      });
    } finally {
      startTransition(() => {
        setIsLoading(false);
      });
    }
  };

  useEffect(() => {
    loadBookmarks();
  }, [user?.id]);

  const handleRefresh = () => {
    loadBookmarks();
  };

  const handlePostClick = (post: Post, index: number) => {
    setCurrentPost(post);
    navigate(`/posts/${post.id}`, { state: { posts: bookmarkedPosts, currentIndex: index } });
  };

  if (isLoading && bookmarkedPosts.length === 0) {
    return (
      <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 6, sm: 8 } }}>
          <CircularProgress aria-label={t('feed_refresh') || 'Refresh'} />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: { xs: 2, sm: 3 }, gap: { xs: 1.5, sm: 2 } }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('bookmarks_title') || 'Bookmarks'}
          </Typography>
          <Box sx={{ display: 'flex', gap: { xs: 1, sm: 2 }, flexDirection: { xs: 'column', sm: 'row' } }}>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={isLoading}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
              aria-label={t('feed_refresh') || 'Refresh'}
              size="medium"
            >
              {t('feed_refresh') || 'Refresh'}
            </Button>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }}>
            {error}
          </Alert>
        )}

        <ErrorBoundary>
          <Box sx={{ mt: { xs: 1.5, sm: 2 } }}>
            {bookmarkedPosts.length === 0 ? (
              <Paper sx={{ p: { xs: 2, sm: 4 }, textAlign: 'center' }}>
                <Typography variant="body1" color="text.secondary">
                  {t('bookmarks_empty') || 'No bookmarked posts yet'}
                </Typography>
              </Paper>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2, md: 2.5 } }}>
                {bookmarkedPosts.map((post, index) => (
                  <Box
                    key={post.id}
                    onClick={() => handlePostClick(post, index)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlePostClick(post, index);
                      }
                    }}
                    tabIndex={0}
                    sx={{ cursor: 'pointer' }}
                    role="button"
                    aria-label={`${t('bookmarks_title') || 'Bookmark'} ${index + 1}`}
                  >
                    <PostCard post={post} onBookmarkChange={(postId, bookmarked) => {
                      if (!bookmarked) {
                        setBookmarkedPosts((prev) => prev.filter((p) => p.id !== postId));
                      }
                    }} />
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </ErrorBoundary>
      </Box>
    </Container>
  );
};

export default BookmarksPage;
