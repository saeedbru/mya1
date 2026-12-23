export interface ActivityDescription {
  Objectives?: string;
  Scope?: string;
  Deliverables?: string;
  SuccessCriteria?: string;
  RisksAssumptions?: string;
  OtherInformation?: string;
  DescriptionRounded?: string;
  Notes?: string;
  [key: string]: string | undefined;
}

export type ActivityMilestone = {
  id?: string;
  name?: string;
  title?: string;
  plannedDate?: string;
  endDate?: string;
  date?: string;
  current?: boolean;
  [key: string]: unknown;
};

export type ActivityTask = {
  id?: string;
  name?: string;
  title?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
  assignees?: unknown[];
  [key: string]: unknown;
};

export type ActivityDocument = {
  id: string;
  name?: string;
  title?: string;
  file?: string;
  fileName?: string;
  fileSize?: number;
  size?: number;
  url?: string;
  description?: string;
  uploadedBy?: string;
  uploaded_by?: string;
  uploadedAt?: string;
  type?: string;
  status?: string;
  visibility?: string;
  [key: string]: unknown;
};

export type ActivityAcl = {
  view?: string[];
  edit?: string[];
  delete?: string[];
  [key: string]: unknown;
};

export interface Activity {
  id: string;
  title?: string;
  projectID?: string;
  projectName?: string;
  creator_id?: string;
  creator_email?: string;
  description?: string | ActivityDescription;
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
  image_album?: string[];
  documents?: ActivityDocument[] | string;
  acl?: ActivityAcl;
  status?: 'draft' | 'active' | 'completed' | 'archived';
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
  likes?: number;
  likedBy?: string[];
  comments_count?: number;
  comments?: number;
  views?: number;
  [key: string]: unknown;
}

export interface ActivityAssignment {
  id?: string;
  role: 'creator' | 'coordinator' | 'editor' | 'member' | 'viewer' | 'other';
  displayRole?: string;
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string;
  assignment?: {
    masking: 'public' | 'private' | 'rejected';
    targetUserId?: string;
    updatedAt?: string;
    [key: string]: unknown;
  };
  targetUserId?: string;
  targetEmail?: string;
  name?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
    [key: string]: unknown;
  };
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CreateActivityData {
  title?: string;
  projectID?: string;
  description?: string | ActivityDescription;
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
  image_album?: string[];
  documents?: ActivityDocument[];
  status?: 'draft' | 'active' | 'completed' | 'archived';
  [key: string]: unknown;
}

export interface UpdateActivityData {
  title?: string;
  description?: string | ActivityDescription;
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
  image_album?: string[];
  documents?: ActivityDocument[];
  acl?: ActivityAcl;
  assignments?: ActivityAssignment[];
  schedule?: ActivitySchedule;
  [key: string]: unknown;
}

export interface ActivityFilters {
  projectID?: string;
  visibility?: 'public' | 'private' | 'hidden';
  search?: string;
  creator_id?: string;
  parent_activity_id?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
  [key: string]: unknown;
}

export type ActivityResponse = Activity & {
  activity?: Activity;
};

export type ActivityListResponse = Activity[] & {
  data?: Activity[];
  activities?: Activity[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
};

export interface ActivitySchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  actualStartDate?: string | null;
  actualFinishDate?: string | null;
  milestones?: ActivityMilestone[];
  tasks?: ActivityTask[];
  current?: ActivityMilestone;
  baseline?: Record<string, unknown>;
  actuals?: Record<string, unknown>;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, unknown>;
  activityMilestoneMap?: Record<string, string | number>;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
  rootStartDate?: string | null;
  rootFinishDate?: string | null;
  [key: string]: unknown;
}
