import { apiClient, normalizeAvatarUrl } from '@/utils/api';
import { getUserDisplayName } from '@/utils/userDisplayName';

const BASE = '/api/v1/posts';

export function normalizePost(row: any): any {
  if (!row || typeof row !== 'object') return row;
  const author = row.author && typeof row.author === 'object' ? row.author : {};
  const toMediaUrl = (url: any) => {
    if (typeof url !== 'string') return url;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    if (url.startsWith('/media/')) return url;
    if (url.startsWith('/uploads/')) return url;
    return url;
  };
  const media = Array.isArray(row.media_urls)
    ? row.media_urls.map((item: any) => (typeof item === 'string' ? toMediaUrl(item) : item))
    : [];
  const videoExtensions = /\.(mp4|webm|mov|avi|mkv|m4v|ogg)(\?.*)?$/i;
  const isVideoUrl = (url: any) => {
    if (typeof url === 'string') return videoExtensions.test(url);
    if (url && typeof url === 'object') return videoExtensions.test(url.url || '');
    return false;
  };
  const images = Array.isArray(row.images)
    ? row.images.map((item: any) => (typeof item === 'string' ? toMediaUrl(item) : item))
    : media.filter((item: any) => !isVideoUrl(item));
  const videos = Array.isArray(row.videos)
    ? row.videos.map((item: any) => (typeof item === 'string' ? toMediaUrl(item) : item))
    : media.filter((item: any) => isVideoUrl(item));
  const rowCover = toMediaUrl(row.cover_image_url || row.coverImageUrl || row.coverimage || '');
  const entityData = row.entityData && typeof row.entityData === 'object' ? {
    ...row.entityData,
    cover_image_url: toMediaUrl(row.entityData.cover_image_url) || rowCover || undefined,
    media_urls: Array.isArray(row.entityData.media_urls)
      ? row.entityData.media_urls.map((item: any) => {
          if (typeof item === 'string') return toMediaUrl(item);
          if (item && typeof item === 'object') return item.url || item.file_url || item.src || '';
          return '';
        }).filter((item: string) => !!item)
      : row.entityData.media_urls,
  } : (row.entityData || (rowCover ? { cover_image_url: rowCover, media_urls: [] } : row.entityData));

  // Standalone posts store their own media in media_urls/images/videos.
  // Normalize those into entityData so all post components can render them
  // from a single source (they currently only read entityData.media_urls).
  // NOTE: images/videos are derived subsets of media_urls, so dedupe to
  // avoid rendering the same file twice.
  const standaloneMediaSet = new Set<string>();
  for (const list of [media, images, videos]) {
    for (const item of list) {
      if (typeof item === 'string' && item) standaloneMediaSet.add(item);
    }
  }
  const standaloneMedia = Array.from(standaloneMediaSet);
  const existingEntityMedia = Array.isArray(entityData?.media_urls)
    ? entityData.media_urls
    : [];
  const mergedEntityMedia = existingEntityMedia.length > 0
    ? existingEntityMedia
    : standaloneMedia;
  const normalizedEntityData = mergedEntityMedia.length > 0
    ? {
        ...(entityData || {}),
        cover_image_url: entityData?.cover_image_url || mergedEntityMedia[0] || '',
        media_urls: mergedEntityMedia,
      }
    : entityData;
  return {
    ...row,
    authorName: row.displayName || row.display_name || row.authorName || row.author_name || getUserDisplayName(author, '') || 'Unknown',
    authorUsername: row.authorUsername || row.author_username || author.username || '',
    authorAvatar: normalizeAvatarUrl(row.authorAvatar || row.author_avatar || author.avatar || '', row.authorId || row.user_id || row.author?.id || ''),
    authorAvatarThumb: normalizeAvatarUrl(row.authorAvatarThumb || row.author_avatar_thumb || author.avatarThumb || '', row.authorId || row.user_id || row.author?.id || ''),
    authorRole: row.authorRole || row.author_role || author.role || '',
    authorEmail: row.authorEmail || row.author_email || author.email || '',
    likes: typeof row.likes === 'number' ? row.likes : (typeof row.likes_count === 'number' ? row.likes_count : 0),
    comments: typeof row.comments === 'number' ? row.comments : (typeof row.comments_count === 'number' ? row.comments_count : 0),
    shares: typeof row.shares === 'number' ? row.shares : (typeof row.shares_count === 'number' ? row.shares_count : 0),
    bookmarks: typeof row.bookmarks === 'number' ? row.bookmarks : (typeof row.bookmarks_count === 'number' ? row.bookmarks_count : 0),
    isLiked: typeof row.isLiked === 'boolean' ? row.isLiked : false,
    isBookmarked: typeof row.isBookmarked === 'boolean' ? row.isBookmarked : false,
    createdAt: row.createdAt || row.created_at,
    updatedAt: row.updatedAt || row.updated_at,
    images,
    videos,
    attachments: Array.isArray(row.attachments) ? row.attachments : [],
    media: Array.isArray(row.media) ? row.media.map((item: any) => (typeof item === 'string' ? toMediaUrl(item) : item)) : media,
    authorId: row.authorId || row.user_id || row.author?.id || '',
    projectName: row.projectName || row.project_name || '',
    activityName: row.activityName || row.activity_name || '',
    projectId: row.projectId || row.project_id || '',
    activityId: row.activityId || row.activity_id || '',
    resourceId: row.resourceId || row.resource_id || (Array.isArray(row.resourceIds) ? row.resourceIds[0] : ''),
    resourceIds: Array.isArray(row.resourceIds) ? row.resourceIds : (row.resourceId ? [row.resourceId] : []),
    entityId: row.entityId || row.entity_id || '',
    entityType: row.entityType || row.entity_type || '',
entityData: normalizedEntityData,
  };
}

