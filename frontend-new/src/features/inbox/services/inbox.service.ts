import { apiFetch } from '@/utils/api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export interface InboxItem {
  id: string;
  to_email?: string;
  to_user_id?: string;
  type: string;
  item_id?: string;
  role?: string;
  message: string;
  message_fa?: string;
  status?: string;
  display_name?: string;
  assignment?: any;
  created_at?: string;
  updated_at?: string;
  read_by?: string[];
  from_user_id?: string;
  from_email?: string;
}

export interface InboxStats {
  total: number;
  unread: number;
  pending: number;
  public: number;
  private: number;
  rejected: number;
}

class InboxService {
  private async request(path: string, init: RequestInit = {}): Promise<any> {
    const url = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
    const response = await apiFetch(url, init);

    if (!response.ok) {
      const text = await response.text();
      throw new Error(text || `HTTP ${response.status}`);
    }

    return response.json();
  }

  async getInbox(
    _userId?: string,
    options: { limit?: number; offset?: number; status?: string; search?: string } = {}
  ): Promise<any> {
    const params = new URLSearchParams();
    params.set('limit', String(options.limit ?? 200));
    if (options.offset) params.set('offset', String(options.offset));
    if (options.status && options.status !== 'all') params.set('status', options.status);
    if (options.search?.trim()) params.set('search', options.search.trim());
    return this.request(`/inbox?${params.toString()}`);
  }

  async getInboxItem(_userId: string, itemId: string): Promise<any> {
    return this.request(`/inbox/${itemId}`);
  }

  async createInboxItem(_userId: string, data: Partial<InboxItem>): Promise<any> {
    return this.request('/inbox', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async updateInboxItem(_userId: string, itemId: string, data: Partial<InboxItem>): Promise<any> {
    return this.request(`/inbox/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  async deleteInboxItem(_userId: string, itemId: string): Promise<void> {
    await this.request(`/inbox/${itemId}`, { method: 'DELETE' });
  }

  async markAsRead(_userId: string, itemId: string): Promise<any> {
    return this.request(`/inbox/${itemId}/read`, { method: 'POST' });
  }

  async markAllAsRead(_userId: string): Promise<any> {
    return this.request('/inbox/read-all', { method: 'POST' });
  }

  async getUnreadCount(_userId: string): Promise<{ count: number }> {
    return this.request('/inbox/unread-count');
  }

  async getInboxStats(_userId: string): Promise<InboxStats> {
    return this.request('/inbox/stats');
  }
}

export default new InboxService();
