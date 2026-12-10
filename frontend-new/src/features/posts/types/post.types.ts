export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar?: string;
  authorAvatarThumb?: string;
  authorEmail?: string;
  authorRole: string;
  content: string;
  content_fa?: string;
  content_en?: string;
  images?: string[];
  videos?: string[];
  attachments?: Attachment[];
  tags?: string[];
  visibility: 'public' | 'private' | 'followers' | 'custom';
  visibilitySettings?: string[];
  projectId?: string;
  activityId?: string;
  resourceIds?: string[];
  projectName?: string;
  location?: string | { name?: string; address?: string };
  activityName?: string;
  entityId?: string;
  entityType?: string;
  entityData?: {
    title?: string;
    name?: string;
    servicename?: string;
    cover_image_url?: string;
    media_urls?: string[];
  };
  likes: number;
  comments: number;
  shares: number;
  isLiked: boolean;
  isBookmarked: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  pinned: boolean;
  status: 'draft' | 'active' | 'published' | 'archived' | 'deleted';
  metrics?: PostMetrics;
  canEdit?: boolean;
  canDelete?: boolean;
  canViewHistory?: boolean;
  type?: string;
}

export interface Attachment {
  id: string;
  name: string;
  type: 'image' | 'video' | 'document' | 'audio' | 'other';
  url: string;
  size: number;
  mimeType: string;
}

export interface PostMetrics {
  views: number;
  impressions: number;
  engagement: number;
  clickThroughRate: number;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar?: string;
  authorAvatarThumb?: string;
  authorEmail?: string;
  authorRole: string;
  content: string;
  parentId?: string;
  replyTo?: string;
  likes: number;
  isLiked: boolean;
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'hidden' | 'deleted';
  replies?: Comment[];
}

export interface CreatePostData {
  content: string;
  images?: File[];
  videos?: File[];
  attachments?: File[];
  tags?: string[];
  visibility?: 'public' | 'private' | 'followers' | 'custom';
  visibilitySettings?: string[];
  projectId?: string;
  activityId?: string;
  resourceIds?: string[];
  location?: Location;
  expiresAt?: string;
}

export interface UpdatePostData {
  content?: string;
  tags?: string[];
  visibility?: 'public' | 'private' | 'followers' | 'custom';
  visibilitySettings?: string[];
  location?: Location;
  expiresAt?: string;
  pinned?: boolean;
  status?: 'draft' | 'active' | 'published' | 'archived';
}

export interface CreateCommentData {
  content: string;
  postId: string;
  parentId?: string;
  replyTo?: string;
}

export interface UpdateCommentData {
  content?: string;
}

export interface PostFilters {
  authorId?: string;
  projectId?: string;
  activityId?: string;
  tags?: string[];
  visibility?: 'public' | 'private' | 'followers' | 'custom';
  status?: 'draft' | 'active' | 'published' | 'archived';
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface PostStats {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  totalShares: number;
  postsThisWeek: number;
  postsThisMonth: number;
  topPosts: Post[];
}

export interface Location {
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}