export interface Activity {
  id: string;
  title?: string;
  projectID?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
    Deliverables?: string;
    SuccessCriteria?: string;
    RisksAssumptions?: string;
    OtherInformation?: string;
  };
  slug?: string;
  visibility: 'public' | 'private' | 'hidden';
  creator_id?: string;
  creator_email?: string;
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  parent_activity_id?: string;
  location_lat?: number;
  location_lng?: number;
  location_address?: string;
  cover_image_url?: string;
  createdAt: string;
  updatedAt: string;
  deleted_at?: string;
  start_date?: string;
  finish_date?: string;
  end_date?: string;
  date?: string;
  coordinator?: string;
  coordinator_id?: string;
  image_album?: any[];
  documents?: any[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  status?: 'draft' | 'active' | 'completed' | 'archived';
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
  metadata?: any;
  progress?: number;
  likes?: number;
  likedBy?: string[];
  comments?: number;
  comments_count?: number;
  views?: number;
}

export interface CreateActivityData {
  title?: string;
  projectID?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
    Deliverables?: string;
    SuccessCriteria?: string;
    RisksAssumptions?: string;
    OtherInformation?: string;
  };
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
  title?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
    Deliverables?: string;
    SuccessCriteria?: string;
    RisksAssumptions?: string;
    OtherInformation?: string;
  };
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
  project_id?: string;
  visibility?: 'public' | 'private' | 'hidden';
  search?: string;
  creator_id?: string;
  parent_activity_id?: string;
  page?: number;
  limit?: number;
  participated_user_id?: string;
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
}

export interface ActivityAssignment {
  role: 'creator' | 'coordinator' | 'editor' | 'member' | 'viewer' | 'other';
  assignment?: {
    masking: 'public' | 'private' | 'pending' | 'rejected';
    targetUserId?: string;
    updatedAt?: string;
  };
  targetUserId?: string;
  targetEmail?: string;
  createdAt: string;
  updatedAt: string;
}
