export interface Resource {
  id: string;
  title: string;
  resourcename?: string;
  name?: string;
  description?: string;
  description_fa?: string;
  slug?: string;
  type: string;
  visibility: 'public' | 'private' | 'hidden';
  status: 'draft' | 'active' | 'completed' | 'archived';
  creator_id: string;
  creator_email?: string;
  creatorEmail?: string;
  creatorId?: string;
  createdBy?: string;
  created_by?: string;
  file_url?: string;
  file_size?: number;
  file_mime_type?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  version?: string;
  external_url?: string;
  project_id?: string;
  activity_id?: string;
  cover_image_url?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  expires_at?: string;
  metadata?: ResourceMetadata;
  servicename?: string;
  provider?: string;
  image_album?: string[];
  documents?: ResourceDocument[];
  images?: ResourceImage[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; updatedAt?: string };
  assignments?: ResourceAssignment[];
  likes?: number;
  likedBy?: string[];
  comments?: number;
  commentsCount?: number;
  views?: number;
  tags?: string[];
  listing_price?: number;
  listing_currency?: string;
  listing_status?: 'not_for_sale' | 'for_sale';
  listing_notes?: string;
  is_featured?: boolean;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
  reserved_count?: number;
}

export interface ResourceTransaction {
  id: string;
  resource_id: string;
  seller_id: string;
  buyer_id: string | null;
  price: number;
  quantity?: number;
  buyer_masking?: 'public' | 'private' | 'rejected';
  currency: string;
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled' | 'reserved';
  notes?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface CreateResourceListingData {
  price: number;
  currency?: string;
  notes?: string;
}

export interface UpdateResourceListingData {
  price?: number;
  currency?: string;
  listing_status?: 'not_for_sale' | 'for_sale';
  notes?: string;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
  reserved_count?: number;
  buyer_id?: string;
}

export interface CreateResourceTransactionData {
  resource_id: string;
  buyer_id: string;
  price: number;
  currency?: string;
  notes?: string;
}

export interface UpdateResourceTransactionData {
  status: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled' | 'reserved';
  price?: number | null;
  currency?: string;
  notes?: string;
}

export interface ResourceTransactionFilters {
  resource_id?: string;
  seller_id?: string;
  buyer_id?: string;
  status?: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled' | 'reserved';
  page?: number;
  limit?: number;
}

export interface ResourceDocument {
  id: string;
  file: string;
  title: string;
  name?: string;
  originalName?: string;
  uploadedAt: string;
  uploaded_by?: string;
  uploadedBy?: string;
  fileSize?: number;
  mimeType?: string;
  visibility?: string;
}

export interface ResourceImage {
  id: string;
  url: string;
  originalName: string;
  uploadedAt: string;
  uploadedBy?: string;
  fileSize?: number;
  mimeType?: string;
}

export interface ResourceUser {
  userId: string;
  user_id?: string;
  id?: string;
  role: string;
  name?: string;
  username?: string;
  email?: string;
  addedAt: string;
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string;
  user?: {
    id?: string;
    name?: string;
    displayName?: string;
    display_name?: string;
    username?: string;
    email?: string;
  };
  assignment?: {
    status?: string;
    masking?: string;
    updatedAt?: string;
  };
}

export interface ResourceAssignment {
  id?: string;
  role: string;
  targetUserId: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ResourceMetadata {
  dimensions?: {
    width: number;
    height: number;
  };
  duration?: number;
  pages?: number;
  author?: string;
  language?: string;
  codec?: string;
  bitrate?: number;
  custom?: Record<string, unknown>;
  isDeliverable?: boolean;
  marketplaceAvailableItemNotes?: Record<string, string>;
}

export interface ResourcePermissions {
  canView: boolean;
  canDownload: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canShare: boolean;
  canComment: boolean;
}

export interface CreateResourceData {
  title: string;
  file?: File;
  description?: string;
  description_fa?: string;
  type?: string;
  visibility?: 'public' | 'private' | 'hidden';
  file_url?: string;
  external_url?: string;
  project_id?: string;
  activity_id?: string;
  servicename?: string;
  provider?: string;
  images?: string[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; masking?: string };
  isDeliverable?: boolean;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
}

export interface UpdateResourceData {
  title?: string;
  description?: string;
  description_fa?: string;
  type?: string;
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  file_url?: string;
  external_url?: string;
  project_id?: string;
  activity_id?: string;
  cover_image_url?: string;
  servicename?: string;
  provider?: string;
  image_album?: string[];
  documents?: ResourceDocument[];
  images?: ResourceImage[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; masking?: string };
  metadata?: ResourceMetadata;
}

export interface ResourceFilters {
  type?: string;
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  project_id?: string;
  activity_id?: string;
  creator_id?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: string;
  editableOnly?: boolean;
}

export interface ResourceAssignment {
  id?: string;
  role: string;
  targetUserId: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}
