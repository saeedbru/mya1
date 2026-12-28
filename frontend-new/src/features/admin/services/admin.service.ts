import { apiClient } from '@/utils/api';

export interface DashboardStats {
  totalUsers: number;
  totalProjects: number;
  totalPosts: number;
  activeAds: number;
  totalActivities: number;
  totalResources: number;
}

export interface AdminAd {
  id: string;
  title?: string;
  description?: string;
  imageUrl: string;
  linkUrl?: string;
  startDate?: string;
  endDate?: string;
  views: number;
  clicks: number;
  position: number;
  isActive: boolean;
}

export interface AdminSlide {
  id: string;
  title: string;
  image_url: string;
  link_url?: string;
  order: number;
  isActive: boolean;
  createdAt: string;
}

export interface LoginLog {
  id: string;
  user_id: string;
  email: string;
  username: string;
  name: string;
  display_name?: string;
  displayName?: string;
  role: string;
  token_hash: string;
  refresh_token_hash?: string;
  user_agent?: string;
  ip_address?: string;
  device_fingerprint?: string;
  expires_at: string;
  last_used_at: string;
  revoked_at?: string;
  revoked_reason?: string;
  created_at: string;
}

export interface LoginLogsResponse {
  data: LoginLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuditLog {
  id: string;
  actor_user_id?: string | null;
  actor_email?: string | null;
  actor_name?: string | null;
  action: string;
  target_type: string;
  target_id?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface AuditLogsResponse {
  data: AuditLog[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface GuestSession {
  id: string;
  session_id: string;
  device_fingerprint?: string;
  ip_address?: string;
  user_agent?: string;
  referrer?: string;
  landing_page: string;
  current_page: string;
  country_code?: string;
  city?: string;
  first_visit: string;
  last_activity: string;
  expires_at: string;
  page_views: number;
  is_bounce: boolean;
  status: 'active' | 'expired' | 'converted';
  converted_user_id?: string;
  converted_at?: string;
}

export interface GuestSessionsResponse {
  data: GuestSession[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminSmsLog {
  id: number;
  recipient: string;
  from_number?: string | null;
  message: string;
  status: 'success' | 'failed' | 'simulated';
  error?: string | null;
  created_at: string;
}

export interface AdminEmailLog {
  id: number;
  recipient: string;
  subject?: string | null;
  message: string;
  status: 'success' | 'failed' | 'simulated';
  error?: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  email?: string;
  phone?: string;
  name?: string;
  username?: string;
  role?: string;
  status?: string;
  profile_visibility?: string;
  last_login_at?: string | null;
  [key: string]: unknown;
}

export interface AdminUsersResponse {
  data: AdminUser[];
  pagination: {
    page: number;
    size: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminMutationResult {
  success?: boolean;
  message?: string;
  [key: string]: unknown;
}

export interface SmsSendResult extends AdminMutationResult {
  dev?: boolean;
  queued?: boolean;
}

class AdminService {
  async getDashboardStats(): Promise<DashboardStats> {
    const response = await apiClient.get('/api/v1/admin/stats');
    return response.data;
  }

  async getUsers(filters?: { search?: string; page?: number; size?: number }): Promise<AdminUsersResponse> {
    const response = await apiClient.get('/api/v1/admin/users', { params: filters });
    return response.data;
  }

  async updateUserRole(userId: string, role: string): Promise<AdminMutationResult> {
    const response = await apiClient.patch(`/api/v1/admin/users/${userId}/role`, { role });
    return response.data;
  }

  async createUser(data: { email: string; password?: string; name?: string; username?: string; role?: string }): Promise<AdminMutationResult> {
    const response = await apiClient.post('/auth/users', data);
    return response.data;
  }

  async deleteUser(userId: string): Promise<AdminMutationResult> {
    const response = await apiClient.delete(`/api/v1/admin/users/${userId}`);
    return response.data;
  }

  async resetUserPassword(userId: string, newPassword: string): Promise<AdminMutationResult> {
    const response = await apiClient.post(`/api/v1/admin/users/${userId}/password`, { newPassword });
    return response.data;
  }

  async updateUser(userId: string, data: { name?: string; email?: string; phone?: string; role?: string; status?: string }): Promise<AdminMutationResult> {
    const response = await apiClient.patch(`/api/v1/admin/users/${userId}`, data);
    return response.data;
  }

  async getAds(): Promise<AdminAd[]> {
    const response = await apiClient.get('/api/v1/admin/ads');
    return response.data;
  }

  async createAd(data: Partial<AdminAd>): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/ads', data);
    return response.data;
  }

  async updateAd(id: string, data: Partial<AdminAd>): Promise<any> {
    const response = await apiClient.put(`/api/v1/admin/ads/${id}`, data);
    return response.data;
  }

  async deleteAd(id: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/admin/ads/${id}`);
    return response.data;
  }

  async reorderAds(ads: { id: string; position: number }[]): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/ads/reorder', { ads });
    return response.data;
  }

  async getSlideshow(): Promise<AdminSlide[]> {
    const response = await apiClient.get('/api/v1/admin/slideshow');
    return response.data;
  }

  async createSlide(data: Partial<AdminSlide>): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/slideshow', data);
    return response.data;
  }

  async updateSlide(id: string, data: Partial<AdminSlide>): Promise<any> {
    const response = await apiClient.put(`/api/v1/admin/slideshow/${id}`, data);
    return response.data;
  }

  async deleteSlide(id: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/admin/slideshow/${id}`);
    return response.data;
  }

  async reorderSlides(slides: { id: string; order: number }[]): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/slideshow/reorder', { slides });
    return response.data;
  }

  async sendSms(data: { to: string; text: string }): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/sms/send', data);
    return response.data;
  }

  async getSmsLogs(): Promise<AdminSmsLog[]> {
    const response = await apiClient.get('/api/v1/admin/sms/logs');
    return response.data;
  }

  async getEmailLogs(): Promise<AdminEmailLog[]> {
    const response = await apiClient.get('/api/v1/admin/email/logs');
    return response.data;
  }

  async getSmsConfig(): Promise<{ api_key: string; from_number: string; sender_id: string; pattern_code: string; enabled: boolean }> {
    const response = await apiClient.get('/api/v1/admin/sms/config');
    return response.data;
  }

  async setSmsConfig(data: { api_key: string; from_number: string; sender_id: string; pattern_code: string; enabled: boolean }): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/sms/config', data);
    return response.data;
  }

  async sendEmail(data: { to: string; subject: string; text?: string; html?: string }): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/email/send', data);
    return response.data;
  }

  async getSmtpConfig(): Promise<{ host: string; port: number; user: string; pass: string; from: string }> {
    const response = await apiClient.get('/api/v1/admin/email/smtp');
    return response.data;
  }

  async setSmtpConfig(data: { host: string; port: number; user: string; pass: string; from: string }): Promise<any> {
    const response = await apiClient.post('/api/v1/admin/email/smtp', data);
    return response.data;
  }

  async getLoginLogs(params: { page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }): Promise<LoginLogsResponse> {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.search) queryParams.append('search', params.search);
    if (params.status) queryParams.append('status', params.status);
    if (params.startDate) queryParams.append('startDate', params.startDate);
    if (params.endDate) queryParams.append('endDate', params.endDate);
    if (params.sortBy) queryParams.append('sortBy', params.sortBy);
    if (params.sortOrder) queryParams.append('sortOrder', params.sortOrder);

    const response = await apiClient.get(`/api/v1/admin/login-logs?${queryParams.toString()}`);
    return response.data;
  }

  async revokeLoginLogSession(sessionId: string): Promise<any> {
    const response = await apiClient.post(`/api/v1/admin/login-logs/${sessionId}/revoke`);
    return response.data;
  }

  async getAuditLogs(params: { page?: number; limit?: number; search?: string; action?: string; targetType?: string; startDate?: string; endDate?: string }): Promise<AuditLogsResponse> {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.search) queryParams.append('search', params.search);
    if (params.action) queryParams.append('action', params.action);
    if (params.targetType) queryParams.append('targetType', params.targetType);
    if (params.startDate) queryParams.append('startDate', params.startDate);
    if (params.endDate) queryParams.append('endDate', params.endDate);

    const response = await apiClient.get(`/api/v1/admin/audit-logs?${queryParams.toString()}`);
    return response.data;
  }

  async getGuestSessions(params: { page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }): Promise<GuestSessionsResponse> {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.limit) queryParams.append('limit', params.limit.toString());
    if (params.search) queryParams.append('search', params.search);
    if (params.status) queryParams.append('status', params.status);
    if (params.startDate) queryParams.append('startDate', params.startDate);
    if (params.endDate) queryParams.append('endDate', params.endDate);
    if (params.sortBy) queryParams.append('sortBy', params.sortBy);
    if (params.sortOrder) queryParams.append('sortOrder', params.sortOrder);

    const response = await apiClient.get(`/api/v1/admin/guest-sessions?${queryParams.toString()}`);
    return response.data;
  }
}

export default new AdminService();
