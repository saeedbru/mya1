export interface LaborRow {
  id: string;
  project_id?: string;
  activity_id?: string;
  assignment_id?: string;
  user_id?: string;
  user_name?: string;
  date: string;
  hours: number;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateLaborRowData {
  project_id?: string;
  activity_id?: string;
  assignment_id?: string;
  user_id?: string;
  user_name?: string;
  date: string;
  hours: number;
  description?: string;
}

export interface UpdateLaborRowData {
  date?: string;
  hours?: number;
  description?: string;
  user_name?: string;
}

export interface LaborRowFilters {
  project_id?: string;
  activity_id?: string;
  user_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  limit?: number;
}

export interface LaborSummary {
  total_hours: number;
  by_project: Array<{
    project_id: string;
    project_name?: string;
    total_hours: number;
    row_count: number;
  }>;
  by_activity: Array<{
    activity_id: string;
    activity_name?: string;
    total_hours: number;
    row_count: number;
  }>;
  by_user: Array<{
    user_id: string;
    user_name?: string;
    total_hours: number;
    row_count: number;
  }>;
}
