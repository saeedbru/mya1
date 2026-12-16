export type InboxType = 'activity' | 'project' | 'resource' | 'projectAssignment' | 'follow' | 'activityProjectLink' | 'role_assignment' | 'dm' | 'invitation' | 'notification' | 'request' | 'conversation' | 'teamAssignment';
export type MaskingValue = 'public' | 'private' | 'pending' | 'rejected';

export interface InboxItem {
  id: string;
  type: InboxType;
  item_id?: string;
  role?: string;
  to_email?: string;
  to_user_id?: string;
  from_email?: string;
  from_user_id?: string;
  message?: string;
  message_fa?: string;
  masking: MaskingValue;
  read_by?: string[];
  unread?: boolean;
  content_name?: string;
  meta?: Record<string, any>;
  legal_user_name?: string;
  roles?: string[];
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  title?: string;
  template_key?: string;
  template_params?: Record<string, any>;
  locale?: string;
  created_at: Date;
  updated_at: Date;
  accepted_at?: Date;
  rejected_at?: Date;
}

export interface CreateInboxItemData {
  type: InboxType;
  item_id?: string;
  role?: string;
  to_email?: string;
  to_user_id: string;
  from_email?: string;
  from_user_id?: string;
  message?: string;
  message_fa?: string;
  masking?: MaskingValue;
  meta?: Record<string, any>;
  content_name?: string;
  legal_user_name?: string;
  roles?: string[];
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  title?: string;
  template_key?: string;
  template_params?: Record<string, any>;
  locale?: string;
}

export interface UpdateInboxItemData {
  message?: string;
  message_fa?: string;
  masking?: MaskingValue;
  meta?: Record<string, any>;
  role?: string;
}

export interface InboxStats {
  total: number;
  unread: number;
  read: number;
  archived: number;
  by_type: Record<InboxType, number>;
}

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: Date;
}

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  avatar_url?: string;
  bio?: string;
  role?: string;
  organization_id?: string;
  is_following?: boolean;
  follower_count?: number;
  following_count?: number;
  created_at: Date;
}

export interface UserSuggestion extends UserProfile {
  score: number;
  score_breakdown: {
    mutual_connections: number;
    same_role: number;
    same_org: number;
    bio_completeness: number;
    avatar: number;
    recent_activity: number;
  };
}

export interface NetworkStats {
  followers_count: number;
  following_count: number;
  mutual_connections: number;
}

export interface FollowListParams {
  limit?: number;
  offset?: number;
}
