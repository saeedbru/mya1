import type { Milestone, Task } from '../utils/schedule.utils';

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
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  status?: 'draft' | 'active' | 'completed' | 'archived';
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
  metadata?: ActivityMetadata;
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
  actual_start_date?: string;
  actual_finish_date?: string;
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
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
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
  editableOnly?: boolean;
}

export interface ActivitySchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  milestones?: Milestone[];
  tasks?: Task[];
  current?: Record<string, unknown>;
  baseline?: Record<string, unknown>;
  actuals?: Record<string, unknown>;
  actualStartDate?: string | null;
  actualFinishDate?: string | null;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, unknown>;
  activityMilestoneMap?: Record<string, unknown>;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
}

export interface ActivityAssignment {
  id?: string;
  userId?: string;
  name?: string;
  user?: { id?: string };
  masking?: string;
  status?: string;
  respondedAt?: string;
  role: 'creator' | 'coordinator' | 'editor' | 'member' | 'viewer' | 'other';
  displayRole?: string;
  assignment?: {
    masking: 'public' | 'private' | 'rejected';
    targetUserId?: string;
    updatedAt?: string;
  };
  targetUserId?: string;
  targetEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityMetadata {
  projectID?: string;
  coordinator?: string;
  coordinator_id?: string;
  start_date?: string | null;
  finish_date?: string | null;
  end_date?: string | null;
  assignments?: ActivityAssignment[];
  documents?: Record<string, unknown>[];
  image_album?: (string | { url?: string })[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  schedule?: ActivitySchedule;
  laborRows?: Record<string, unknown>[];
  [key: string]: unknown;
}

export interface ActivityDocumentData {
  id?: string;
  file?: string;
  file_url?: string;
  url?: string;
  title?: string;
  name?: string;
  fileName?: string;
  file_name?: string;
  original_name?: string;
  mimeType?: string;
  mime_type?: string;
  fileSize?: number;
  file_size?: number;
  description?: string;
  visibility?: string;
  uploadedBy?: string;
  uploadedAt?: string;
  [key: string]: unknown;
}
