export interface Document {
  id: string;
  title: string;
  file_url?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  visibility?: string;
  entity_type?: string;
  entity_id?: string;
  uploaded_by?: string;
  created_at?: string;
  updated_at?: string;
  description?: string;
}
