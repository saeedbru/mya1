export interface HomeStats {
  users: {
    total: number;
    active: number;
    newThisWeek: number;
    newThisMonth: number;
  };
  projects: {
    total: number;
    active: number;
    completed: number;
    newThisWeek: number;
  };
  activities: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
  };
  resources: {
    total: number;
    totalSize: number;
    downloads: number;
    uploads: number;
  };
  posts: {
    total: number;
    published: number;
    drafts: number;
    newThisWeek: number;
  };
}

export interface RecentActivity {
  id: string;
  type: 'project' | 'activity' | 'resource' | 'post' | 'user';
  action: string;
  description: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  entityId: string;
  entityName: string;
  entityType: string;
  createdAt: string;
}

export interface UpcomingDeadline {
  id: string;
  type: 'activity' | 'project' | 'milestone' | 'task';
  title: string;
  description: string;
  dueDate: string;
  startDate?: string;
  plannedStartDate?: string;
  actualStartDate?: string;
  plannedFinishDate?: string;
  actualFinishDate?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  projectId?: string;
  projectName?: string;
  assigneeId?: string;
  assigneeName?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  activityId?: string;
  activityTitle?: string;
}

export interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: string;
  action: string;
  route: string;
  color: string;
}

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  messageFa?: string;
  userId: string;
  isRead: boolean;
  createdAt: string;
  actionUrl?: string;
}

export interface ActivityDataPoint {
  date: string;
  activities: number;
  completed: number;
  projects: number;
  resources: number;
}

export interface MyContent {
  projects: number;
  activities: number;
  resources: number;
  deliverables: number;
}

export interface HomeFilters {
  dateFrom?: string;
  dateTo?: string;
  userId?: string;
  projectId?: string;
}

export interface ProjectPreview {
  id: string;
  projectname: string;
  status?: string;
  progress?: number;
  memberCount?: number;
  activityCount?: number;
  coverimage?: string;
  updatedAt?: string;
}

export interface MessagePreview {
  id: string;
  conversationId: string;
  participants: string[];
  participantNames?: string[];
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  avatarUrl?: string;
}

export interface UserPresence {
  id: string;
  name?: string;
  username?: string;
  avatar?: string;
  status: 'online' | 'away' | 'busy' | 'offline';
  lastActive?: string;
}
