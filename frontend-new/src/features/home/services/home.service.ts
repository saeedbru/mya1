import { apiClient, apiFetch, normalizeAvatarUrl } from '@/utils/api';

const HOME_REQUEST_TIMEOUT = 30000;

class HomeService {
  async getHomeData(): Promise<any> {
    const response = await apiClient.get('/api/home', { timeout: HOME_REQUEST_TIMEOUT });
    return response.data;
  }

  async getDashboardData(): Promise<any> {
    const data = await this.getHomeData();
    const stats = data?.stats || {};
    return {
      stats: {
        users: { total: stats.totalUsers ?? 0, active: stats.totalUsers ?? 0, newThisWeek: 0, newThisMonth: 0 },
        projects: { total: stats.totalProjects ?? 0, active: 0, completed: 0, newThisWeek: 0 },
        activities: { total: stats.totalActivities ?? 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 },
        resources: { total: stats.totalResources ?? 0, totalSize: 0, downloads: 0, uploads: 0 },
        posts: { total: stats.totalPosts ?? 0, published: 0, drafts: 0, newThisWeek: 0 },
        source: 'live',
      },
      activities: Array.isArray(data?.recentActivities) ? data.recentActivities : [],
      deadlines: Array.isArray(data?.upcomingDeadlines) ? data.upcomingDeadlines.slice(0, 10) : [],
      chart: Array.isArray(data?.activityChart) ? data.activityChart : [],
      notifications: Array.isArray(data?.notifications) ? data.notifications.slice(0, 10) : [],
      myContent: data?.myContent || { projects: 0, activities: 0, resources: 0, deliverables: 0 },
    };
  }

  async getMyContent(): Promise<{ myContent: { projects: number; activities: number; resources: number; deliverables: number } }> {
    const data = await this.getHomeData();
    const myContent = data?.myContent || { projects: 0, activities: 0, resources: 0, deliverables: 0 };
    return { myContent };
  }

  async getStats(): Promise<any> {
    const data = await this.getHomeData();
    const stats = data?.stats || {};
    return {
      users: {
        total: stats.totalUsers ?? 0,
        active: stats.totalUsers ?? 0,
        newThisWeek: 0
      },
      projects: {
        total: stats.totalProjects ?? 0,
        active: 0,
        completed: 0,
        newThisWeek: 0
      },
      activities: {
        total: stats.totalActivities ?? 0,
        pending: 0,
        inProgress: 0,
        completed: 0,
        overdue: 0
      },
      resources: {
        total: stats.totalResources ?? 0,
        totalSize: 0,
        downloads: 0,
        uploads: 0
      },
      posts: {
        total: stats.totalPosts ?? 0,
        published: 0,
        drafts: 0,
        newThisWeek: 0
      },
      source: 'live'
    };
  }

  async getRecentActivities(options: { limit?: number } = {}): Promise<any> {
    const limit = options.limit || 8;
    try {
      const response = await apiClient.get('/posts', {
        timeout: HOME_REQUEST_TIMEOUT,
        params: {
          limit: limit || 8,
          page: 1,
          sortBy: 'likes',
          sortOrder: 'desc'
        }
      });

      const posts = Array.isArray(response.data) ? response.data : (response.data?.data || []);
      const sortedPosts = [...posts].sort((a: any, b: any) => (b.likes || b.likes_count || 0) - (a.likes || a.likes_count || 0));
      const activities = sortedPosts.map((post: any) => ({
        id: post.id,
        type: post.entity_type || 'post',
        action: post.content || 'Post created',
        description: post.entity_data?.title || post.entity_data?.projectname || post.entity_id || '',
        userId: post.user_id || post.authorId || '',
        userName: post.authorName || 'Unknown',
        userAvatar: post.authorAvatar || undefined,
        entityId: post.entity_id || post.id,
        entityName: post.entity_data?.title || post.entity_data?.projectname || post.entity_type || 'Post',
        entityType: post.entity_type || 'post',
        createdAt: post.createdAt || post.created_at
      }));

      return { activities: activities.slice(0, Number(limit) || 8) };
    } catch {
      return { activities: [] };
    }
  }

  async getUpcomingDeadlines(limit?: any): Promise<any> {
    const data = await this.getHomeData();
    let deadlines = Array.isArray(data?.upcomingDeadlines) ? data.upcomingDeadlines : [];
    if (limit) {
      deadlines = deadlines.slice(0, Number(limit));
    }
    return { deadlines };
  }

  async getActivityChart(_limit?: any): Promise<any> {
    const data = await this.getHomeData();
    const chart = Array.isArray(data?.activityChart) ? data.activityChart : [];
    return { chart };
  }

  async getNotifications(_limit?: any): Promise<any> {
    const data = await this.getHomeData();
    const notifications = Array.isArray(data?.notifications) ? data.notifications : [];
    return { notifications };
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    await apiClient.put(`/api/home/notifications/${notificationId}/read`);
  }

  async markAllNotificationsAsRead(): Promise<void> {
    await apiClient.put('/api/home/notifications/read-all');
  }

