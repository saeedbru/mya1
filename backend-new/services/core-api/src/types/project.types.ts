import type { Milestone, Task } from '../utils/schedule.utils';

export interface Project {
  id: string;
  projectname: string;
  projectDomain?: string;
  project_domain?: string;
  description: {
    Objectives?: string;
    Scope?: string;
  };
  team: ProjectTeamMember[];
  creatorId: string;
  creator_id?: string;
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
  documents?: Array<{ title?: string; id?: string | number; file?: string; file_url?: string; url?: string; [key: string]: unknown }>;
  settings?: Record<string, unknown>;
}

export interface ProjectTeamMember {
  id?: string;
  userId?: string;
  name?: string;
  role: string;
  displayRole?: string;
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string;
  user?: {
    id?: string;
    name?: string;
    display_name?: string | null;
    displayName?: string | null;
    username?: string;
    email?: string;
  };
  category: 'team';
  assignment: {
    targetUserId: string;
    masking: 'public' | 'private' | 'rejected';
    createdAt?: string;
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
  structured_address?: Record<string, unknown> | null;
  project_domain?: string;
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  assignment?: Record<string, unknown>;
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
  structured_address?: Record<string, unknown> | null;
  project_domain?: string;
  image_album?: (string | { url?: string })[];
  imageAlbum?: unknown[];
  documents?: Record<string, unknown>[];
  assignment?: Record<string, unknown>;
  location?: { lat?: number | null; lng?: number | null; address?: string | null } | null;
  address?: string | null;
  __mediaChangeType?: string;
  __addedMediaUrls?: string[];
  __removedMediaUrls?: string[];
  settings?: Record<string, unknown>;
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
  editableOnly?: boolean;
}

export interface ProjectSchedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  milestones?: Milestone[];
  tasks?: Task[];
  current?: Record<string, unknown>;
  baseline?: Record<string, unknown>;
  actuals?: Record<string, unknown>;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, unknown>;
  activityMilestoneMap?: Record<string, unknown>;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
}