function normalizeComment(row: any): any {
  if (!row || typeof row !== 'object') return row;
  return {
    ...row,
    comment: row.comment || row.content || '',
    authorName: row.displayName || row.display_name || row.authorName || row.author_name || row.username || row.user_email || 'Unknown',
    authorUsername: row.authorUsername || row.author_username || '',
    authorAvatar: row.authorAvatar || row.author_avatar || '',
    authorAvatarThumb: row.authorAvatarThumb || row.author_avatar_thumb || '',
    authorRole: row.authorRole || row.author_role || '',
    authorEmail: row.authorEmail || row.author_email || row.user_email || '',
    authorId: row.authorId || row.user_id || '',
    likes: typeof row.likes === 'number' ? row.likes : (typeof row.likes_count === 'number' ? row.likes_count : 0),
    isLiked: typeof row.isLiked === 'boolean' ? row.isLiked : false,
    likedBy: Array.isArray(row.likedBy) ? row.likedBy : [],
    parentId: row.parentId || row.parent_id || null,
    createdAt: row.createdAt || row.created_at,
    updatedAt: row.updatedAt || row.updated_at,
    replies: Array.isArray(row.replies) ? row.replies : [],
  };
}

export function normalizePosts(data: any): any[] {
  if (Array.isArray(data)) return data.map(normalizePost);
  if (data && Array.isArray(data.data)) return data.data.map(normalizePost);
  if (data && Array.isArray(data.posts)) return data.posts.map(normalizePost);
  return [];
}

export function normalizeComments(data: any): any[] {
  if (Array.isArray(data)) return data.map(normalizeComment);
  if (data && Array.isArray(data.data)) return data.data.map(normalizeComment);
  if (data && Array.isArray(data.comments)) return data.comments.map(normalizeComment);
  return [];
}

class PostService {
  async getPosts(filters?: any): Promise<any> {
    const response = await apiClient.get(BASE, { params: filters });
    const normalized = normalizePosts(response.data);
    return { ...response.data, data: normalized, posts: normalized };
  }

