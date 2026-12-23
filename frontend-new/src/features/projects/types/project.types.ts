export type ProjectMilestone = {
  id?: string;
  name?: string;
  title?: string;
  plannedDate?: string;
  endDate?: string;
  date?: string;
  current?: boolean;
  [key: string]: unknown;
};

export type ProjectTask = {
  id?: string;
  name?: string;
  title?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  plannedDate?: string;
  plannedFinishDate?: string;
  assignees?: unknown[];
  [key: string]: unknown;
};

export type ProjectDocument = {
  id: string;
  name?: string;
  title?: string;
  url?: string;
  description?: string;
  fileName?: string;
  file?: string;
  file_url?: string;
  fileSize?: number;
  file_size?: number;
  file_name?: string;
  size?: number;
  uploadedBy?: string;
  uploaded_by?: string;
  uploadedAt?: string;
  uploaded_at?: string;
  created_at?: string;
  status?: string;
  visibility?: string;
  type?: string;
  [key: string]: unknown;
};

export interface ProjectDescription {
  Objectives?: string;
  Scope?: string;
  Deliverables?: string;
  SuccessCriteria?: string;
  RisksAssumptions?: string;
  OtherInformation?: string;
  [key: string]: string | undefined;
}

export interface Project {
  id: string;
  projectname: string;
  name?: string;
  title?: string;
  created_at?: string;
  projectDomain?: string;
  project_domain?: string;
  description: ProjectDescription;
  team: ProjectTeamMember[];
  creatorId: string;
  coverimage?: string;
  imageAlbum?: string[];
  createdAt: string;
  updatedAt: string;
  visibility: 'public' | 'private';
  status: 'draft' | 'active' | 'completed' | 'archived';
  address?: string;
  structuredAddress?: {
    country?: string;
    city?: string;
    addressLine?: string;
    [key: string]: unknown;
  };
  location?: {
    lat: number | null;
    lng: number | null;
    [key: string]: unknown;
  };
  likes?: number;
  likedBy?: string[];
  comments?: number;
  comments_count?: number;
  views?: number;
  acl: {
    view: string[];
    edit: string[];
    delete: string[];
    [key: string]: unknown;
  };
  schedule: ProjectSchedule;
  actual_start_date?: string | null;
  actual_finish_date?: string | null;
  documents?: ProjectDocument[] | string;
  cover_image_url?: string;
  image_album?: string[];
  creator_id?: string;
  assignments?: unknown[];
  [key: string]: unknown;
}

export type ProjectResponse = Project & {
  project?: Project;
};

export type ProjectListResponse = Project[] & {
  data?: Project[];
  projects?: Project[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
};

export interface ProjectTeamMember {
  id: string;
  userId: string;
  name?: string;
  username?: string;
  email?: string;
  role: string;
  displayRole?: string;
  category: 'team';
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string;
  assignment: {
    targetUserId: string;
    masking: 'public' | 'private' | 'rejected';
    createdAt: string;
    updatedAt?: string;
    [key: string]: unknown;
  };
  updatedAt?: string;
  user?: {
    id?: string;
    name?: string;
    username?: string;
    email?: string;
    [key: string]: unknown;
  };
  targetUserId?: string;
  masking?: string;
  [key: string]: unknown;
}

export interface ProjectPermissions {
  canEdit: boolean;
  canDelete: boolean;
  canAddMembers: boolean;
  canRemoveMembers: boolean;
  canCreatePosts: boolean;
  canCreateActivities: boolean;
  canManageResources: boolean;
  canManageSettings: boolean;
}

export interface ProjectSettings {
  allowMemberInvites: boolean;
  requireApproval: boolean;
  autoArchiveCompleted: boolean;
  notifyOnUpdates: boolean;
  defaultMemberRole: 'member' | 'viewer';
  allowGuestAccess: boolean;
  guestPermissions: ProjectPermissions;
  retentionPolicy: RetentionPolicy;
}

export interface RetentionPolicy {
  enabled: boolean;
  deleteAfterDays?: number;
  archiveAfterDays?: number;
}

export interface ProjectMetrics {
  totalMembers: number;
  totalActivities: number;
  totalResources: number;
  totalPosts: number;
  completedActivities: number;
  activeMembers: number;
  averageProgress: number;
  budgetSpent?: number;
  budgetRemaining?: number;
}

export interface CreateProjectData {
  projectname: string;
  ownerName?: string;
  projectDomain?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
    [key: string]: string | undefined;
  };
  team?: ProjectTeamMember[];
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
    [key: string]: unknown;
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
  [key: string]: unknown;
}

export interface UpdateProjectData {
  projectname?: string;
  ownerName?: string;
  projectDomain?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
    [key: string]: string | undefined;
  };
  team?: ProjectTeamMember[];
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
    [key: string]: unknown;
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
  address?: string;
  location?: {
    lat: number | null;
    lng: number | null;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface AddMemberData {
  userId: string;
  role: 'admin' | 'manager' | 'member' | 'viewer';
  masking?: 'public' | 'private' | 'rejected';
}

export interface AddTeamMemberData {
  userId?: string;
  name?: string;
  role: string;
  displayRole?: string;
  category?: string;
  assignment?: {
    masking?: 'public' | 'private' | 'rejected';
    targetUserId?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface ProjectSchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  actualStartDate?: string | null;
  actualFinishDate?: string | null;
  milestones?: ProjectMilestone[];
  tasks?: ProjectTask[];
  current?: ProjectMilestone;
  baseline?: Record<string, unknown>;
  actuals?: Record<string, unknown>;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, unknown>;
  activityMilestoneMap?: Record<string, string | number>;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
  [key: string]: unknown;
}

export interface UpdateMemberData {
  role: 'admin' | 'manager' | 'member' | 'viewer';
  permissions?: ProjectPermissions;
}

export interface ProjectFilters {
  ownerId?: string;
  type?: 'personal' | 'team' | 'organization';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  visibility?: 'public' | 'private' | 'organization';
  category?: string;
  tags?: string[];
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'created' | 'updated' | 'deadline' | 'progress';
  sortOrder?: 'asc' | 'desc';
  project_domain?: string;
  [key: string]: unknown;
}

export interface ProjectStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalMembers: number;
  totalActivities: number;
  totalResources: number;
  projectsThisWeek: number;
  projectsThisMonth: number;
  topProjects: Project[];
}
