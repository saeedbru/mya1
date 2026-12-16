import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Activity, ActivityAssignment } from '../types/activity.types';

interface ActivityState {
  activities: Activity[];
  currentActivity: Activity | null;
  assignees: ActivityAssignment[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  setActivities: (activities: Activity[] | ((prev: Activity[]) => Activity[])) => void;
  setCurrentActivity: (activity: Activity | null) => void;
  setAssignees: (assignees: ActivityAssignment[]) => void;
  addActivity: (activity: Activity) => void;
  updateActivity: (activityId: string, updates: Partial<Activity>) => void;
  removeActivity: (activityId: string) => void;
  addAssignee: (assignee: ActivityAssignment) => void;
  updateAssignee: (assigneeId: string, updates: Partial<ActivityAssignment>) => void;
  removeAssignee: (assigneeId: string) => void;
  updateAssigneeMasking: (assigneeId: string, masking: string) => void;
  addAssignment: (assignment: ActivityAssignment) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setPagination: (pagination: ActivityState['pagination']) => void;
  clearActivities: () => void;
}

export const useActivityStore = create<ActivityState>()(
  persist(
    (set) => ({
      activities: [],
      currentActivity: null,
      assignees: [],
      isLoading: false,
      error: null,
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
      
      setActivities: (activities) =>
        set((state) => ({
          activities: typeof activities === 'function' ? (activities as (prev: Activity[]) => Activity[])(state.activities) : (Array.isArray(activities) ? activities : []),
          error: null,
        })),
      
      setCurrentActivity: (activity) =>
        set({
          currentActivity: activity,
          error: null,
        }),
      
      setAssignees: (assignees) =>
        set({
          assignees,
          error: null,
        }),
      
      addActivity: (activity) =>
        set((state) => ({
          activities: [activity, ...state.activities],
        })),
      
      updateActivity: (activityId, updates) =>
        set((state) => ({
          activities: state.activities.map((a) =>
            a.id === activityId ? { ...a, ...updates } : a
          ),
          currentActivity: state.currentActivity?.id === activityId
            ? { ...state.currentActivity, ...updates }
            : state.currentActivity,
        })),
      
      removeActivity: (activityId) =>
        set((state) => ({
          activities: state.activities.filter((a) => a.id !== activityId),
          currentActivity: state.currentActivity?.id === activityId
            ? null
            : state.currentActivity,
        })),
      
      addAssignee: (assignee) =>
        set((state) => ({
          assignees: [...state.assignees, assignee],
          currentActivity: state.currentActivity
            ? {
                ...state.currentActivity,
                assignments: [...(state.currentActivity.assignments || []), assignee],
              }
            : state.currentActivity,
        })),
      
      updateAssignee: (assigneeId, updates) =>
        set((state) => ({
          assignees: state.assignees.map((a) =>
            a.id === assigneeId ? { ...a, ...updates } : a
          ),
          currentActivity: state.currentActivity
            ? {
                ...state.currentActivity,
                assignments: state.currentActivity.assignments?.map((a) =>
                  a.id === assigneeId ? { ...a, ...updates } : a
                ),
              }
            : state.currentActivity,
        })),
      
      removeAssignee: (assigneeId) =>
        set((state) => ({
          assignees: state.assignees.filter((a) => a.id !== assigneeId),
          currentActivity: state.currentActivity
            ? {
                ...state.currentActivity,
                assignments: state.currentActivity.assignments?.filter((a) => a.id !== assigneeId),
              }
            : state.currentActivity,
        })),

      updateAssigneeMasking: (assigneeId, masking) =>
        set((state) => ({
          assignees: state.assignees.map((a) =>
            a.id === assigneeId ? { ...a, assignment: { ...a.assignment, masking: masking as any, updatedAt: new Date().toISOString() } } : a
          ),
          currentActivity: state.currentActivity
            ? {
                ...state.currentActivity,
                assignments: state.currentActivity.assignments?.map((a) =>
                  a.id === assigneeId ? { ...a, assignment: { ...a.assignment, masking: masking as any, updatedAt: new Date().toISOString() } } : a
                ),
              }
            : state.currentActivity,
        })),

      addAssignment: (assignment) =>
        set((state) => ({
          assignees: [...state.assignees, assignment],
          currentActivity: state.currentActivity
            ? {
                ...state.currentActivity,
                assignments: [...(state.currentActivity.assignments || []), assignment],
              }
            : state.currentActivity,
        })),
      
      setLoading: (isLoading) =>
        set({
          isLoading,
        }),
      
      setError: (error) =>
        set({
          error,
        }),
      
      setPagination: (pagination) =>
        set({
          pagination,
        }),
      
      clearActivities: () =>
        set({
          activities: [],
          currentActivity: null,
          assignees: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
          },
        }),
    }),
    {
      name: 'activity-storage',
      partialize: (state) => ({
        activities: state.activities,
        currentActivity: state.currentActivity,
      }),
    }
  )
);