  async getPost(postId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${postId}`);
    return normalizePost(response.data);
  }

  async getPostVersions(postId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${postId}/versions`);
    return Array.isArray(response.data) ? response.data : (response.data?.data || []);
  }

  async createPost(data: any): Promise<any> {
    const hasFiles =
      (data?.image instanceof File) ||
      (data?.file instanceof File) ||
      (Array.isArray(data?.images) && data.images.some((item: any) => item instanceof File)) ||
      (Array.isArray(data?.videos) && data.videos.some((item: any) => item instanceof File)) ||
      (Array.isArray(data?.attachments) && data.attachments.some((item: any) => item instanceof File));

    if (hasFiles) {
      const formData = new FormData();
      Object.entries(data || {}).forEach(([key, value]) => {
        if (value === undefined || value === null) return;
        if (value instanceof File) {
          formData.append(key, value);
        } else if (Array.isArray(value) && value.length > 0 && value[0] instanceof File) {
          value.forEach((file) => formData.append(`${key}[]`, file));
        } else if (typeof value === 'object') {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      });
      const response = await apiClient.post(BASE, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return normalizePost(response.data);
    }

    const response = await apiClient.post(BASE, data);
    return normalizePost(response.data);
  }

  async uploadMedia(files: File[]): Promise<any> {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });
    const response = await apiClient.post(`${BASE}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async updatePost(postId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${postId}`, data);
    return normalizePost(response.data);
  }

  async deletePost(postId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${postId}`);
  }

  async likePost(postId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/like`);
    return response.data;
  }

  async unlikePost(postId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${postId}/like`);
    return response.data;
  }

  async bookmarkPost(postId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/bookmark`);
    return response.data;
  }

  async unbookmarkPost(postId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${postId}/bookmark`);
    return response.data;
  }

  async sharePost(postId: string, platform?: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/share`, { platform });
    return response.data;
  }

  async sharePostWithUser(postId: string, targetUserEmail: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/share`, { target_user_email: targetUserEmail });
    return response.data;
  }

  async pinPost(postId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/pin`);
    return response.data;
  }

  async unpinPost(postId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${postId}/pin`);
    return response.data;
  }

  async getComments(postId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/${postId}/comments`, { params: filters });
    const normalized = normalizeComments(response.data);
    return { ...response.data, data: normalized, comments: normalized };
  }

  async addComment(postId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${postId}/comments`, data);
    return normalizeComment(response.data);
  }

  async updateComment(postId: string, commentId: string, data: any): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${postId}/comments/${commentId}`, data);
    return normalizeComment(response.data);
  }

  async deleteComment(postId: string, commentId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${postId}/comments/${commentId}`);
  }

  async likeComment(commentId: string): Promise<any> {
    const response = await apiClient.post(`/api/v1/comments/${commentId}/like`);
    return response.data;
  }

  async unlikeComment(commentId: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/comments/${commentId}/like`);
    return response.data;
  }

  async getStats(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/stats`, { params: filters });
    return response.data;
  }

  async getPopularPosts(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/popular`, { params: filters });
    const normalized = normalizePosts(response.data);
    return { ...response.data, data: normalized, posts: normalized };
  }

  async getBookmarks(): Promise<any[]> {
    const response = await apiClient.get('/api/v1/users/me/bookmarks', { params: { entity_type: 'post' } });
    return response.data || [];
  }

  async searchPosts(query: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/search`, {
      params: { q: query, ...filters },
    });
    const normalized = normalizePosts(response.data);
    return { ...response.data, data: normalized, posts: normalized };
  }

  async getMyPosts(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/my-posts`, { params: filters });
    const normalized = normalizePosts(response.data);
    return { ...response.data, data: normalized, posts: normalized };
  }

  async getShareRecipients(postId: string): Promise<any[]> {
    const response = await apiClient.get(`/post/${postId}/shares/recipients`);
    return response.data?.recipients || [];
  }
}

export default new PostService();
