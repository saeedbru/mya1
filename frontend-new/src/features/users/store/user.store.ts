import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UserProfile, UserSettings, PlanType, UserPlan } from '../types/user.types';

interface UserState {
  profile: UserProfile | null;
  settings: UserSettings | null;
  plan: UserPlan | null;
  isLoading: boolean;
  error: string | null;
  setProfile: (profile: UserProfile) => void;
  setSettings: (settings: UserSettings) => void;
  setPlan: (plan: UserPlan) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  updateSettings: (updates: Partial<UserSettings>) => void;
  updatePlan: (updates: Partial<UserPlan>) => void;
  clearUser: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      profile: null,
      settings: null,
      plan: null,
      isLoading: false,
      error: null,
      
      setProfile: (profile) =>
        set({
          profile,
          error: null,
        }),
      
      setSettings: (settings) =>
        set({
          settings,
          error: null,
        }),
      
      setPlan: (plan) =>
        set({
          plan,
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
      
      updateProfile: (updates) =>
        set((state) => ({
          profile: state.profile ? { ...state.profile, ...updates } : null,
        })),
      
      updateSettings: (updates) =>
        set((state) => ({
          settings: state.settings ? { ...state.settings, ...updates } : null,
        })),
      
      updatePlan: (updates) =>
        set((state) => ({
          plan: state.plan ? { ...state.plan, ...updates } : null,
        })),
      
      clearUser: () =>
        set({
          profile: null,
          settings: null,
          plan: null,
          isLoading: false,
          error: null,
        }),
    }),
    {
      name: 'user-storage',
      partialize: (state) => ({
        profile: state.profile,
        settings: state.settings,
        plan: state.plan,
      }),
    }
  )
);
