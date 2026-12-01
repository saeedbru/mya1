import { create } from 'zustand';
import { NetworkUser } from '../types/network.types';
import networkService from '../services/network.service';
import { useUserStore } from '../../users/store/user.store';

interface NetworkState {
  following: NetworkUser[];
  followers: NetworkUser[];
  suggestions: NetworkUser[];
  loading: boolean;
  error: string | null;
  setFollowing: (users: NetworkUser[]) => void;
  setFollowers: (users: NetworkUser[]) => void;
  setSuggestions: (users: NetworkUser[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  followUser: (userId: string) => Promise<void>;
  unfollowUser: (userId: string) => Promise<void>;
  fetchNetworkData: (userId?: string) => Promise<void>;
}

export const useNetworkStore = create<NetworkState>()((set, get) => ({
  following: [],
  followers: [],
  suggestions: [],
  loading: false,
  error: null,

  setFollowing: (following) => set({ following }),
  setFollowers: (followers) => set({ followers }),
  setSuggestions: (suggestions) => set({ suggestions }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  followUser: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      await networkService.followUser(userId);
      await get().fetchNetworkData();
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.response?.data?.error || err.message || 'Follow failed';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  unfollowUser: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      await networkService.unfollowUser(userId);
      await get().fetchNetworkData();
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.response?.data?.error || err.message || 'Unfollow failed';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  fetchNetworkData: async (userId?: string) => {
    const targetUserId = userId || useUserStore.getState().profile?.id;
    if (!targetUserId) return;

    set({ loading: true, error: null });
    try {
      const results = await Promise.allSettled([
        networkService.getFollowers(targetUserId),
        networkService.getFollowing(targetUserId),
        networkService.getSuggestions(targetUserId),
      ]);

      const followersResult = results[0];
      const followingResult = results[1];
      const suggestionsResult = results[2];

      if (followersResult.status === 'rejected' && followingResult.status === 'rejected') {
        throw followersResult.reason ?? followingResult.reason ?? new Error('Failed to load network data');
      }

      const followersData = followersResult.status === 'fulfilled' ? followersResult.value : [];
      const followingData = followingResult.status === 'fulfilled' ? followingResult.value : [];
      const suggestionsData = suggestionsResult.status === 'fulfilled' ? suggestionsResult.value : [];

      const followingUsers = (followingData as any)?.data || (followingData as NetworkUser[]) || [];
      const followingIds = new Set(followingUsers.map((user: any) => user.id));

      const rawSuggestions = (suggestionsData as any)?.data || (suggestionsData as NetworkUser[]) || [];
      const filteredSuggestions = rawSuggestions.filter((user: NetworkUser) => !followingIds.has(user.id));

      set({
        followers: (followersData as any)?.data || (followersData as NetworkUser[]) || [],
        following: followingUsers,
        suggestions: filteredSuggestions,
      });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load network data' });
    } finally {
      set({ loading: false });
    }
  },
}));
