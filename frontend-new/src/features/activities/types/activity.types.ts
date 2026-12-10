export interface Activity {
  id: string;
  title?: string;
  projectID?: string;
  projectName?: string;
  creator_id?: string;
  creator_email?: string;
  description?: any;
  visibility?: 'public' | 'private' | 'hidden';
  type?: string;
  priority?: string;
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  dueDate?: string;
  parent_activity_id?: string;
  location_lat?: number;
  location_lng?: number;
  location_address?: string;
  cover_image_url?: string;
  createdAt: string;
  updatedAt: string;
  deleted_at?: string;
  start_date?: string;
  startDate?: string;
  finishDate?: string;
  endDate?: string;
  finish_date?: string;
  end_date?: string;
  date?: string;
  coordinator?: string;
  coordinator_id?: string;
  progress?: number;
  userAvatar?: string;
  userName?: string;
  image_album?: any[];
  documents?: any[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  status?: 'draft' | 'active' | 'completed' | 'archived';
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
  likes?: number;
  likedBy?: string[];
  comments_count?: number;
  comments?: number;
  views?: number;
}

export interface ActivityAssignment {
  id?: string;
  role: 'creator' | 'coordinator' | 'editor' | 'member' | 'viewer' | 'other';
  assignment?: {
    masking: 'public' | 'private' | 'rejected';
    targetUserId?: string;
    updatedAt?: string;
  };
  targetUserId?: string;
  targetEmail?: string;
  name?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateActivityData {
  title?: string;
  projectID?: string;
  description?: any;
  visibility?: 'public' | 'private' | 'hidden';
  planned_start_date?: string;
  planned_finish_date?: string;
  parent_activity_id?: string;
  location_lat?: number;
  location_lng?: number;
  location_address?: string;
  start_date?: string;
  finish_date?: string;
  coordinator?: string;
  coordinator_id?: string;
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
}

export interface UpdateActivityData {
  description?: any;
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  parent_activity_id?: string;
  location_lat?: number;
  location_lng?: number;
  location_address?: string;
  cover_image_url?: string;
  start_date?: string;
  finish_date?: string;
  end_date?: string;
  coordinator?: string;
  coordinator_id?: string;
  image_album?: any[];
  documents?: any[];
  acl?: any;
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
}

export interface ActivityFilters {
  projectID?: string;
  visibility?: 'public' | 'private' | 'hidden';
  search?: string;
  creator_id?: string;
  parent_activity_id?: string;
  page?: number;
  limit?: number;
}

export interface ActivitySchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  milestones?: any[];
  tasks?: any[];
  current?: any;
  baseline?: any;
  actuals?: any;
  lastUpdatedAt?: string;
  activityDateMap?: any;
  activityMilestoneMap?: any;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
  rootStartDate?: string | null;
  rootFinishDate?: string | null;
}
