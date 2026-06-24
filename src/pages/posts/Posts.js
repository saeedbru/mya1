import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  Box,
  Typography,
  Card,
  CardContent,
  IconButton,
  Button,
  TextField,
  Chip,
  Divider,
  Paper,
  CircularProgress,
  Fade,
  Tab,
  Tabs,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  MoreVert,
  Add,
  TrendingUp,
  People,
  Article,
  PhotoCamera,
  Close,
  Edit,
  Delete,
} from "@mui/icons-material";
import { useTheme } from "@mui/material/styles";
import styles from "./Posts.module.css";
import { apiFetch } from "../../utils/api";
import { getAPIBaseURL } from "../../utils/config";
import { t, getPostContent } from "../../i18n";
import { useTranslation } from "react-i18next";
import UserAvatar, { displayName } from "../../components/common/UserAvatar";
import LikeComments from "../../components/interactions/LikeComments";
import PostMedia from "../../components/media/PostMedia";
import PopularPosts from "../../components/posts/PopularPosts";
import { setTitle } from "../../utils/title";

function Posts() {
  const location = useLocation();
  const params = useParams();
  const { t: trans, i18n } = useTranslation();
  const currentLocale = i18n.language;
  const isRTL = currentLocale === "fa";
  const theme = useTheme();
  const primaryColor = (theme && theme.palette && theme.palette.primary && theme.palette.primary.main) || "#1976d2";

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [newPost, setNewPost] = useState("");
  const [activeTab, setActiveTab] = useState(0); // 0: My Posts, 1: Trending, 2: Following
  const [selectedMedia, setSelectedMedia] = useState([]);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [postCreating, setPostCreating] = useState(false);
  const fileInputRef = useRef(null);

  // Edit/Delete states
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [selectedPost, setSelectedPost] = useState(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editContent, setEditContent] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [focusPostId, setFocusPostId] = useState(null);
  const [highlightedPostId, setHighlightedPostId] = useState(null);

  // Helper function to get entity media
  const getEntityMedia = useCallback(async (post) => {
    if (!post.entityId || !post.entityType) return [];

    try {
      // Fix endpoint naming: activities not activitys
      let endpoint = `/public/${post.entityType}s/${post.entityId}`;
      if (post.entityType === "activity") {
        endpoint = `/public/activitys/${post.entityId}`;
      }

      // Silent fetch to avoid 404 console errors
      const response = await fetch(`${getAPIBaseURL()}${endpoint}`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        // Silently handle missing entities (404) without logging to console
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

      return mediaFiles.slice(0, 4); // Maximum 4 images
    } catch (error) {
      return [];
    }
  }, []);

  // Fetch entity meta to determine if current user "caused" the post
  const getEntityMeta = useCallback(
    async (post) => {
      if (!post.entityId || !post.entityType) return { relatedUserIds: [] };

      try {
        let endpoint = `/public/${post.entityType}s/${post.entityId}`;
        if (post.entityType === "activity") {
          endpoint = `/public/activitys/${post.entityId}`;
        }

        const response = await apiFetch(endpoint);
        if (!response.ok) return { relatedUserIds: [] };
        const entity = await response.json();

        const related = new Set();
        const maybePush = (v) => {
          if (v) related.add(String(v));
        };

        // Common creatorId
        maybePush(entity.creatorId);

        // Projects: include Project Owner and all team/stakeholder userIds
        if (post.entityType === "project") {
          const team = Array.isArray(entity.team) ? entity.team : [];
          const stakeholders = Array.isArray(entity.stakeholders)
            ? entity.stakeholders
            : [];
          [...team, ...stakeholders].forEach((m) => {
            maybePush(m?.userId || m?.assignment?.targetUserId);
          });
        }

        // Activity: coordinator/assigned users
        if (post.entityType === "activity") {
          maybePush(entity.coordinatorId);
          const assignments = Array.isArray(entity.assignments)
            ? entity.assignments
            : [];
          assignments.forEach((a) => maybePush(a?.targetUserId));
          if (Array.isArray(entity.assignedTo)) {
            entity.assignedTo.forEach((uid) => maybePush(uid));
          }
        }

        // Resource: provider
        if (post.entityType === "resource") {
          maybePush(entity.providerId || entity.provider);
          const assignments = Array.isArray(entity.assignments)
            ? entity.assignments
            : [];
          assignments.forEach((a) => maybePush(a?.targetUserId));
        }

        return { relatedUserIds: Array.from(related) };
      } catch (e) {
        return { relatedUserIds: [] };
      }
    },
    []
  );

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      let endpoint = "/public/posts";
      if (activeTab === 1) {
        endpoint = "/public/posts?filter=trending";
      } else if (activeTab === 2 && currentUser) {
        endpoint = "/posts/feed"; // Viewable posts for current user
      } else if (activeTab === 0 && currentUser) {
        endpoint = "/posts/feed"; // Use feed to include private/self posts
      }

      const response = await apiFetch(endpoint);
      if (response.ok) {
        const data = await response.json();
        const posts = Array.isArray(data.posts || data)
          ? data.posts || data
          : [];

        // Enhance posts with entity media and linkable name targets
        const enhancedPosts = await Promise.all(
          posts.map(async (post) => {
            let mediaFiles = post.mediaFiles || [];
            try {
              if (post.entityId && post.entityType && mediaFiles.length === 0) {
                mediaFiles = await getEntityMedia(post);
              }
            } catch (_) {}

            // Build linkable name targets by fetching entity titles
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

        // Build meta for cause-based filtering
        const metas = await Promise.all(
          enhancedPosts.map((post) => getEntityMeta(post))
        );
        const metaByIndex = metas;

        let finalPosts = enhancedPosts;
        // My Posts tab: only posts authored by current user
        if (activeTab === 0) {
          if (currentUser) {
            finalPosts = enhancedPosts.filter((p, idx) => {
              const isAuthor = (p.author?.id || "") === (currentUser.id || "");
              const related = metaByIndex[idx]?.relatedUserIds || [];
              const isRelated = related.includes(String(currentUser.id || ""));
              return isAuthor || isRelated;
            });
          } else {
            finalPosts = [];
          }
        } else if (activeTab === 2) {
          // Following tab: only posts authored by users current user follows
          const followingIds = Array.isArray(currentUser?.following)
            ? currentUser.following
            : [];
          finalPosts = enhancedPosts.filter((p) =>
            followingIds.includes(p.author?.id)
          );
        }

        // Enrich post authors with public user details so names/usernames display reliably
        const enriched = finalPosts.map((p) => {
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

        setPosts(enriched);
      }
    } catch (error) {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, currentUser, getEntityMedia, allUsers]);

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (user) {
      const parsed = JSON.parse(user);
      setCurrentUser(parsed);
      // Fetch fresh user data to get latest avatar
      const fetchCurrentUser = async () => {
        try {
          const response = await apiFetch(`/public/users/${parsed.id}`);
          if (response.ok) {
            const data = await response.json();
            const updatedUser = { ...parsed, ...data };
            setCurrentUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));
          }
        } catch (error) {}
      };
      fetchCurrentUser();
    }
  }, []);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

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

  // Parse deep-link via path /posts/:id or query like ?postId=... or ?p=...
  useEffect(() => {
    try {
      const fromPath = params?.id || null;
      const sp = new URLSearchParams(location.search || "");
      const fromQuery = sp.get("postId") || sp.get("p");
      const pid = fromPath || fromQuery || null;
      setFocusPostId(pid || null);
    } catch (_) {
      setFocusPostId(null);
    }
  }, [location.search, params?.id]);

  // Scroll to and highlight a specific post when requested
  useEffect(() => {
    if (!focusPostId) return;
    const el = document.querySelector(`[data-post-id="${focusPostId}"]`);
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedPostId(focusPostId);
      const t = setTimeout(() => setHighlightedPostId(null), 6000);
      return () => clearTimeout(t);
    } catch {}
  }, [focusPostId, posts]);

  // Dynamic title: A1 – Posts – <tab>
  useEffect(() => {
    const tabLabel =
      activeTab === 1
        ? t("trending") || "Trending"
        : activeTab === 2
        ? t("following") || "Following"
        : t("myPosts") || "My Posts";
    setTitle(t("posts") || "Posts", tabLabel);
  }, [activeTab]);

  const handleMediaSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const mediaPreview = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      type: file.type.startsWith("video/") ? "video" : "image",
      originalName: file.name,
      size: file.size,
    }));

    setSelectedMedia((prev) => [...prev, ...mediaPreview]);
    e.target.value = ""; // Reset input
  };

  const removeMedia = (index) => {
    setSelectedMedia((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview); // Clean up blob URL
      updated.splice(index, 1);
      return updated;
    });
  };

  const uploadMedia = async () => {
    if (selectedMedia.length === 0) return [];

    setMediaUploading(true);
    try {
      const formData = new FormData();
      selectedMedia.forEach((media) => {
        formData.append("media", media.file);
      });

      const response = await apiFetch("/posts/upload", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        return data.mediaFiles || [];
      } else {
        return [];
      }
    } catch (error) {
      return [];
    } finally {
      setMediaUploading(false);
    }
  };

  const handleCreatePost = async () => {
    if (!newPost.trim() && selectedMedia.length === 0) return;
    if (!currentUser) return;

    setPostCreating(true);
    try {
      // Upload media first if any
      let mediaFiles = [];
      if (selectedMedia.length > 0) {
        mediaFiles = await uploadMedia();
      }

      const response = await apiFetch("/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: newPost,
          type: "user_post",
          mediaFiles,
        }),
      });

      if (response.ok) {
        setNewPost("");
        // Clean up media preview URLs
        selectedMedia.forEach((media) => URL.revokeObjectURL(media.preview));
        setSelectedMedia([]);
        fetchPosts(); // Refresh posts
      }
    } catch (error) {
    } finally {
      setPostCreating(false);
    }
  };

  // Edit/Delete functions
  const handleMenuOpen = (event, post) => {
    setMenuAnchor(event.currentTarget);
    setSelectedPost(post);
  };

  const handleMenuClose = () => {
    setMenuAnchor(null);
    setSelectedPost(null);
  };

  const handleEditClick = () => {
    if (!selectedPost) {
      return;
    }

    setEditContent(selectedPost.content || "");
    setEditDialogOpen(true);
    // Don't call handleMenuClose() here - keep selectedPost for the edit operation
    setMenuAnchor(null);
  };

  const handleDeleteClick = () => {
    if (!selectedPost) {
      return;
    }

    setDeleteDialogOpen(true);
    // Don't call handleMenuClose() here - keep selectedPost for the delete operation
    setMenuAnchor(null);
  };

  const handleEditDialogClose = () => {
    setEditDialogOpen(false);
    setEditContent("");
    setSelectedPost(null);
    setEditLoading(false);
  };

  const handleDeleteDialogClose = () => {
    setDeleteDialogOpen(false);
    setSelectedPost(null);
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
      // Check if user has valid token
      const token = localStorage.getItem("token");
      if (!token) {
        alert(
          t("pleaseLoginFirst") ||
            "برای انجام این عمل ابتدا وارد حساب کاربری خود شوید"
        );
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

        // Show success message
        alert(t("postEditedSuccessfully"));
        
        // Refresh posts to update all tabs
        fetchPosts();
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
      // Check if user has valid token
      const token = localStorage.getItem("token");
      if (!token) {
        alert(
          t("pleaseLoginFirst") ||
            "برای انجام این عمل ابتدا وارد حساب کاربری خود شوید"
        );
        return;
      }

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
        
        // Refresh posts to update all tabs
        fetchPosts();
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
    }
  };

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

    // Define type mappings
    const types = {
      project_created: t("postTypeProjectCreated"),
      activity_created: t("postTypeActivityCreated"),
      resource_added: t("postTypeResourceAdded"),
      user_post: t("postTypeUserPost"),
      user_followed: t("postTypeUserFollowed"),
      media_added: t("postTypeMediaAdded"),
    };

    // If type is defined and valid, use it
    if (type && types[type]) {
      return types[type];
    }

    // Intelligent detection based on post content and entity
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

    // Analyze post content for keywords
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

    // Default fallback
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

    // If type is defined and valid, use it
    if (type && colors[type]) {
      return colors[type];
    }

    // Intelligent detection based on entity type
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

    // Analyze post content for keywords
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

    // Default fallback
    return colors.user_post;
  };

  const renderPostContent = (post) => {
    const postContent = getPostContent(post);

    if (!postContent) {
      return (
        <Typography variant="body1" className={styles.postContent}>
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

    // Collect likely link targets in the order they appear in content
    // Convention of content templates:
    //   0 -> main entity (entityType/entityId)
    //   1 -> activity (if present)
    //   2 -> project (if present)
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

      // Push text before the quoted segment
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
    // Trailing text after last match
    if (lastIndex < postContent.length) parts.push(postContent.slice(lastIndex));

    // Secondary pass: linkify bare entity names (no quotes)
    // Build name->link pairs from pre-fetched targets if available
    const pairTargets = Array.isArray(post.linkNameTargets)
      ? post.linkNameTargets.filter((p) => p && p.name && p.to)
      : [];
    if (pairTargets.length > 0) {
      // Deduplicate by lowercase name and prefer the first path
      const seen = new Set();
      const pairs = [];
      for (const p of pairTargets) {
        const key = String(p.name).toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({ name: p.name, to: p.to });
        }
      }
      // Sort by name length desc to avoid partial overlaps
      pairs.sort((a, b) => b.name.length - a.name.length);

      // Word-char heuristic for Latin + Persian ranges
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
              // Boundary check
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

      // Replace plain string segments with linkified nodes
      for (let i = 0; i < parts.length; i++) {
        if (typeof parts[i] === "string") {
          const replaced = linkifyText(parts[i]);
          // If any replacement happened, replaced is array with Links
          if (Array.isArray(replaced) && replaced.length > 1) {
            parts.splice(i, 1, ...replaced);
            // Advance index over inserted nodes
            i += replaced.length - 1;
          }
        }
      }
    }

    return (
      <Typography variant="body1" className={styles.postContent}>
        {parts}
      </Typography>
    );
  };

  return (
    <div className={styles.postsContainer} dir={isRTL ? "rtl" : "ltr"}>
      <div className={styles.postsLayout}>
        {/* Main Content */}
        <div className={styles.mainContent}>
          {/* Navigation Tabs */}
          <Paper className={styles.tabsContainer}>
            <Tabs
              value={activeTab}
              onChange={(e, newValue) => setActiveTab(newValue)}
              indicatorColor="primary"
              textColor="primary"
              variant="fullWidth"
            >
              <Tab
                icon={<Article />}
                label={trans("myPosts") || "My Posts"}
                className={styles.tabItem}
              />
              <Tab
                icon={<TrendingUp />}
                label={trans("trending")}
                className={styles.tabItem}
              />
              <Tab
                icon={<People />}
                label={trans("following")}
                className={styles.tabItem}
                disabled={!currentUser}
              />
            </Tabs>
          </Paper>

          {/* Create Post */}
          {currentUser && activeTab === 0 && (
            <Card className={styles.createPostCard}>
              <CardContent>
                <Box className={styles.createPostHeader}>
                  <UserAvatar user={currentUser} size={48} />
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    placeholder={trans("shareYourThoughts")}
                    value={newPost}
                    onChange={(e) => setNewPost(e.target.value)}
                    className={styles.postInput}
                    variant="outlined"
                  />
                </Box>

                {/* Media Preview */}
                {selectedMedia.length > 0 && (
                  <Box className={styles.mediaPreview}>
                    {selectedMedia.map((media, index) => (
                      <Box key={index} className={styles.mediaPreviewItem}>
                        {media.type === "video" ? (
                          <video
                            src={media.preview}
                            className={styles.previewVideo}
                            controls
                          />
                        ) : (
                          <img
                            src={media.preview}
                            alt="Preview"
                            className={styles.previewImage}
                          />
                        )}
                        <IconButton
                          size="small"
                          className={styles.removeMediaButton}
                          onClick={() => removeMedia(index)}
                        >
                          <Close />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                )}

                <Box className={styles.createPostActions}>
                  <Box className={styles.mediaButtons}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      style={{ display: "none" }}
                      onChange={handleMediaSelect}
                    />
                    <IconButton
                      color="primary"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={mediaUploading || postCreating}
                      title={trans("uploadMedia")}
                    >
                      <PhotoCamera />
                    </IconButton>
                  </Box>

                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={
                      postCreating ? <CircularProgress size={20} /> : <Add />
                    }
                    onClick={handleCreatePost}
                    disabled={
                      (!newPost.trim() && selectedMedia.length === 0) ||
                      postCreating ||
                      mediaUploading
                    }
                    className={styles.postButton}
                  >
                    {postCreating ? trans("posting") : trans("postButton")}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Posts Feed */}
          <div className={styles.postsFeed}>
            {activeTab === 1 ? (
              // Trending tab - use PopularPosts component with pagination
              <PopularPosts limit={'unlimited'} />
            ) : loading ? (
              <Box className={styles.loadingContainer}>
                <CircularProgress size={50} />
                <Typography variant="h6" className={styles.loadingText}>
                  {t("loadingPosts")}
                </Typography>
              </Box>
            ) : posts.length === 0 ? (
              <Card className={styles.emptyState}>
                <CardContent className={styles.emptyContent}>
                  <Typography variant="h6" color="textSecondary">
                    {t("noPostsFound")}
                  </Typography>
                  <Typography variant="body2" color="textSecondary">
                    {activeTab === 2
                      ? t("noPostsFoundFollowing")
                      : activeTab === 0
                      ? t("noPostsFoundMy") || "No posts yet. Create your first post!"
                      : t("beFirstToPost")}
                  </Typography>
                </CardContent>
              </Card>
            ) : (
              posts.map((post, index) => (
                <Fade in={true} timeout={300 + index * 100} key={post.id}>
                  <Card
                    className={styles.postCard}
                    data-post-id={post.id}
                    style={
                      highlightedPostId === post.id
                        ? {
                            border: `2px solid ${primaryColor}`,
                            boxShadow:
                              `0 0 0 4px ${primaryColor}20, 0 2px 10px rgba(0,0,0,0.08)`,
                            transition: "box-shadow 300ms ease,border 300ms ease",
                          }
                        : undefined
                    }
                  >
                    <CardContent>
                      {/* Post Header */}
                      <Box className={styles.postHeader}>
                        <Box className={styles.postAuthor}>
                          <Link
                            to={`/users/${post.author?.id || "unknown"}`}
                            style={{ textDecoration: "none", color: "inherit" }}
                          >
                            <UserAvatar
                              user={
                                post.author || {
                                  username: "Unknown User",
                                  email: "unknown@example.com",
                                  id: "unknown",
                                }
                              }
                              size={44}
                              style={{ cursor: "pointer" }}
                            />
                          </Link>
                          <Box className={styles.authorInfo}>
                            <Link
                              to={`/users/${post.author?.id || "unknown"}`}
                              style={{
                                textDecoration: "none",
                                color: "inherit",
                              }}
                            >
                              <Typography
                                variant="subtitle1"
                                className={styles.authorName}
                                sx={{
                                  cursor: "pointer",
                                  "&:hover": { textDecoration: "underline" },
                                }}
                              >
                                {displayName(post.author)}
                              </Typography>
                            </Link>
                            <Box className={styles.postMeta}>
                              <Chip
                                label={getPostTypeLabel(post)}
                                size="small"
                                color={getPostTypeColor(post)}
                                className={styles.postTypeChip}
                              />
                              <Typography
                                variant="caption"
                                color="textSecondary"
                              >
                                {formatDate(post.createdAt)}
                              </Typography>
                            </Box>
                          </Box>
                        </Box>
                        {(() => {
                          // Check if user is logged in and has permission
                          if (!currentUser) {
                            return false;
                          }

                          const canEdit =
                            currentUser.email === post.author.email ||
                            currentUser.role === "Admin";

                          return canEdit;
                        })() && (
                          <IconButton
                            size="small"
                            onClick={(e) => handleMenuOpen(e, post)}
                            title="ویرایش و حذف پست"
                          >
                            <MoreVert />
                          </IconButton>
                        )}
                      </Box>

                      {/* Post Content */}
                      {renderPostContent(post)}

                      {/* Post Media */}
                      {post.mediaFiles && post.mediaFiles.length > 0 && (
                        <PostMedia mediaFiles={post.mediaFiles} />
                      )}

                      {/* Post Actions */}
                      <Divider className={styles.postDivider} />

                      <LikeComments
                        entityType="post"
                        entityId={post.id}
                        initialLikes={post.likes || 0}
                        initialComments={post.comments || []}
                        initialShares={post.shares || 0}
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
                        allowReplies={true}
                        compactMode={true}
                        inlineComments={true}
                        showShare={true}
                      />
                    </CardContent>
                  </Card>
                </Fade>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Post Menu */}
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
          <Button onClick={handleDeleteDialogClose}>{t("cancel")}</Button>
          <Button onClick={handleDeletePost} variant="contained" color="error">
            {t("delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

export default Posts;
