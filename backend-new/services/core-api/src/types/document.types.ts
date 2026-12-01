export interface Document {
  id: string;
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  file_url: string;
  title: string;
  visibility: 'public' | 'private' | 'restricted' | 'hidden';
  viewers: string[];
  uploaded_by: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  description?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface CreateDocumentData {
  file_url?: string;
  title: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
  viewers?: string[];
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  uploaded_by?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  description?: string;
}

export interface UpdateDocumentData {
  title?: string;
  description?: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
  viewers?: string[];
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface DocumentFilters {
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  visibility?: string;
  search?: string;
  page?: number;
  limit?: number;
}
