import { apiClient } from '@/utils/api';

const getErrorMessage = (error: any, fallback = 'An error occurred'): string => {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors
      .map((item: any) => [item.field, item.message].filter(Boolean).join(': '))
      .join(' / ');
  }
  if (data?.message) return String(data.message);
  if (data?.error && typeof data.error === 'string' && data.error !== 'VALIDATION_ERROR') {
    return data.error;
  }
  if (Array.isArray(data?.errors) && data.errors[0]?.message) {
    return String(data.errors[0].message);
  }
  if (error?.message) return String(error.message);
  return fallback;
};

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  accessToken?: string;
  refreshToken?: string;
  token?: string;
  delivery?: { email: boolean; phone: boolean };
  smsDeliveryFailed?: boolean;
  emailDeliveryFailed?: boolean;
  user: {
    id: string;
    email: string;
    role: string;
    username?: string;
    name?: string;
    firstName?: string;
    lastName?: string;
  };
}

export interface RegisterData {
  email?: string;
  phone?: string;
  password: string;
  type: 'individual' | 'legal';
  firstName?: string;
  lastName?: string;
  companyName?: string;
  username?: string;
  name?: string;
  role?: string;
  captchaId?: string;
  captchaCode?: string;
  locale?: 'fa' | 'en';
  detectedLocale?: 'fa' | 'en';
}

export interface LoginData {
  email?: string;
  phone?: string;
  password: string;
  rememberMe?: boolean;
  captchaId?: string;
  captchaCode?: string;
}

export interface RefreshTokenData {
  refresh_token: string;
}

export interface MFASetupData {
  secret: string;
  qr_code: string;
  backup_codes: string[];
}

export interface MFAVerifyData {
  token: string;
}

function normalizeAuthResponse(data: any): any {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }

  const access_token = data.access_token || data.accessToken || data.token || '';
  const refresh_token = data.refresh_token || data.refreshToken || '';
  return {
    ...data,
    access_token,
    refresh_token,
  };
}

function toRegisterPayload(data: RegisterData) {
  const emailPrefix = data.email ? data.email.split('@')[0] : undefined;
  const safeGeneratedName = `user${Date.now().toString().slice(-6)}`;
  const generatedUsername = emailPrefix?.replace(/[^a-zA-Z0-9]/g, '').slice(0, 30);
  const name =
    data.name ||
    (data.type === 'legal'
      ? data.companyName || (emailPrefix && emailPrefix.length >= 2 ? emailPrefix : safeGeneratedName)
      : [data.firstName, data.lastName].filter(Boolean).join(' ').trim() ||
        (emailPrefix && emailPrefix.length >= 2 ? emailPrefix : safeGeneratedName));

  const username =
    data.username ||
    (generatedUsername && generatedUsername.length >= 3 ? generatedUsername : undefined) ||
    safeGeneratedName;

  return {
    // Joi rejects empty strings for optional fields, so omit whichever
    // contact method the user left blank.
    email: data.email?.trim() || undefined,
    phone: data.phone?.trim() || undefined,
    password: data.password,
    username,
    name,
    companyName: data.type === 'legal' ? data.companyName?.trim() || name : undefined,
    type: data.type || 'individual',
    locale: data.locale || undefined,
    detectedLocale: data.detectedLocale || undefined,
  };
}

