import { create } from 'zustand';
import { NetworkUser } from '../types/network.types';
import networkService from '../services/network.service';
import { useUserStore } from '../../users/store/user.store';

interface NetworkState {
  following: NetworkUser[];
  followers: NetworkUser[];
  suggestions: NetworkUser[];
  ownerId: string | null;
  loading: boolean;
  error: string | null;
  setFollowing: (users: NetworkUser[]) => void;
  setFollowers: (users: NetworkUser[]) => void;
  setSuggestions: (users: NetworkUser[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearNetwork: () => void;
  followUser: (userId: string) => Promise<void>;
  unfollowUser: (userId: string) => Promise<void>;
  fetchNetworkData: (userId?: string) => Promise<void>;
}

const toUserArray = (value: unknown): NetworkUser[] => {
  if (Array.isArray(value)) return value as NetworkUser[];
  const data = (value as { data?: unknown } | null)?.data;
  if (Array.isArray(data)) return data as NetworkUser[];
  return [];
};

let fetchSequence = 0;

export const useNetworkStore = create<NetworkState>()((set, get) => ({
  following: [],
  followers: [],
  suggestions: [],
  ownerId: null,
  loading: false,
  error: null,

  setFollowing: (following) => set({ following }),
  setFollowers: (followers) => set({ followers }),
  setSuggestions: (suggestions) => set({ suggestions }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  clearNetwork: () => {
    fetchSequence += 1;
    set({ following: [], followers: [], suggestions: [], ownerId: null, loading: false, error: null });
  },

  followUser: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      await networkService.followUser(userId);
      const state = get();
      if (!state.following.some((user) => String(user.id) === String(userId))) {
        const candidate = state.suggestions.find((user) => String(user.id) === String(userId))
          || state.followers.find((user) => String(user.id) === String(userId));
        if (candidate) {
          set({
            following: [...state.following, candidate],
            suggestions: state.suggestions.filter((user) => String(user.id) !== String(userId)),
          });
        }
      }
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
      set({ following: get().following.filter((user) => String(user.id) !== String(userId)) });
      await get().fetchNetworkData();
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.response?.data?.error || err.message || 'Unfollow failed';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  fetchNetworkData: async (userId?: string) => {
    const targetUserId = userId || get().ownerId || useUserStore.getState().profile?.id;
    if (!targetUserId) return;

    const sequence = ++fetchSequence;
    const isNewOwner = String(get().ownerId || '') !== String(targetUserId);
    set(isNewOwner
      ? { ownerId: String(targetUserId), following: [], followers: [], suggestions: [], loading: true, error: null }
      : { loading: true, error: null });
    try {
      const results = await Promise.allSettled([
        networkService.getFollowers(targetUserId),
        networkService.getFollowing(targetUserId),
        networkService.getSuggestions(targetUserId),
      ]);

      if (sequence !== fetchSequence) return;

      const followersResult = results[0];
      const followingResult = results[1];
      const suggestionsResult = results[2];

      if (followersResult.status === 'rejected' && followingResult.status === 'rejected') {
        throw followersResult.reason ?? followingResult.reason ?? new Error('Failed to load network data');
      }

      const followersData = followersResult.status === 'fulfilled' ? followersResult.value : [];
      const followingData = followingResult.status === 'fulfilled' ? followingResult.value : [];
      const suggestionsData = suggestionsResult.status === 'fulfilled' ? suggestionsResult.value : [];

      const followingUsers = toUserArray(followingData);
      const followingIds = new Set(followingUsers.map((user) => String(user.id)));

      const rawSuggestions = toUserArray(suggestionsData);
      const filteredSuggestions = rawSuggestions.filter((user: NetworkUser) => !followingIds.has(String(user.id)));

      set({
        followers: toUserArray(followersData),
        following: followingUsers,
        suggestions: filteredSuggestions,
      });
    } catch (err: any) {
      if (sequence === fetchSequence) {
        set({ error: err.message || 'Failed to load network data' });
      }
    } finally {
      if (sequence === fetchSequence) {
        set({ loading: false });
      }
    }
  },
}));
