export interface Project {
  id: string;
  projectname: string;
  projectDomain?: string;
  description: {
    Objectives?: string;
    Scope?: string;
  };
  team: ProjectTeamMember[];
  creatorId: string;
  coverimage?: string;
  cover_image_url?: string;
  createdAt: string;
  updatedAt: string;
  visibility: 'public' | 'private';
  acl: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  schedule: ProjectSchedule;
}

export interface ProjectTeamMember {
  id?: string;
  userId?: string;
  name?: string;
  role: string;
  category: 'team';
  assignment: {
    targetUserId: string;
    masking: 'public' | 'private' | 'pending' | 'rejected';
    createdAt: string;
    updatedAt?: string;
  };
  updatedAt?: string;
}

export interface CreateProjectData {
  projectname: string;
  projectDomain?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
  };
  team?: ProjectTeamMember[];
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
  cover_image_url?: string;
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  budget?: number;
  currency?: string;
  location_lat?: number | null;
  location_lng?: number | null;
  location_address?: string | null;
  structured_address?: any | null;
  project_domain?: string;
  image_album?: any[];
  documents?: any[];
  assignment?: any;
}

export interface UpdateProjectData {
  projectname?: string;
  projectDomain?: string;
  description?: {
    Objectives?: string;
    Scope?: string;
  };
  team?: ProjectTeamMember[];
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  acl?: {
    view: string[];
    edit: string[];
    delete: string[];
  };
  schedule?: ProjectSchedule;
  coverimage?: string;
  cover_image_url?: string;
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  budget?: number;
  currency?: string;
  location_lat?: number | null;
  location_lng?: number | null;
  location_address?: string | null;
  structured_address?: any | null;
  project_domain?: string;
  image_album?: any[];
  documents?: any[];
  assignment?: any;
}

export interface ProjectFilters {
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  project_domain?: string;
  search?: string;
  creator_id?: string;
  page?: number;
  limit?: number;
  includeDrafts?: boolean;
}

export interface ProjectSchedule {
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