class AuthService {
  async login(data: LoginData): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>('/auth/login', {
        // The auth-service login schema accepts `user` or `email`; `phone`
        // is not part of that schema. Send either identifier through `user`.
        user: data.phone || data.email,
        email: data.email || undefined,
        password: data.password,
        rememberMe: data.rememberMe,
        captchaId: data.captchaId,
        captchaCode: data.captchaCode,
      });
      return normalizeAuthResponse(response.data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Login failed'));
    }
  }

  async register(data: RegisterData): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>(
        '/auth/register',
        {
          ...toRegisterPayload(data),
          captchaId: data.captchaId,
          captchaCode: data.captchaCode,
        }
      );
      return normalizeAuthResponse(response.data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Registration failed'));
    }
  }

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Still clear local session even if server logout fails
    }
  }

  async refreshToken(data: RefreshTokenData): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>('/auth/refresh', {
        refreshToken: data.refresh_token,
        refresh_token: data.refresh_token,
      });
      return normalizeAuthResponse(response.data);
    } catch (error) {
      const message = getErrorMessage(error, 'Token refresh failed');
      const enhancedError = new Error(message) as any;
      enhancedError.status = (error as any)?.response?.status || (error as any)?.status;
      throw enhancedError;
    }
  }

  async getCurrentUser(): Promise<LoginResponse['user']> {
    const response = await apiClient.get('/auth/me');
    return response.data;
  }

  async setupMFA(): Promise<MFASetupData> {
    const response = await apiClient.post<MFASetupData>('/auth/mfa/setup');
    return response.data;
  }

  async enableMFA(data: MFAVerifyData): Promise<void> {
    await apiClient.post('/auth/mfa/enable', data);
  }

  async disableMFA(data: MFAVerifyData): Promise<void> {
    await apiClient.post('/auth/mfa/disable', data);
  }

  async verifyMFA(data: MFAVerifyData): Promise<LoginResponse> {
    const response = await apiClient.post<LoginResponse>('/auth/mfa/verify', data);
    return normalizeAuthResponse(response.data);
  }

  async forgotPassword(email?: string, captchaId?: string, captchaCode?: string, phone?: string, locale?: string): Promise<void> {
    await apiClient.post('/auth/forgot-password', { email, phone, captchaId, captchaCode, locale });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    await apiClient.post('/auth/reset-password', { token, password });
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    await apiClient.post('/auth/change-password', {
      currentPassword: oldPassword,
      newPassword: newPassword,
    });
  }

  async updateProfile(data: any): Promise<any> {
    const response = await apiClient.put('/auth/me/profile', data);
    return response.data;
  }

  async getUsers(filters?: any): Promise<any> {
    const response = await apiClient.get('/users', { params: filters });
    return response.data;
  }

  async getPublicUsers(): Promise<any> {
    const response = await apiClient.get('/users/public');
    return response.data;
  }

  async searchUsers(query: string): Promise<any> {
    const response = await apiClient.get('/users/search', { params: { q: query } });
    return response.data;
  }

  async getUserById(id: string): Promise<any> {
    const response = await apiClient.get(`/users/${id}`);
    return response.data;
  }

  async updateUser(id: string, data: any): Promise<any> {
    const response = await apiClient.put(`/users/${id}`, data);
    return response.data;
  }

  async deleteUser(id: string): Promise<void> {
    await apiClient.delete(`/users/${id}`);
  }

  async updateUserRole(id: string, role: string): Promise<any> {
    const response = await apiClient.patch(`/users/${id}/role`, { role });
    return response.data;
  }

  async createUser(data: { email?: string; phone?: string; password?: string; name?: string; username?: string; role?: string }): Promise<any> {
    const response = await apiClient.post('/users', data);
    return response.data;
  }

  async followUser(id: string): Promise<void> {
    await apiClient.post(`/users/${id}/follow`);
  }

  async unfollowUser(id: string): Promise<void> {
    await apiClient.delete(`/users/${id}/follow`);
  }

  async getFollowers(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/followers`);
    return response.data;
  }

  async getFollowing(userId: string): Promise<any> {
    const response = await apiClient.get(`/users/${userId}/following`);
    return response.data;
  }

  async getInbox(userId?: string): Promise<any> {
    const id = userId || 'me';
    const response = await apiClient.get(`/users/${id}/inbox`);
    return response.data;
  }

  async getSettings(key?: string): Promise<any> {
    const endpoint = key ? `/users/me/settings/${key}` : `/users/me/settings`;
    const response = await apiClient.get(endpoint);
    return response.data;
  }

  async updateSettings(data: any): Promise<any> {
    const response = await apiClient.put('/users/me/settings', data);
    return response.data;
  }

  async addInboxMessage(userId: string, data: any): Promise<any> {
    const response = await apiClient.post(`/users/${userId}/inbox`, data);
    return response.data;
  }

  async updateInboxMessage(userId: string, messageId: string, data: any): Promise<any> {
    const response = await apiClient.patch(`/users/${userId}/inbox/${messageId}`, data);
    return response.data;
  }

  async requestOTP(data: { phone?: string; email?: string; locale?: 'fa' | 'en'; delivery?: 'sms' | 'email'; initial?: boolean }): Promise<any> {
    const response = await apiClient.post('/auth/otp/request', { ...data, user: data.email || data.phone });
    return response.data;
  }

  async requestPendingEmail(data: { phone: string; email: string; locale?: 'fa' | 'en' }): Promise<void> {
    await apiClient.post('/auth/register/pending-email', data);
  }

  async changePendingEmail(data: { email: string; newEmail: string; password: string; locale: 'fa' | 'en' }): Promise<void> {
    try {
      await apiClient.post('/auth/register/change-email', data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not update the email'));
    }
  }

  async verifyOTP(data: { phone?: string; email?: string; code: string }): Promise<any> {
    // The auth-service OTP endpoint looks up accounts by the `user` field.
    const response = await apiClient.post('/auth/otp/verify', {
      user: data.email || data.phone,
      code: data.code,
    });
    return response.data;
  }

  async getCaptcha(retries = 2, baseDelay = 1000): Promise<{ id: string; svg: string }> {
    try {
      const response = await apiClient.get('/auth/captcha', { responseType: 'text' });
      const headerKey = Object.keys(response.headers).find((key) => key.toLowerCase() === 'x-captcha-id');
      const id = headerKey ? response.headers[headerKey] : '';
      return { id, svg: response.data };
    } catch (error: any) {
      const status = error?.response?.status || error?.status;
      if (status === 429 && retries > 0) {
        const retryAfter = parseInt(error?.response?.data?.retryAfter || String(baseDelay / 1000), 10) || Math.ceil(baseDelay / 1000);
        await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
        return this.getCaptcha(retries - 1, baseDelay * 2);
      }
      throw new Error(getErrorMessage(error, 'Failed to load CAPTCHA'));
    }
  }

  async verifyCaptcha(id: string, code: string): Promise<{ ok: boolean }> {
    const response = await apiClient.post('/auth/captcha/verify', { id, answer: code });
    return response.data;
  }
}

export default new AuthService();
