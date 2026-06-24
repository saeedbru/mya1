import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Typography,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
} from "@mui/material";
import {
  MoreVert,
  Edit,
  Delete,
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import UserAvatar, { displayName as getUserDisplayName } from "../common/UserAvatar";
import LikeComments from "../interactions/LikeComments";
import PostMedia from "../media/PostMedia";
import { apiFetch } from "../../utils/api";
import { getAPIBaseURL } from "../../utils/config";
import { getPostContent } from "../../i18n";

const API_BASE = getAPIBaseURL();

export default function PopularPosts({ limit = 6, showHeader = false, compact = false }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const { t } = useTranslation();
  const theme = useTheme();
  const primaryColor = (theme && theme.palette && theme.palette.primary && theme.palette.primary.main) || "#1976d2";

  // Admin delete states
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // Determine if this is pagination mode (unlimited posts)
  const isPaginationMode = limit === 20 || limit === 'unlimited';
  const pageSize = 20;

  // Get current user
  useEffect(() => {
    const user = localStorage.getItem("user");
    if (user) {
      const parsed = JSON.parse(user);
      setCurrentUser(parsed);
    }
  }, []);

  // Helper function to get entity media
  const getEntityMedia = useCallback(async (post) => {
    if (!post.entityId || !post.entityType) return [];

    try {
      let endpoint = `/public/${post.entityType}s/${post.entityId}`;
      if (post.entityType === "activity") {
        endpoint = `/public/activitys/${post.entityId}`;
      }

      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        return [];
      }

      const entity = await response.json();
      const mediaFiles = [];

      // Add cover image if exists
      if (entity.cover) {
        mediaFiles.push({
          url: entity.cover,
          type: "image",
          mimetype: "image/jpeg",
          originalName: "cover",
        });
      }

      // Add album images if exists
      if (entity.images && Array.isArray(entity.images)) {
        entity.images.forEach((img, index) => {
          mediaFiles.push({
            url: typeof img === "object" ? img.file : img,
            type: "image",
            mimetype: "image/jpeg",
            originalName: `image_${index + 1}`,
          });
        });
      }

      return mediaFiles.slice(0, 4);
    } catch (error) {
      return [];
    }
  }, []);

  // Fetch popular posts
  useEffect(() => {
    const fetchPopularPosts = async (reset = false) => {
      if (reset) {
        setLoading(true);
        setOffset(0);
        setPosts([]);
      } else {
        setLoadingMore(true);
      }
      
      try {
        const currentOffset = reset ? 0 : offset;
        const limitParam = isPaginationMode ? pageSize : limit;
        const endpoint = `/public/posts?filter=trending&offset=${currentOffset}&limit=${limitParam}`;
        
        const response = await apiFetch(endpoint);
        if (!response.ok) {
          if (reset) {
            setPosts([]);
            setHasMore(false);
          }
          return;
        }
        
        const data = await response.json();
        const postsArray = Array.isArray(data.posts || data) ? data.posts || data : [];

        // Enhance posts with media
        const enhancedPosts = await Promise.all(
          postsArray.map(async (post) => {
            let mediaFiles = post.mediaFiles || [];
            try {
              if (post.entityId && post.entityType && mediaFiles.length === 0) {
                mediaFiles = await getEntityMedia(post);
              }
            } catch (_) {}

            // Build linkable name targets
            const nameTargets = [];
            const buildPath = (type, id) => {
              if (!type || !id) return null;
              switch (String(type)) {
                case "project":
                  return `/projects/${id}`;
                case "activity":
                  return `/activitys/${id}`;
                case "resource":
                  return `/resources/${id}`;
                default:
                  return null;
              }
            };

            async function fetchName(type, id) {
              try {
                let endpoint = `/public/${type}s/${id}`;
                if (type === "activity") endpoint = `/public/activitys/${id}`;
                const resp = await apiFetch(endpoint);
                if (!resp.ok) return null;
                const entity = await resp.json();
                const to = buildPath(type, id);
                if (!to) return null;
                switch (type) {
                  case "project":
                    return { name: entity.projectname || entity.name, to };
                  case "activity":
                    return { name: entity.activityname || entity.name, to };
                  case "resource":
                    return { name: entity.name, to };
                  default:
                    return null;
                }
              } catch (_) {
                return null;
              }
            }

            const promises = [];
            if (post.entityType && post.entityId)
              promises.push(fetchName(post.entityType, post.entityId));
            if (post.activityId)
              promises.push(fetchName("activity", post.activityId));
            if (post.projectId)
              promises.push(fetchName("project", post.projectId));

            try {
              const results = await Promise.all(promises);
              for (const r of results) {
                if (r && r.name) nameTargets.push(r);
              }
            } catch (_) {}

            return { ...post, mediaFiles, linkNameTargets: nameTargets };
          })
        );

        if (reset) {
          setPosts(enhancedPosts);
        } else {
          setPosts(prev => [...prev, ...enhancedPosts]);
        }

        // Check if there are more posts to load
        const hasMorePosts = postsArray.length === limitParam;
        setHasMore(hasMorePosts);
        
        if (!reset) {
          setOffset(currentOffset + limitParam);
        } else {
          setOffset(limitParam);
        }
        
      } catch (err) {
        console.error("Error fetching popular posts:", err);
        if (reset) {
          setPosts([]);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    };

    fetchPopularPosts(true);
  }, [limit, isPaginationMode, pageSize, getEntityMedia]);

  // Load more posts function
  const loadMorePosts = async () => {
    if (!hasMore || loadingMore) return;
    
    try {
      setLoadingMore(true);
      const limitParam = pageSize;
      const endpoint = `/public/posts?filter=trending&offset=${offset}&limit=${limitParam}`;
      
      const response = await apiFetch(endpoint);
      if (!response.ok) {
        setHasMore(false);
        return;
      }
      
      const data = await response.json();
      const postsArray = Array.isArray(data.posts || data) ? data.posts || data : [];

      // Enhance posts with media
      const enhancedPosts = await Promise.all(
        postsArray.map(async (post) => {
          let mediaFiles = post.mediaFiles || [];
          try {
            if (post.entityId && post.entityType && mediaFiles.length === 0) {
              mediaFiles = await getEntityMedia(post);
            }
          } catch (_) {}

          // Build linkable name targets (simplified version)
          return { ...post, mediaFiles };
        })
      );

      setPosts(prev => [...prev, ...enhancedPosts]);
      
      // Check if there are more posts to load
      const hasMorePosts = postsArray.length === limitParam;
      setHasMore(hasMorePosts);
      setOffset(offset + limitParam);
      
    } catch (err) {
      console.error("Error loading more posts:", err);
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  // Load public users once to enrich author info
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const res = await apiFetch("/public/users");
        if (res.ok) {
          const data = await res.json();
          setAllUsers(Array.isArray(data) ? data : []);
        }
      } catch (_) {}
    };
    loadUsers();
  }, []);

  // Enrich author details
  const enrichedPosts = posts.map((p) => {
    const a = p.author || {};
    const byId = allUsers.find((u) => String(u.id) === String(a.id));
    const byEmail = !byId && a.email
      ? allUsers.find(
          (u) => u.email && String(u.email).toLowerCase() === String(a.email).toLowerCase()
        )
      : null;
    const byUsername = !byId && !byEmail && a.username
      ? allUsers.find(
          (u) => u.username && String(u.username).toLowerCase() === String(a.username).toLowerCase()
        )
      : null;
    const u = byId || byEmail || byUsername;
    if (u) {
      return {
        ...p,
        author: {
          ...a,
          id: u.id ?? a.id,
          name: u.name ?? a.name,
          username: u.username ?? a.username,
          email: u.email ?? a.email,
          avatar: u.avatar ?? a.avatar,
          avatarThumb: u.avatarThumb ?? a.avatarThumb,
          role: u.role ?? a.role,
        },
      };
    }
    return p;
  });

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffInSeconds = Math.floor(diffMs / 1000);
    const diffInMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffInSeconds < 60) {
      const seconds = Math.max(1, diffInSeconds);
      const template = t("timeAgoSeconds") || "{{count}} seconds ago";
      return template.replace("{{count}}", seconds);
    }
    if (diffInMinutes < 60)
      return t("timeAgoMinutes").replace("{{count}}", diffInMinutes);
    if (diffInMinutes < 1440)
      return t("timeAgoHours").replace(
        "{{count}}",
        Math.floor(diffInMinutes / 60)
      );
    return t("timeAgoDays").replace(
      "{{count}}",
      Math.floor(diffInMinutes / 1440)
    );
  };

  const getPostTypeLabel = (post) => {
    const type = post.type;

    const types = {
      project_created: t("postTypeProjectCreated"),
      activity_created: t("postTypeActivityCreated"),
      resource_added: t("postTypeResourceAdded"),
      user_post: t("postTypeUserPost"),
      user_followed: t("postTypeUserFollowed"),
      media_added: t("postTypeMediaAdded"),
    };

    if (type && types[type]) {
      return types[type];
    }

    if (post.entityType && post.entityId) {
      switch (post.entityType) {
        case "project":
          return types.project_created;
        case "activity":
          return types.activity_created;
        case "resource":
          return types.resource_added;
        default:
          break;
      }
    }

    const content = getPostContent(post)?.toLowerCase() || "";

    if (content.includes("پروژه") || content.includes("project")) {
      return types.project_created;
    }
    if (content.includes("فعالیت") || content.includes("activity")) {
      return types.activity_created;
    }
    if (content.includes("منبع") || content.includes("resource")) {
      return types.resource_added;
    }
    if (content.includes("دنبال") || content.includes("follow")) {
      return types.user_followed;
    }
    if (post.mediaFiles && post.mediaFiles.length > 0) {
      return types.media_added;
    }

    return types.user_post;
  };

  const getPostTypeColor = (post) => {
    const type = post.type;

    const colors = {
      project_created: "primary",
      activity_created: "secondary",
      resource_added: "info",
      user_post: "info",
      user_followed: "error",
      media_added: "success",
    };

    if (type && colors[type]) {
      return colors[type];
    }

    if (post.entityType && post.entityId) {
      switch (post.entityType) {
        case "project":
          return colors.project_created;
        case "activity":
          return colors.activity_created;
        case "resource":
          return colors.resource_added;
        default:
          break;
      }
    }

    const content = getPostContent(post)?.toLowerCase() || "";

    if (content.includes("پروژه") || content.includes("project")) {
      return colors.project_created;
    }
    if (content.includes("فعالیت") || content.includes("activity")) {
      return colors.activity_created;
    }
    if (content.includes("منبع") || content.includes("resource")) {
      return colors.resource_added;
    }
    if (content.includes("دنبال") || content.includes("follow")) {
      return colors.user_followed;
    }
    if (post.mediaFiles && post.mediaFiles.length > 0) {
      return colors.media_added;
    }

    return colors.user_post;
  };

  // Admin delete functions
  const handleMenuOpen = (event, post) => {
    setMenuAnchor(event.currentTarget);
    setSelectedPost(post);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setSelectedPost(null);
  };

  const handleDeleteClick = () => {
    if (!selectedPost) return;
    setDeleteDialogOpen(true);
    setMenuAnchor(null);
  };

  const handleEditClick = () => {
    if (!selectedPost) return;
    setEditContent(selectedPost.content || "");
    setEditDialogOpen(true);
    setMenuAnchor(null);
  };

  const handleDeleteDialogClose = () => {
    setDeleteDialogOpen(false);
    setSelectedPost(null);
  };

  const handleEditDialogClose = () => {
    setEditDialogOpen(false);
    setEditContent("");
    setSelectedPost(null);
    setEditLoading(false);
  };

  const handleEditPost = async () => {
    if (!selectedPost) {
      alert(t("errorNoPostSelected"));
      return;
    }

    if (!editContent.trim()) {
      alert(t("pleaseCompletePostContent"));
      return;
    }

    setEditLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("pleaseLoginFirst") || "برای انجام این عمل ابتدا وارد حساب کاربری خود شوید");
        return;
      }

      const response = await apiFetch(`/posts/${selectedPost.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: editContent,
        }),
      });

      if (response.ok) {
        await response.json();

        // Update post in local state
        setPosts((prevPosts) =>
          prevPosts.map((post) =>
            post.id === selectedPost.id
              ? {
                  ...post,
                  content: editContent,
                  updatedAt: new Date().toISOString(),
                  isEdited: true,
                }
              : post
          )
        );

        handleEditDialogClose();
        alert(t("postEditedSuccessfully"));
      } else {
        let errorMessage = "خطای نامشخص";
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          const errorText = await response.text();
          errorMessage = errorText || errorMessage;
        }
        alert(t("errorEditingPost") + ": " + errorMessage);
      }
    } catch (error) {
      alert(t("errorEditingPost") + ": " + error.message);
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeletePost = async () => {
    if (!selectedPost) return;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("pleaseLoginFirst") || "برای انجام این عمل ابتدا وارد حساب کاربری خود شوید");
        return;
      }

      setDeleteLoading(true);
      const response = await apiFetch(`/posts/${selectedPost.id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        await response.json();
        // Remove post from local state
        setPosts((prevPosts) =>
          prevPosts.filter((post) => post.id !== selectedPost.id)
        );
        handleDeleteDialogClose();
      } else {
        let errorMessage = "خطای نامشخص";
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          const errorText = await response.text();
          errorMessage = errorText || errorMessage;
        }
        alert(t("errorDeletingPost") + ": " + errorMessage);
      }
    } catch (error) {
      alert(t("errorDeletingPost") + ": " + error.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const renderPostContent = (post) => {
    const postContent = getPostContent(post);

    if (!postContent) {
      return (
        <Typography variant="body1">
          {postContent}
        </Typography>
      );
    }

    // Helper to build a route path by entity type/id
    const pathFor = (type, id) => {
      if (!type || !id) return null;
      switch (String(type)) {
        case "project":
          return `/projects/${id}`;
        case "activity":
          return `/activitys/${id}`;
        case "resource":
          return `/resources/${id}`;
        default:
          return null;
      }
    };

    // Collect likely link targets
    const linkTargets = [];
    if (post.entityType && post.entityId) linkTargets.push(pathFor(post.entityType, post.entityId));
    if (post.activityId) linkTargets.push(pathFor("activity", post.activityId));
    if (post.projectId) linkTargets.push(pathFor("project", post.projectId));

    // Find all quoted names and rebuild content with links
    const regex = /"([^"]+)"/g;
    const parts = [];
    let lastIndex = 0;
    let match;
    let linkIndex = 0;
    while ((match = regex.exec(postContent)) !== null) {
      const start = match.index;
      const end = regex.lastIndex;
      const quotedText = match[0];
      const name = match[1];

      if (start > lastIndex) parts.push(postContent.slice(lastIndex, start));

      const to = linkTargets[linkIndex] || null;
      linkIndex += 1;
      if (to) {
        parts.push(
          <Link
            key={`${post.id}-link-${start}`}
            to={to}
            style={{ color: primaryColor, textDecoration: "none", fontWeight: 600 }}
          >
            {quotedText}
          </Link>
        );
      } else {
        parts.push(quotedText);
      }
      lastIndex = end;
    }
    if (lastIndex < postContent.length) parts.push(postContent.slice(lastIndex));

    // Secondary pass: linkify bare entity names
    const pairTargets = Array.isArray(post.linkNameTargets)
      ? post.linkNameTargets.filter((p) => p && p.name && p.to)
      : [];
    if (pairTargets.length > 0) {
      const seen = new Set();
      const pairs = [];
      for (const p of pairTargets) {
        const key = String(p.name).toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({ name: p.name, to: p.to });
        }
      }
      pairs.sort((a, b) => b.name.length - a.name.length);

      const isWordChar = (ch) => /[A-Za-z0-9_\u0600-\u06FF]/.test(ch || "");

      const linkifyText = (text) => {
        const out = [];
        let cursorTextNodes = [text];
        for (const { name, to } of pairs) {
          const next = [];
          for (const node of cursorTextNodes) {
            if (typeof node !== "string") {
              next.push(node);
              continue;
            }
            const lower = node.toLowerCase();
            const needle = String(name).toLowerCase();
            let start = 0;
            let idx = lower.indexOf(needle, start);
            if (idx === -1) {
              next.push(node);
              continue;
            }
            let last = 0;
            while (idx !== -1) {
              const prev = node[idx - 1];
              const nextCh = node[idx + needle.length];
              const okPrev = !prev || !isWordChar(prev);
              const okNext = !nextCh || !isWordChar(nextCh);
              if (okPrev && okNext) {
                if (idx > last) next.push(node.slice(last, idx));
                const original = node.slice(idx, idx + needle.length);
                next.push(
                  <Link
                    key={`name-${post.id}-${idx}-${needle}`}
                    to={to}
                    style={{ color: primaryColor, textDecoration: "none", fontWeight: 600 }}
                  >
                    {original}
                  </Link>
                );
                last = idx + needle.length;
              }
              idx = lower.indexOf(needle, idx + needle.length);
            }
            if (last < node.length) next.push(node.slice(last));
          }
          cursorTextNodes = next;
        }
        for (const n of cursorTextNodes) out.push(n);
        return out;
      };

      for (let i = 0; i < parts.length; i++) {
        if (typeof parts[i] === "string") {
          const replaced = linkifyText(parts[i]);
          if (Array.isArray(replaced) && replaced.length > 1) {
            parts.splice(i, 1, ...replaced);
            i += replaced.length - 1;
          }
        }
      }
    }

    return (
      <Typography variant="body1">
        {parts}
      </Typography>
    );
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          py: 4,
          gap: 2,
        }}
      >
        <CircularProgress size={40} />
        <Typography variant="body2" color="text.secondary">
          {t("loadingPosts")}
        </Typography>
      </Box>
    );
  }

  if (enrichedPosts.length === 0) {
    return (
      <Box
        sx={{
          textAlign: "center",
          py: 4,
          color: "text.secondary",
        }}
      >
        <Typography variant="h6" gutterBottom>
          {t("noPostsFound")}
        </Typography>
        <Typography variant="body2">{t("no_trending_posts")}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: compact ? 1 : 1.6 }}>
      {enrichedPosts.map((post, index) => (
        <Card
          key={post.id}
          sx={{
            borderRadius: 2,
            boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
            border: "1px solid rgba(0, 0, 0, 0.06)",
            transition: "all 0.3s ease",
            "&:hover": {
              boxShadow: "0 4px 16px rgba(0, 0, 0, 0.12)",
              transform: "translateY(-2px)",
            },
          }}
        >
          <CardContent sx={{ p: compact ? 1.5 : 1.6, "&:last-child": { pb: compact ? 1.5 : 1.6 } }}>
            {/* Post Header */}
            <Box sx={{ display: "flex", alignItems: "flex-start", mb: compact ? 1 : 1.2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  flex: 1,
                  gap: 1.5,
                }}
              >
                <Link
                  to={`/users/${post.author?.id || "unknown"}`}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <UserAvatar
                    user={post.author}
                    size={compact ? 36 : 40}
                    style={{ cursor: "pointer" }}
                  />
                </Link>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      mb: 0.5,
                    }}
                  >
                    <Link
                      to={`/users/${post.author?.id || "unknown"}`}
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <Typography
                        variant="subtitle2"
                        fontWeight="600"
                        sx={{
                          fontSize: compact ? "0.85rem" : "0.9rem",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          cursor: "pointer",
                          "&:hover": { textDecoration: "underline" },
                        }}
                      >
                        {getUserDisplayName(post.author)}
                      </Typography>
                    </Link>
                    <Chip
                      label={getPostTypeLabel(post)}
                      size="small"
                      color={getPostTypeColor(post)}
                      sx={{
                        fontSize: "0.65rem",
                        height: 18,
                        "& .MuiChip-label": { px: 0.8 },
                      }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontSize: "0.75rem" }}
                  >
                    {formatDate(post.createdAt)}
                  </Typography>
                </Box>
              </Box>
              {/* Admin Menu */}
              {(() => {
                // Check if user is logged in and has permission
                if (!currentUser) {
                  return false;
                }

                const canEdit =
                  currentUser.email === post.author?.email ||
                  currentUser.id === post.author?.id ||
                  currentUser.role === "Admin";

                return canEdit;
              })() && (
                <IconButton
                  size="small"
                  onClick={(e) => handleMenuOpen(e, post)}
                  title="مدیریت پست"
                >
                  <MoreVert fontSize="small" />
                </IconButton>
              )}
            </Box>

            {/* Post Content */}
            <Typography
              variant="body2"
              sx={{
                mb: post.mediaFiles?.length > 0 ? (compact ? 1 : 1.2) : (compact ? 0.6 : 0.8),
                lineHeight: 1.4,
                fontSize: compact ? "0.8rem" : "0.85rem",
              }}
            >
              {renderPostContent(post)}
            </Typography>

            {/* Post Media */}
            {post.mediaFiles && post.mediaFiles.length > 0 && (
              <Box sx={{ mb: compact ? 1 : 1.2, borderRadius: 1, overflow: "hidden" }}>
                <PostMedia
                  mediaFiles={post.mediaFiles}
                  maxVisible={compact ? 1 : 2}
                  slideshow={true}
                />
              </Box>
            )}

            {/* Interactions */}
            <LikeComments
              entityType="post"
              entityId={post.id}
              initialLikes={typeof post.likes === "number" ? post.likes : 0}
              initialComments={Array.isArray(post.comments) ? post.comments : []}
              initialShares={post.shares || 0}
              compactMode={true}
              inlineComments={false}
              showShare={true}
              onUpdated={(updatedEntity) => {
                setPosts((prevPosts) =>
                  prevPosts.map((p) =>
                    p.id === post.id
                      ? {
                          ...p,
                          likes: updatedEntity.likes,
                          comments: updatedEntity.comments,
                          shares: updatedEntity.shares,
                        }
                      : p
                  )
                );
              }}
            />
          </CardContent>
        </Card>
      ))}

      {/* Load More Button */}
      {isPaginationMode && hasMore && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
          <Button
            variant="outlined"
            onClick={loadMorePosts}
            disabled={loadingMore}
            startIcon={loadingMore ? <CircularProgress size={20} /> : null}
            sx={{ minWidth: 120 }}
          >
            {loadingMore ? t("loading") : t("loadMorePosts")}
          </Button>
        </Box>
      )}

      {/* Admin Menu */}
      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={handleMenuClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        {/* Show edit option only for user-generated posts (not system posts) */}
        {selectedPost?.type === "user_post" && (
          <MenuItem onClick={handleEditClick}>
            <ListItemIcon>
              <Edit fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t("editPost")}</ListItemText>
          </MenuItem>
        )}
        {/* Show delete option for all posts */}
        <MenuItem onClick={handleDeleteClick} sx={{ color: "error.main" }}>
          <ListItemIcon>
            <Delete fontSize="small" sx={{ color: "error.main" }} />
          </ListItemIcon>
          <ListItemText>{t("deletePost")}</ListItemText>
        </MenuItem>
      </Menu>

      {/* Edit Post Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={handleEditDialogClose}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{t("editPost")}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            multiline
            rows={4}
            fullWidth
            variant="outlined"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            placeholder={t("whatsOnYourMind")}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleEditDialogClose} disabled={editLoading}>
            {t("cancel")}
          </Button>
          <Button
            onClick={handleEditPost}
            variant="contained"
            disabled={!editContent.trim() || editLoading}
            startIcon={editLoading ? <CircularProgress size={20} /> : null}
          >
            {editLoading ? t("saving") : t("save")}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={handleDeleteDialogClose}
        maxWidth="xs"
      >
        <DialogTitle>{t("deletePost")}</DialogTitle>
        <DialogContent>
          <Typography>{t("deletePostConfirm")}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleDeleteDialogClose} disabled={deleteLoading}>
            {t("cancel")}
          </Button>
          <Button 
            onClick={handleDeletePost} 
            variant="contained" 
            color="error"
            disabled={deleteLoading}
          >
            {deleteLoading ? t("deleting") : t("delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
