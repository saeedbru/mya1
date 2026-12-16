import { apiClient } from '@/utils/api';

export interface UserSettings {
  id?: string;
  user_id?: string;
  email_notifications?: boolean;
  push_notifications?: boolean;
  in_app_notifications?: boolean;
  project_updates?: boolean;
  activity_reminders?: boolean;
  mentions?: boolean;
  comments?: boolean;
  system_alerts?: boolean;
  show_email_profile?: boolean;
  show_phone_profile?: boolean;
  show_location_profile?: boolean;
  show_online_status?: boolean;
  language?: string;
  timezone?: string;
  theme?: string;
  [key: string]: unknown;
}

class SettingsService {
  async getSystemSetting(key: string): Promise<unknown> {
    const response = await apiClient.get(`/settings/${key}`);
    return response.data;
  }

  async setSystemSetting(key: string, value: unknown): Promise<unknown> {
    const response = await apiClient.patch(`/settings/${key}`, { value });
    return response.data;
  }

  async getAllSystemSettings(): Promise<unknown> {
    const response = await apiClient.get('/settings');
    return response.data;
  }

  async getUserSettings(userId: string): Promise<UserSettings> {
    const response = await apiClient.get(`/users/${userId}/settings`);
    return response.data;
  }

  async updateUserSettings(userId: string, settings: Partial<UserSettings>): Promise<unknown> {
    const response = await apiClient.put(`/users/${userId}/settings`, settings);
    return response.data;
  }

  async getSystemLogo(): Promise<{ logo: string | null }> {
    const response = await apiClient.get('/settings/logo');
    const data = response.data;
    if (data && typeof data === 'object' && 'logo' in data) {
      return data as { logo: string | null };
    }
    if (data && typeof data === 'object' && 'data' in data) {
      const inner = (data as { data?: { value?: string | null } }).data;
      if (inner && typeof inner === 'object' && 'value' in inner) {
        return { logo: inner.value ?? null };
      }
    }
    return { logo: null };
  }

  async deleteSystemLogo(): Promise<{ logo: null }> {
    const response = await apiClient.patch('/settings/logo');
    return response.data;
  }

  async uploadLogo(file: File): Promise<{ logo: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/settings/logo', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  }
}

export default new SettingsService();
