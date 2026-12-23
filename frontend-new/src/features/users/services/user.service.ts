import { apiClient, normalizeAvatarUrl } from '@/utils/api';

/** Profile endpoints: prefer auth /me, with /api/v1/users for extended profile when available */
const AUTH_ME = '/auth/me';
const USERS = '/users';

class UserService {
  async getProfile(): Promise<any> {
    // Auth service owns the authenticated user identity
    try {
      const response = await apiClient.get(AUTH_ME);
      return response.data;
    } catch {
      const response = await apiClient.get(`${USERS}/me`);
      return response.data;
    }
  }

  async updateProfile(data: any, userId?: string): Promise<any> {
    const url = userId ? `/api/v1/admin/users/${userId}/profile` : '/auth/profile';
    const response = await apiClient.patch(url, data);
    return response.data;
  }

  async getAllUsers(): Promise<any> {
    const response = await apiClient.get('/users');
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.data || data?.users || []);
    return list.map((u: any) => ({
      ...u,
      avatar: normalizeAvatarUrl(u.avatar_url || u.avatar || u.avatarThumb, u.id),
      avatar_url: normalizeAvatarUrl(u.avatar_url || u.avatar || u.avatarThumb, u.id),
      avatarThumb: normalizeAvatarUrl(u.avatarThumb || u.avatar_url || u.avatar, u.id),
    }));
  }

  async followUser(userId: string): Promise<any> {
    const response = await apiClient.post(`/users/${userId}/follow`);
    return response.data;
  }

  async unfollowUser(userId: string): Promise<any> {
    const response = await apiClient.delete(`/users/${userId}/follow`);
    return response.data;
  }

  async getFollowing(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/following`);
    return response.data;
  }

  async getFollowers(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/followers`);
    return response.data;
  }

  async isFollowing(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/following/check`);
    return response.data;
  }

  async uploadAvatar(file: File, userId?: string): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const targetId = userId || 'me';
    const response = await apiClient.post(`${USERS}/${targetId}/avatar`, formData);
    return response.data;
  }

  async deleteAvatar(userId?: string): Promise<void> {
    const targetId = userId || 'me';
    await apiClient.delete(`${USERS}/${targetId}/avatar`);
  }

  async uploadCover(file: File, userId?: string): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const targetId = userId || 'me';
    const response = await apiClient.post(`${USERS}/${targetId}/cover`, formData);
    return response.data;
  }

  async deleteCover(userId?: string): Promise<void> {
    const targetId = userId || 'me';
    await apiClient.delete(`${USERS}/${targetId}/cover`);
  }

  async getSettings(): Promise<any> {
    const response = await apiClient.get(`${USERS}/me/settings`);
    return response.data;
  }

  async updateSettings(data: any): Promise<any> {
    const response = await apiClient.put(`${USERS}/me/settings`, data);
    return response.data;
  }

  async changePassword(data: { oldPassword?: string; newPassword?: string; password?: string }): Promise<void> {
    await apiClient.post(`${USERS}/me/password`, data);
  }

  async getSessions(): Promise<any> {
    const response = await apiClient.get(`${USERS}/me/sessions`);
    return response.data;
  }

  async revokeSession(sessionId: string): Promise<void> {
    await apiClient.delete(`${USERS}/me/sessions/${sessionId}`);
  }

  async revokeAllSessions(): Promise<void> {
    await apiClient.delete(`${USERS}/me/sessions`);
  }

  async enableMFA(): Promise<any> {
    const response = await apiClient.post('/auth/mfa/enable');
    return response.data;
  }

  async disableMFA(): Promise<void> {
    await apiClient.post('/auth/mfa/disable');
  }

  async deleteAccount(password: string): Promise<void> {
    await apiClient.post(`${USERS}/me/delete`, { password });
  }

  async disableAccount(): Promise<void> {
    await apiClient.post(`${USERS}/me/disable`);
  }

  async getNotificationPreferences(): Promise<any> {
    const response = await apiClient.get(`${USERS}/me/notifications`);
    return response.data;
  }

  async updateNotificationPreferences(data: any): Promise<any> {
    const response = await apiClient.put(`${USERS}/me/notifications`, data);
    return response.data;
  }

  async getPrivacySettings(): Promise<any> {
    const response = await apiClient.get(`${USERS}/me/privacy`);
    return response.data;
  }

  async updatePrivacySettings(data: any): Promise<any> {
    const response = await apiClient.put(`${USERS}/me/privacy`, data);
    return response.data;
  }

  async updateDisplayName(userId: string, data: {
    displayName?: string;
  }): Promise<any> {
    const response = await apiClient.put(`/api/v1/users/${userId}/display-name`, data);
    return response.data;
  }

  async getMyAssignments(): Promise<any> {
    const response = await apiClient.get('/users/me/assignments');
    return response.data;
  }

  async searchUsers(query: string, limit = 50, offset = 0): Promise<any> {
    const response = await apiClient.get('/users/search', {
      params: { q: query, limit, offset }
    });
    return response.data;
  }

  async getUserById(id: string): Promise<any> {
    const response = await apiClient.get(`/users/${id}`);
    return response.data;
  }

  async getLegalEntityTeam(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/team`);
    return response.data;
  }

  async getUserLegalTeamMemberships(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/legal-memberships`);
    return response.data;
  }

  async addLegalEntityTeamMember(userId: string, data: {
    targetUserId?: string;
    email?: string;
    role?: string;
    name?: string;
    masking?: 'public' | 'private' | 'rejected';
    roleStartDate?: string | null;
    roleEndDate?: string | null;
    description?: string | null;
  }): Promise<any> {
    const response = await apiClient.post(`/users/${userId}/team`, data);
    return response.data;
  }

  async updateLegalEntityTeamMember(userId: string, memberId: string, data: { role?: string; masking?: 'public' | 'private' | 'rejected'; roleStartDate?: string | null; roleEndDate?: string | null; description?: string | null }): Promise<any> {
    const response = await apiClient.patch(`/users/${userId}/team/${memberId}`, data);
    return response.data;
  }

  async deleteLegalEntityTeamMember(userId: string, memberId: string): Promise<any> {
    const response = await apiClient.delete(`/users/${userId}/team/${memberId}`);
    return response.data;
  }

  async getMyPlan(): Promise<any> {
    const response = await apiClient.get('/users/me/plan');
    return response.data;
  }
}

export default new UserService();