  async getQuickActions(): Promise<any> {
    return {
      actions: [
        { id: 'create-project', label: 'Create Project', path: '/projects/create' },
        { id: 'create-activity', label: 'Create Activity', path: '/activities' },
        { id: 'upload-resource', label: 'New Resource', path: '/resources/create' }
      ]
    };
  }

  async getMyProjects(options: { limit?: number } = {}): Promise<any> {
    const limit = options.limit || 6;
    try {
      const response = await apiClient.get('/projects/accessible', {
        timeout: HOME_REQUEST_TIMEOUT,
        params: {
          limit,
          sortBy: 'updated',
          sortOrder: 'desc'
        }
      });
      const projects = Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.projects || []);
      return { projects: projects.map((p: any) => ({
        id: p.id,
        projectname: p.projectname || p.title || 'Untitled Project',
        status: p.status || 'active',
        progress: typeof p.progress === 'number' ? p.progress : (p.schedule?.percentComplete ?? 0),
        memberCount: Array.isArray(p.team) ? p.team.length : (p.memberCount ?? 0),
        activityCount: p.activityCount ?? 0,
        coverimage: p.coverimage || p.coverImage,
        updatedAt: p.updatedAt || p.updated_at
      })) };
    } catch {
      return { projects: [] };
    }
  }

  async getMyActivities(options: { limit?: number } = {}): Promise<any> {
    const limit = options.limit || 20;
    try {
      const response = await apiClient.get('/api/v1/activities', {
        params: {
          limit,
          sortBy: 'updated',
          sortOrder: 'desc'
        }
      });
      const data = Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.activities || []);
      return { activities: data.map((a: any) => ({
        id: a.id,
        title: a.title || 'Untitled Activity',
        status: a.status || 'active',
        updatedAt: a.updatedAt || a.updated_at
      })) };
    } catch {
      return { activities: [] };
    }
  }

  async getMyResources(options: { limit?: number } = {}): Promise<any> {
    const limit = options.limit || 20;
    try {
      const response = await apiClient.get('/api/v1/resources', {
        params: {
          limit,
          sortBy: 'updated',
          sortOrder: 'desc'
        }
      });
      const data = Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.resources || []);
      return { resources: data.map((r: any) => ({
        id: r.id,
        title: r.title || r.name || r.resourcename || 'Untitled Resource',
        status: r.status || 'active',
        updatedAt: r.updatedAt || r.updated_at
      })) };
    } catch {
      return { resources: [] };
    }
  }

  async getRecentMessages(limit?: any, userId?: string): Promise<any> {
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '';
      const [convRes, usersRes] = await Promise.all([
        Promise.resolve(apiClient.get('/messaging/conversations', {
          timeout: HOME_REQUEST_TIMEOUT,
          params: { limit: limit || 5 }
        })),
        apiFetch(`${base}/users/public`).then(async (res) => {
          if (!res.ok) return null;
          const data = await res.json().catch(() => ({}));
          return data;
        }).catch(() => null)
      ]);

      const conversations = Array.isArray(convRes.data) ? convRes.data : (convRes.data?.data || convRes.data?.conversations || []);
      const usersList = usersRes && Array.isArray(usersRes.data) ? usersRes.data : [];
      const userMap = new Map<string, any>();
      usersList.forEach((u: any) => userMap.set(u.id, u));

      const currentUserId = userId || (() => {
        try {
          const userStr = localStorage.getItem('user');
          if (userStr) {
            const user = JSON.parse(userStr);
            return user?.id || null;
          }
        } catch {
          // ignore
        }
        return null;
      })();

      const messages = conversations.map((c: any) => {
        const participantIds = Array.isArray(c.participants) ? c.participants : [];
        const otherParticipantIds = currentUserId
          ? participantIds.filter((id: string) => id !== currentUserId)
          : participantIds;

        const knownUsers = otherParticipantIds
          .map((id: string) => userMap.get(id))
          .filter(Boolean);
        const names = knownUsers.map((u: any) => u.name || u.username || u.email || '').filter(Boolean);
        const displayNames = names.length > 0 ? names : otherParticipantIds.slice(0, 1);

        const conversationName = c.type === 'group' && c.name ? [c.name] : [];

        return {
          id: c.id,
          conversationId: c.id,
          participants: participantIds,
          participantNames: conversationName.length > 0 ? conversationName : displayNames,
          lastMessage: c.last_message_preview || c.lastMessage || '',
          lastMessageAt: c.last_message_at || c.updated_at || c.updatedAt,
          unreadCount: c.unread_count ?? c.unreadCount ?? 0,
          avatarUrl: normalizeAvatarUrl(c.avatar_url || c.avatarUrl)
        };
      });

      return { messages };
    } catch {
      return { messages: [] };
    }
  }

  async getTeamOnline(): Promise<any> {
    try {
      const response = await apiClient.get('/users/online');
      const users = Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.users || []);
      return { users: users.map((u: any) => ({
        id: u.id,
        name: u.name || u.displayName || u.firstName || u.username,
        username: u.username,
        avatar: normalizeAvatarUrl(u.avatar || u.avatarThumb, u.id),
        status: u.status || u.onlineStatus || 'online',
        lastActive: u.lastActive || u.last_active || u.updatedAt
      })) };
    } catch {
      return { users: [] };
    }
  }
}

export default new HomeService();
