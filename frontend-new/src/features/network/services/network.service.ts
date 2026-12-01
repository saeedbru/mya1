import { apiClient, normalizeAvatarUrl } from '@/utils/api';

const NETWORK_TIMEOUT = 15000;

export interface NetworkProfile {
  id: string;
  email: string;
  username?: string;
  name?: string;
  role?: string;
  type?: string;
  avatar_url?: string;
  bio?: string;
  created_at?: string;
}

class NetworkService {
  async followUser(userId: string): Promise<any> {
    const response = await apiClient.post(`/users/${userId}/follow`, undefined, { timeout: NETWORK_TIMEOUT });
    return response.data;
  }

  async unfollowUser(userId: string): Promise<any> {
    const response = await apiClient.delete(`/users/${userId}/follow`, { timeout: NETWORK_TIMEOUT });
    return response.data;
  }

  async getFollowers(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/followers`, { timeout: NETWORK_TIMEOUT });
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.data || data?.followers || []);
    return list.map((u: any) => ({
      ...u,
      avatar: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
      avatar_url: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
    }));
  }

  async getFollowing(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/following`, { timeout: NETWORK_TIMEOUT });
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.data || data?.following || []);
    return list.map((u: any) => ({
      ...u,
      avatar: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
      avatar_url: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
    }));
  }

  async getSuggestions(_userId: string): Promise<any> {
    const response = await apiClient.get('/network/suggestions', { timeout: NETWORK_TIMEOUT });
    const data = response.data;
    const list = Array.isArray(data) ? data : (data?.data || data?.suggestions || []);
    return list.map((u: any) => ({
      ...u,
      avatar: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
      avatar_url: normalizeAvatarUrl(u.avatar_url || u.avatar, u.id),
    }));
  }

  async getUserProfile(userId: string): Promise<NetworkProfile> {
    const response = await apiClient.get(`/users/${userId}`, { timeout: NETWORK_TIMEOUT });
    const data = response.data;
    return {
      ...data,
      avatar_url: normalizeAvatarUrl(data.avatar_url || data.avatar, data.id),
    };
  }
}

export default new NetworkService();
