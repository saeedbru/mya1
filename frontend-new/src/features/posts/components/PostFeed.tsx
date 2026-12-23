import React, { useState, useEffect, useTransition } from 'react';
import {
  Box,
  Container,
  Typography,
  CircularProgress,
  Alert,
  Button,
  Tabs,
  Tab,
  Paper,
  TextField,
  InputAdornment,
} from '@mui/material';
import { Refresh as RefreshIcon, Explore as ExploreIcon, AddRounded as AddRoundedIcon, ManageSearchRounded as ManageSearchRoundedIcon, CloseRounded as CloseRoundedIcon } from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import postService from '../services/post.service';
import CreatePost from './CreatePost';
import EditPost from './EditPost';
import PostCard from './PostCard';
import ErrorBoundary from '../../home/components/ErrorBoundary';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { Post } from '../types/post.types';
import { formatNumber } from '@/utils/number';

const PostFeed: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [, startTransition] = useTransition();
  const { user, isGuest } = useAuth();
  const { t } = useTranslation();
  const entityType = searchParams.get('entityType');
  const entityId = searchParams.get('entityId');
  const highlightPostId = searchParams.get('postId');
  const [tabValue, setTabValue] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setErrorState] = useState('');
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [totalMyPosts, setTotalMyPosts] = useState(0);
  const [myPostsHasMore, setMyPostsHasMore] = useState(true);
  const [myPostsPage, setMyPostsPage] = useState(1);
  const [myPostsLoading, setMyPostsLoading] = useState(false);
  const [bookmarks, setBookmarks] = useState<Post[]>([]);
  const [totalBookmarks, setTotalBookmarks] = useState(0);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksHasMore, setBookmarksHasMore] = useState(false);
  const [bookmarksPage, setBookmarksPage] = useState(1);
  const [targetPostTabIndex, setTargetPostTabIndex] = useState<number | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);

  const formatCount = (count: number): string => {
    if (count >= 1000) {
      return formatNumber(Math.floor(count / 1000)) + 'k';
    }
    return formatNumber(count);
  };

  useEffect(() => {
    startTransition(() => {
      loadPosts(1, true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadPosts defined below
  }, [user?.id, isGuest]);

  useEffect(() => {
    const handleFocus = () => {
      if (document.visibilityState === 'visible') {
        startTransition(() => {
          loadPosts(1, true);
        });
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadPosts defined below
  }, [user?.id, isGuest]);

   useEffect(() => {
     if (tabValue === 0 && user?.id) {
       startTransition(() => {
         loadMyPosts(1, true);
       });
     }
   }, [tabValue, user?.id]);
  
   useEffect(() => {
      if (tabValue === 2 && user?.id) {
        startTransition(() => {
          loadBookmarks(1, true);
        });
      }
    }, [tabValue, user?.id]);

   useEffect(() => {
    if (!user?.id) return;

    const fetchCounts = async () => {
      try {
        const [myPostsData, bookmarksData] = await Promise.all([
          postService.getMyPosts({ page: 1, limit: 1 }),
          postService.getBookmarks(),
        ]);

        const totalMy = myPostsData?.pagination?.total ?? 0;
        const postBookmarks = (bookmarksData || []).filter((b: any) => b.entity_type === 'post');
        const totalBookmark = postBookmarks.length;

        startTransition(() => {
          setTotalMyPosts(totalMy);
          setTotalBookmarks(totalBookmark);
        });
      } catch {
        // Counters remain at 0 on failure
      }
    };

    fetchCounts();
  }, [user?.id]);

  useEffect(() => {
    if (entityType && entityId) {
      let index = 0;
      if (!isGuest) index += 1; // My Posts
      if (!isGuest) index += 1; // Following
      if (!isGuest) index += 1; // Bookmarks
      setTargetPostTabIndex(index);
    } else {
      setTargetPostTabIndex(null);
    }
  }, [entityType, entityId, isGuest]);

  // Auto-select Target Post tab when entityType and entityId are present
  useEffect(() => {
    if (entityType && entityId && targetPostTabIndex !== null) {
      setTabValue(targetPostTabIndex);
    }
  }, [entityType, entityId, targetPostTabIndex]);

  // Highlight specific post when postId is provided
  useEffect(() => {
    if (highlightPostId && allPosts.length > 0) {
      const found = allPosts.find(p => p.id === highlightPostId);
      if (found) {
        setHighlightedPostId(highlightPostId);
      }
    } else if (!highlightPostId) {
      setHighlightedPostId(null);
    }
  }, [highlightPostId, allPosts]);

  const loadPosts = async (pageNum: number, reset = false) => {
    startTransition(() => {
      setIsLoading(true);
      setErrorState('');
      if (reset) {
        setPage(1);
        setAllPosts([]);
      }
    });

    try {
      const data = await postService.getPosts({ page: pageNum, limit: 10, entityType, entityId });
      const postsArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.posts)
        ? data.posts
        : Array.isArray(data?.data)
        ? data.data
        : [];
      startTransition(() => {
        if (reset) {
          setAllPosts(postsArray);
        } else {
          setAllPosts(prev => [...prev, ...postsArray]);
        }
        setHasMore(postsArray.length >= 10);
      });
    } catch (err: any) {
      const status = err?.response?.status;
      startTransition(() => {
        if (status === 404) {
          setAllPosts([]);
          setHasMore(false);
        } else if (status === 401) {
          setErrorState('');
          setAllPosts([]);
          setHasMore(false);
        } else {
          setErrorState(err.message || 'Failed to load posts');
        }
      });
    } finally {
      startTransition(() => {
        setIsLoading(false);
      });
    }
  };

  const loadMyPosts = async (pageNum: number, reset = false) => {
    startTransition(() => {
      setMyPostsLoading(true);
      if (reset) {
        setMyPostsPage(1);
        setMyPosts([]);
      }
    });

    try {
      const data = await postService.getMyPosts({ page: pageNum, limit: 10 });
      const postsArray = Array.isArray(data)
        ? data
        : Array.isArray(data?.posts)
        ? data.posts
        : Array.isArray(data?.data)
        ? data.data
        : [];
      const total = data?.pagination?.total ?? postsArray.length;
      startTransition(() => {
        if (reset) {
          setMyPosts(postsArray);
          setTotalMyPosts(total);
        } else {
          setMyPosts(prev => [...prev, ...postsArray]);
        }
        setMyPostsHasMore(postsArray.length >= 10);
      });
    } catch (err: any) {
      startTransition(() => {
        setMyPosts([]);
        setMyPostsHasMore(false);
      });
    } finally {
      startTransition(() => {
        setMyPostsLoading(false);
      });
    }
  };

  const loadBookmarks = async (pageNum: number, reset = false) => {
    startTransition(() => {
      setBookmarksLoading(true);
      if (reset) {
        setBookmarksPage(1);
        setBookmarks([]);
      }
    });

    try {
      const bookmarksData = await postService.getBookmarks();
      const postBookmarks = (bookmarksData || []).filter((b: any) => b.entity_type === 'post');
      
      if (postBookmarks.length === 0) {
        startTransition(() => {
          setBookmarks([]);
          setBookmarksHasMore(false);
          setTotalBookmarks(0);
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
        if (reset) {
          setBookmarks(validPosts);
        } else {
          setBookmarks(prev => [...prev, ...validPosts]);
        }
        setBookmarksHasMore(validPosts.length >= 10);
        setTotalBookmarks(postBookmarks.length);
      });
    } catch (err: any) {
      startTransition(() => {
        setErrorState(err.message || 'Failed to load bookmarks');
      });
    } finally {
      startTransition(() => {
        setBookmarksLoading(false);
      });
    }
  };

  const handleLoadMore = () => {
    if (!isGuest && tabValue === 0) {
      const nextPage = myPostsPage + 1;
      setMyPostsPage(nextPage);
      loadMyPosts(nextPage, false);
    } else if (!isGuest && tabValue === 2) {
      const nextPage = bookmarksPage + 1;
      setBookmarksPage(nextPage);
      loadBookmarks(nextPage, false);
    } else {
      const nextPage = page + 1;
      setPage(nextPage);
      loadPosts(nextPage, false);
    }
  };

  const handleRefresh = () => {
    if (!isGuest && tabValue === 0) {
      loadMyPosts(1, true);
    } else if (!isGuest && tabValue === 2) {
      loadBookmarks(1, true);
    } else {
      loadPosts(1, true);
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    startTransition(() => {
      setTabValue(newValue);
    });
  };

  const handleBookmarkChange = (postId: string, bookmarked: boolean) => {
    const updateBookmark = (posts: Post[]) =>
      posts.map((p) => (p.id === postId ? { ...p, isBookmarked: bookmarked } : p));

    setAllPosts(updateBookmark);
    setMyPosts(updateBookmark);
    setBookmarks((prev) => {
      if (bookmarked) {
        const post = allPosts.find((p) => p.id === postId) || myPosts.find((p) => p.id === postId);
        if (post && !prev.some((p) => p.id === postId)) {
          return [post, ...prev];
        }
      } else {
        return prev.filter((p) => p.id !== postId);
      }
      return prev;
    });
  };

  const handlePinChange = (postId: string, pinned: boolean) => {
    const updatePin = (posts: Post[]) =>
      [...posts.map((p) => (p.id === postId ? { ...p, pinned } : p))].sort((a, b) => {
        const pinDiff = Number(!!b.pinned) - Number(!!a.pinned);
        if (pinDiff !== 0) return pinDiff;
        const aTime = new Date(a.updatedAt || a.createdAt).getTime();
        const bTime = new Date(b.updatedAt || b.createdAt).getTime();
        return bTime - aTime;
      });

    setAllPosts(updatePin);
    setMyPosts(updatePin);
    setBookmarks(updatePin);
  };

  const getFilteredPosts = () => {
    let filtered = [];
    const isTargetPostTab = targetPostTabIndex !== null && tabValue === targetPostTabIndex;
    
    if (entityType && entityId) {
      if (isTargetPostTab) {
        filtered = allPosts;
      } else if (isGuest) {
        filtered = [...allPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0));
      } else if (tabValue === 0) {
        filtered = myPosts;
      } else if (tabValue === 1) {
        const followingIds = Array.isArray(user?.following)
          ? user.following
          : [];
        filtered = allPosts.filter((p) => followingIds.includes(p.authorId));
      } else if (tabValue === 2) {
        filtered = bookmarks;
      } else if (tabValue === 3 && !targetPostTabIndex) {
        filtered = [...allPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0));
      } else if (tabValue === 4 && targetPostTabIndex) {
        filtered = [...allPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0));
      } else {
        filtered = allPosts;
      }
    } else if (isGuest) {
      filtered = [...allPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else if (tabValue === 0) {
      filtered = myPosts;
    } else if (tabValue === 1) {
      const followingIds = Array.isArray(user?.following)
        ? user.following
        : [];
      filtered = allPosts.filter((p) => followingIds.includes(p.authorId));
    } else if (tabValue === 2) {
      filtered = bookmarks;
    } else if (tabValue === 3) {
      filtered = [...allPosts].sort((a, b) => (b.likes || 0) - (a.likes || 0));
    } else {
      filtered = allPosts;
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((post) => {
        const content = (post.content || '').toLowerCase();
        const authorName = (post.authorName || '').toLowerCase();
        const tags = (post.tags || []).join(' ').toLowerCase();
        return content.includes(query) || authorName.includes(query) || tags.includes(query);
      });
    }

    return filtered;
  };

  const displayedPosts = getFilteredPosts();
  const isTargetPostTab = targetPostTabIndex !== null && tabValue === targetPostTabIndex;
  const currentHasMore = isGuest ? hasMore : isTargetPostTab ? hasMore : tabValue === 0 ? myPostsHasMore : tabValue === 2 ? bookmarksHasMore : hasMore;

  if ((isLoading && allPosts.length === 0) || (myPostsLoading && myPosts.length === 0 && !isGuest && tabValue === 0) || (bookmarksLoading && bookmarks.length === 0 && !isGuest && tabValue === 2)) {
    return (
      <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 6, sm: 8 } }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ my: { xs: 2, sm: 3, md: 4 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, mb: { xs: 2, sm: 3 }, gap: { xs: 1.5, sm: 2 } }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('feed_title')}
          </Typography>
          <Box sx={{ display: 'flex', gap: { xs: 1, sm: 2 }, flexDirection: { xs: 'column', sm: 'row' } }}>
            {!isGuest && (
              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={() => setCreatePostOpen(true)}
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                {t('posts_test_create_post')}
              </Button>
            )}
            <Button
              variant="outlined"
              startIcon={<ExploreIcon />}
              onClick={() => navigate('/explore')}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              {t('explore_title')}
            </Button>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              disabled={isLoading || myPostsLoading}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              {t('feed_refresh')}
            </Button>
          </Box>
        </Box>

        <Box sx={{ mb: { xs: 2, sm: 3 } }}>
          <TextField
            fullWidth
            size="small"
            placeholder={t('search') || 'ManageSearchRounded posts...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ManageSearchRoundedIcon />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <CloseRoundedIcon sx={{ cursor: 'pointer' }} onClick={() => setSearchQuery('')} />
                </InputAdornment>
              ) : null,
            }}
          />
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <ErrorBoundary>
          {!isGuest && (
            <CreatePost
              open={createPostOpen}
              onClose={() => setCreatePostOpen(false)}
              onPostCreated={(post) => {
                setAllPosts((prev) => [post, ...prev]);
                if (tabValue === 0) {
                  setMyPosts((prev) => [post, ...prev]);
                  setTotalMyPosts((prev) => prev + 1);
                }
                setCreatePostOpen(false);
              }}
            />
          )}

          <EditPost
            post={editingPost}
            open={!!editingPost}
            onClose={() => setEditingPost(null)}
            onPostUpdated={(updatedPost) => {
              const update = (posts: Post[]) => posts.map((p) => (p.id === updatedPost.id ? updatedPost : p));
              setAllPosts(update);
              setMyPosts(update);
              setBookmarks(update);
              setEditingPost(null);
            }}
            onPostDeleted={(postId) => {
              const filter = (posts: Post[]) => posts.filter((p) => p.id !== postId);
              setAllPosts(filter);
              setMyPosts(filter);
              setBookmarks(filter);
              setEditingPost(null);
            }}
          />

          <Box sx={{ overflowX: 'auto' }}>
            <Tabs value={tabValue} onChange={handleTabChange} variant="scrollable" allowScrollButtonsMobile>
              {!isGuest && (
                <Tab label={`${t('feed_my_posts')} (${formatCount(totalMyPosts)})`} />
              )}
              {!isGuest && (
                <Tab label={`${t('feed_following')} (${formatCount(allPosts.filter((p) => (user?.following || []).includes(p.authorId)).length)})`} />
              )}
              {!isGuest && (
                <Tab label={`${t('feed_bookmarks')} (${formatCount(totalBookmarks)})`} />
              )}
              {entityType && entityId && (
                <Tab label={t('feed_target_post')} />
              )}
              <Tab label={t('feed_trending')} />
            </Tabs>
          </Box>

          <Box sx={{ mt: { xs: 1.5, sm: 2 } }}>
            {displayedPosts.length === 0 ? (
              <Paper sx={{ p: { xs: 2, sm: 4 }, textAlign: 'center' }}>
                <Typography variant="body1" color="text.secondary">
                  {tabValue === 2 ? t('bookmarks_empty') : t('feed_no_posts')}
                </Typography>
              </Paper>
            ) : (
              <>
{displayedPosts.map((post, _index) => (
                    <Box key={post.id} sx={{ mb: '20px' }}>
                      <PostCard post={post} onBookmarkChange={handleBookmarkChange} onPinChange={handlePinChange} onEdit={setEditingPost} full highlight={post.id === highlightedPostId} />
                    </Box>
                  ))}

                 {currentHasMore && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 1.5, sm: 2 } }}>
                    <Button
                      variant="outlined"
                      onClick={handleLoadMore}
                      disabled={isLoading || myPostsLoading || bookmarksLoading}
                      sx={{ width: { xs: '100%', sm: 'auto' } }}
                    >
                      {(isLoading || myPostsLoading || bookmarksLoading) ? <CircularProgress size={24} /> : t('feed_load_more')}
                    </Button>
                  </Box>
                )}
              </>
            )}
          </Box>
        </ErrorBoundary>
      </Box>
    </Container>
  );
};

export default PostFeed;

