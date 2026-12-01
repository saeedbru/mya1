import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  HomeStats,
  RecentActivity,
  UpcomingDeadline,
  Notification,
  ActivityDataPoint,
  ProjectPreview,
  MessagePreview,
  MyContent,
} from '../types/home.types';

interface HomeState {
  stats: HomeStats | null;
  recentActivities: RecentActivity[];
  upcomingDeadlines: UpcomingDeadline[];
  notifications: Notification[];
  activityChart: ActivityDataPoint[];
  myProjects: ProjectPreview[];
  recentMessages: MessagePreview[];
  myContent: MyContent | null;
  isLoading: boolean;
  error: string | null;
  setStats: (stats: HomeStats) => void;
  setRecentActivities: (activities: RecentActivity[]) => void;
  setUpcomingDeadlines: (deadlines: UpcomingDeadline[]) => void;
  setNotifications: (notifications: Notification[]) => void;
  setActivityChart: (chart: ActivityDataPoint[]) => void;
  setMyProjects: (projects: ProjectPreview[]) => void;
  setRecentMessages: (messages: MessagePreview[]) => void;
  setMyContent: (myContent: MyContent) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  markNotificationAsRead: (notificationId: string) => void;
  clearHome: () => void;
}

export const useHomeStore = create<HomeState>()(
  persist(
    (set) => ({
      stats: null,
      recentActivities: [],
      upcomingDeadlines: [],
      notifications: [],
      activityChart: [],
      myProjects: [],
      recentMessages: [],
      myContent: null,
      isLoading: false,
      error: null,

      setStats: (stats) =>
        set({
          stats,
          error: null,
        }),

      setRecentActivities: (recentActivities) =>
        set({
          recentActivities,
          error: null,
        }),

      setUpcomingDeadlines: (upcomingDeadlines) =>
        set({
          upcomingDeadlines,
          error: null,
        }),

      setNotifications: (notifications) =>
        set({
          notifications,
          error: null,
        }),

      setActivityChart: (activityChart) =>
        set({
          activityChart,
          error: null,
        }),

      setMyProjects: (myProjects) =>
        set({
          myProjects,
          error: null,
        }),

      setRecentMessages: (recentMessages) =>
        set({
          recentMessages,
          error: null,
        }),

      setMyContent: (myContent) =>
        set({
          myContent,
          error: null,
        }),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setError: (error) =>
        set({
          error,
        }),

      markNotificationAsRead: (notificationId) =>
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === notificationId ? { ...n, isRead: true } : n
          ),
        })),

  clearHome: () =>
        set({
          stats: null,
          recentActivities: [],
          upcomingDeadlines: [],
          notifications: [],
          activityChart: [],
          myProjects: [],
          recentMessages: [],
          myContent: null,
          isLoading: false,
          error: null,
        }),
    }),
    {
      name: 'home-storage',
      partialize: (state) => ({
        stats: state.stats,
        recentActivities: state.recentActivities,
        upcomingDeadlines: state.upcomingDeadlines,
        myProjects: state.myProjects,
        recentMessages: state.recentMessages,
      }),
    }
  )
);
