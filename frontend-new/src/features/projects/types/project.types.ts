export interface Project {
  id: string;
  projectname: string;
  name?: string;
  title?: string;
  created_at?: string;
  projectDomain?: string;
  project_domain?: string;
  description: {
    Objectives?: string;
    Scope?: string;
    Deliverables?: string;
    SuccessCriteria?: string;
    RisksAssumptions?: string;
    OtherInformation?: string;
  };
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
  };
  location?: {
    lat: number | null;
    lng: number | null;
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
  };
  schedule: ProjectSchedule;
  actual_start_date?: string | null;
  actual_finish_date?: string | null;
  documents?: any[];
}

export interface ProjectTeamMember {
  id: string;
  userId: string;
  name?: string;
  username?: string;
  email?: string;
  role: string;
  displayRole?: string;
  category: 'team';
  assignment: {
    targetUserId: string;
    masking: 'public' | 'private' | 'rejected';
    createdAt: string;
    updatedAt?: string;
  };
  updatedAt?: string;
}

export interface ProjectPermissions {
  canEdit: boolean;
  canDelete: boolean;
  canAddMembers: boolean;
  canRemoveMembers: boolean;
  canManageSettings: boolean;
  canCreatePosts: boolean;
  canCreateActivities: boolean;
  canManageResources: boolean;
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
  };
  team?: ProjectTeamMember[];
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
}

export interface UpdateProjectData {
  projectname?: string;
  ownerName?: string;
  projectDomain?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
  };
  team?: ProjectTeamMember[];
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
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
  };
}

export interface ProjectSchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  actualStartDate?: string | null;
  actualFinishDate?: string | null;
  milestones?: any[];
  tasks?: any[];
  current?: any;
  baseline?: any;
  actuals?: any;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, any>;
  activityMilestoneMap?: any;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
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
