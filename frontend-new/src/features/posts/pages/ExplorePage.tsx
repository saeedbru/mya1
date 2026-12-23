import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  CircularProgress,
  Alert,
  Button,
  TextField,
  InputAdornment,
  IconButton,
  Skeleton,
} from '@mui/material';
import { ManageSearchRounded as ManageSearchRoundedIcon, FilterList as FilterIcon, ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import postService from '../services/post.service';
import { Post } from '../types/post.types';
import { useTranslation } from 'react-i18next';
import MasonryPostCard from '../components/MasonryPostCard';

const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const loadPosts = useCallback(async (pageNum: number, reset = false) => {
    if (reset) {
      setIsLoading(true);
      setError('');
    } else {
      setIsLoadingMore(true);
    }

    try {
      const params: any = { page: pageNum, limit: 20 };
      const data = await postService.getPosts(params);
      const postsArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.posts)
          ? data.posts
          : Array.isArray(data?.data)
            ? data.data
            : [];

      setPosts((prev) => (reset ? postsArray : [...prev, ...postsArray]));
      setHasMore(postsArray.length >= 20);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404) {
        setPosts([]);
        setHasMore(false);
      } else if (status === 401) {
        setError('');
        setPosts([]);
        setHasMore(false);
      } else {
        setError(err.message || 'Failed to load posts');
      }
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(1, true);
  }, [loadPosts]);

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadPosts(nextPage, false);
  };

  const handlePinChange = (postId: string, pinned: boolean) => {
    setPosts((prev) =>
      [...prev.map((p) => (p.id === postId ? { ...p, pinned } : p))].sort((a, b) => {
        const pinDiff = Number(!!b.pinned) - Number(!!a.pinned);
        if (pinDiff !== 0) return pinDiff;
        const aTime = new Date(a.updatedAt || a.createdAt).getTime();
        const bTime = new Date(b.updatedAt || b.createdAt).getTime();
        return bTime - aTime;
      })
    );
  };

  const handleBookmarkChange = (postId: string, bookmarked: boolean) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, isBookmarked: bookmarked } : p)));
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: { xs: 2, sm: 3 } }}>
        <Box sx={{ mb: { xs: 2, sm: 3 } }}>
          <Skeleton variant="rectangular" sx={{ height: { xs: 56, sm: 48 }, borderRadius: 2, mb: 2 }} />
          <Skeleton variant="rectangular" sx={{ height: { xs: 44, sm: 40 }, borderRadius: 2 }} />
        </Box>
        <Box sx={{ display: 'flex', gap: { xs: 1.5, sm: 2 }, flexDirection: 'column' }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={i}
              variant="rectangular"
              sx={{
                width: '100%',
                height: { xs: 180, sm: 200, md: 220 },
                borderRadius: 1,
              }}
            />
          ))}
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 }, py: 2 }}>
      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <IconButton onClick={() => navigate('/feed')} aria-label={t('admin_back')} sx={{ mb: { xs: 0.5, sm: 0 } }}>
            <ArrowBackIcon />
          </IconButton>
          <TextField
            size="small"
            label={t('search') || 'ManageSearchRounded'}
            placeholder={t('searchPlaceholder') || 'ManageSearchRounded posts...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 200 }, maxWidth: 500 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ManageSearchRoundedIcon color="action" />
                </InputAdornment>
              ),
            }}
            InputLabelProps={{ shrink: true }}
          />
          <IconButton
            size="small"
            aria-label={t('filter') || 'Filter'}
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              minWidth: 40,
              minHeight: 40,
            }}
          >
            <FilterIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {posts.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 8 } }}>
          <Typography variant="body1" color="text.secondary" sx={{ fontSize: { xs: '0.875rem', sm: '1rem' } }}>
            {t('feed_no_posts') || 'No posts to explore yet.'}
          </Typography>
        </Box>
      ) : (
        <>
          <Box
            sx={{
              columnCount: { xs: 1, sm: 2, md: 3, lg: 3 },
              columnGap: { xs: 1.5, sm: 2, md: 2.5 },
            }}
          >
            {posts.map((post) => (
              <Box key={post.id} sx={{ breakInside: 'avoid', mb: { xs: 1.5, sm: 2, md: 2.5 } }}>
                <MasonryPostCard post={post} onClick={() => navigate(`/posts/${post.id}`)} onBookmarkChange={handleBookmarkChange} onPinChange={handlePinChange} />
              </Box>
            ))}
          </Box>

          {hasMore && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 3, sm: 4 }, mb: { xs: 1.5, sm: 2 } }}>
              <Button
                variant="outlined"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                sx={{ minWidth: { xs: '100%', sm: 160 } }}
                size="medium"
              >
                {isLoadingMore ? <CircularProgress size={24} /> : (t('feed_load_more') || 'Load More')}
              </Button>
            </Box>
          )}
        </>
      )}
    </Container>
  );
};

export default ExplorePage;
