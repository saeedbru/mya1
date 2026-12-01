import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AdminUser {
  id: string;
  email: string;
  username?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  role: string;
  type?: string;
  status?: string;
  avatar_url?: string;
  created_at?: string;
}

export interface SlideshowItem {
  id: string;
  title: string;
  image_url: string;
  link_url?: string;
  order: number;
  isActive: boolean;
  createdAt: string;
}

export interface AdItem {
  id: string;
  title: string;
  image_url: string;
  link_url?: string;
  position: string;
  isActive: boolean;
  createdAt: string;
}

interface AdminState {
  users: AdminUser[];
  slideshows: SlideshowItem[];
  ads: AdItem[];
  isLoading: boolean;
  error: string | null;
  setUsers: (users: AdminUser[]) => void;
  setSlideshows: (slideshows: SlideshowItem[]) => void;
  setAds: (ads: AdItem[]) => void;
  addUser: (user: AdminUser) => void;
  updateUser: (userId: string, updates: Partial<AdminUser>) => void;
  removeUser: (userId: string) => void;
  addSlideshow: (item: SlideshowItem) => void;
  updateSlideshow: (id: string, updates: Partial<SlideshowItem>) => void;
  removeSlideshow: (id: string) => void;
  addAd: (item: AdItem) => void;
  updateAd: (id: string, updates: Partial<AdItem>) => void;
  removeAd: (id: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearAdmin: () => void;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set) => ({
      users: [],
      slideshows: [],
      ads: [],
      isLoading: false,
      error: null,

      setUsers: (users) =>
        set({
          users,
          error: null,
        }),

      setSlideshows: (slideshows) =>
        set({
          slideshows,
          error: null,
        }),

      setAds: (ads) =>
        set({
          ads,
          error: null,
        }),

      addUser: (user) =>
        set((state) => ({
          users: [user, ...state.users],
        })),

      updateUser: (userId, updates) =>
        set((state) => ({
          users: state.users.map((u) =>
            u.id === userId ? { ...u, ...updates } : u
          ),
        })),

      removeUser: (userId) =>
        set((state) => ({
          users: state.users.filter((u) => u.id !== userId),
        })),

      addSlideshow: (item) =>
        set((state) => ({
          slideshows: [...state.slideshows, item],
        })),

      updateSlideshow: (id, updates) =>
        set((state) => ({
          slideshows: state.slideshows.map((s) =>
            s.id === id ? { ...s, ...updates } : s
          ),
        })),

      removeSlideshow: (id) =>
        set((state) => ({
          slideshows: state.slideshows.filter((s) => s.id !== id),
        })),

      addAd: (item) =>
        set((state) => ({
          ads: [...state.ads, item],
        })),

      updateAd: (id, updates) =>
        set((state) => ({
          ads: state.ads.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        })),

      removeAd: (id) =>
        set((state) => ({
          ads: state.ads.filter((a) => a.id !== id),
        })),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setError: (error) =>
        set({
          error,
        }),

      clearAdmin: () =>
        set({
          users: [],
          slideshows: [],
          ads: [],
          isLoading: false,
          error: null,
        }),
    }),
    {
      name: 'admin-storage',
      partialize: (state) => ({
        users: state.users,
        slideshows: state.slideshows,
        ads: state.ads,
      }),
    }
  )
);
