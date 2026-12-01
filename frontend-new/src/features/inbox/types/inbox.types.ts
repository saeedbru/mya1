export interface InboxItem {
  id: string;
  type: string;
  item_id?: string;
  role?: string;
  to_email?: string;
  to_user_id?: string;
  from_email?: string;
  from_user_id?: string;
  message: string;
  message_fa?: string;
  status?: string;
  read_by?: string[];
  unread?: boolean;
  content_name?: string;
  meta?: Record<string, any>;
  legal_user_name?: string;
  roles?: string[];
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  created_at?: string;
  updated_at?: string;
  display_name?: string;
  assignment?: any;
}

export interface InboxStats {
  total: number;
  unread: number;
  read: number;
  archived: number;
  by_type: Record<string, number>;
}

export type InboxFilter = 'all' | 'unread' | 'read';
