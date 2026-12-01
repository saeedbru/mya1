export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginationResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T = any> {
  data: T;
  pagination?: PaginationResponse;
  error?: string;
  message?: string;
}

export interface User {
  id: string;
  email?: string;
  role: string;
  first_name?: string;
  last_name?: string;
}

export interface AuthenticatedRequest {
  user: User;
  requestId: string;
}
