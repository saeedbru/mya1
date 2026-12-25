export interface ResourceUser {
  id?: string;
  userId?: string;
  role?: string;
  name?: string;
  email?: string;
  username?: string;
  category?: string;
  displayRole?: string;
  masking?: string;
  targetUserId?: string;
  addedAt?: string;
  user?: { id?: string };
  assignment?: {
    masking?: string;
    targetUserId?: string;
    updatedAt?: string;
  };
  [key: string]: unknown;
}

export interface Resource {
  id: string;
  title: string;
  description?: string;
  description_fa?: string;
  slug?: string;
  type: string;
  visibility: 'public' | 'private' | 'hidden';
  status: 'draft' | 'active' | 'completed' | 'archived';
  creator_id: string;
  creator_email?: string;
  file_url?: string;
  file_size?: number;
  file_mime_type?: string;
  external_url?: string;
  project_id?: string;
  activity_id?: string;
  cover_image_url?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
  metadata?: Record<string, unknown>;
  servicename?: string;
  provider?: string;
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  images?: (string | { url?: string })[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; updatedAt?: string; masking?: string };
  listing_price?: number;
  listing_currency?: string;
  listing_status?: 'not_for_sale' | 'for_sale';
  listing_notes?: string;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
  reserved_count?: number;
  views?: number;
}

export interface ResourceTransaction {
  id: string;
  resource_id: string;
  seller_id: string;
  buyer_id: string | null;
  price: number;
  quantity: number;
  buyer_masking: 'public' | 'private' | 'rejected';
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
  metadata?: Record<string, unknown>;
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
  quantity?: number;
}

export interface ResourceTransactionFilters {
  resource_id?: string;
  seller_id?: string;
  buyer_id?: string;
  status?: 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled' | 'reserved';
  page?: number;
  limit?: number;
}

export interface CreateResourceData {
  title: string;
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
  images?: (string | { url?: string })[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; updatedAt?: string };
  isDeliverable?: boolean;
  listing_price?: number;
  listing_currency?: string;
  listing_status?: 'not_for_sale' | 'for_sale';
  listing_notes?: string;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
  reserved_count?: number;
}

export interface UpdateResourceData {
  title?: string;
  description?: string;
  description_fa?: string;
  visibility?: 'public' | 'private' | 'hidden';
  status?: 'draft' | 'active' | 'completed' | 'archived';
  file_url?: string;
  external_url?: string;
  project_id?: string;
  activity_id?: string;
  cover_image_url?: string;
  servicename?: string;
  provider?: string;
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  images?: (string | { url?: string })[];
  users?: ResourceUser[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignment?: { status?: string; updatedAt?: string };
  metadata?: Record<string, unknown>;
  listing_price?: number;
  listing_currency?: string;
  listing_status?: 'not_for_sale' | 'for_sale';
  listing_notes?: string;
  offered_count?: number;
  sold_count?: number;
  available_count?: number;
  reserved_count?: number;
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
  editableOnly?: boolean;
}

export interface ResourceAssignment {
  status?: string;
  updatedAt?: string;
}
