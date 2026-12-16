import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import inboxService from '../services/inbox.service';
import { InboxItem, InboxStats } from '../types/inbox.types';

const INBOX_PAGE_SIZE = 20;

interface InboxState {
  items: InboxItem[];
  stats: InboxStats | null;
  unreadCount: number;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  fetchedCount: number;
  error: string | null;
  filter: 'all' | 'unread' | 'read';
  searchQuery: string;
  inboxTab: 'notifications' | 'messages';
  setItems: (items: InboxItem[]) => void;
  setStats: (stats: InboxStats) => void;
  setUnreadCount: (count: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setFilter: (filter: 'all' | 'unread' | 'read') => void;
  setSearchQuery: (query: string) => void;
  setInboxTab: (tab: 'notifications' | 'messages') => void;
  addItem: (item: InboxItem) => void;
  updateItem: (id: string, updates: Partial<InboxItem>) => void;
  removeItem: (id: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
  clearInbox: () => void;
}

export const useInboxStore = create<InboxState>()(
  persist(
    (set, get) => ({
      items: [],
      stats: null,
      unreadCount: 0,
      isLoading: false,
      isLoadingMore: false,
      hasMore: false,
      fetchedCount: 0,
      error: null,
      filter: 'unread',
      searchQuery: '',
      inboxTab: 'notifications',

      setItems: (items) => set({ items, fetchedCount: items.length, hasMore: false, error: null }),
      setStats: (stats) => set({ stats }),
      setUnreadCount: (unreadCount) => set({ unreadCount }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setInboxTab: (inboxTab) => set({ inboxTab }),

      addItem: (item) =>
        set((state) => {
          const userId = getCurrentUserId();
          const isRead = Boolean(userId && (item.read_by || []).includes(userId));
          return {
            items: [item, ...state.items],
            unreadCount: isRead ? state.unreadCount : state.unreadCount + 1,
          };
        }),

      updateItem: (id, updates) =>
        set((state) => {
          const currentItem = state.items.find((item) => item.id === id);
          if (!currentItem) return state;
          const userId = getCurrentUserId();
          const wasRead = Boolean(userId && (currentItem.read_by || []).includes(userId));
          const updatedItem = { ...currentItem, ...updates };
          const isRead = Boolean(userId && (updatedItem.read_by || []).includes(userId));
          const unreadCount = wasRead === isRead
            ? state.unreadCount
            : Math.max(0, state.unreadCount + (isRead ? -1 : 1));
          return {
            items: state.items.map((item) => item.id === id ? updatedItem : item),
            unreadCount,
          };
        }),

      removeItem: (id) =>
        set((state) => {
          const userId = getCurrentUserId();
          const removed = state.items.find((item) => item.id === id);
          const wasRead = Boolean(userId && removed && (removed.read_by || []).includes(userId));
          return {
            items: state.items.filter((item) => item.id !== id),
            unreadCount: removed && !wasRead ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
          };
        }),

      markAsRead: async (id) => {
        const userId = getCurrentUserId();
        if (!userId) return;

        set({ isLoading: true, error: null });
        try {
          await inboxService.markAsRead(userId, id);
          get().updateItem(id, { unread: false, read_by: [...(get().items.find(i => i.id === id)?.read_by || []), userId] });
        } catch (err: any) {
          set({ error: err.message || 'Failed to mark as read' });
        } finally {
          set({ isLoading: false });
        }
      },

      markAllAsRead: async () => {
        const userId = getCurrentUserId();
        if (!userId) return;

        set({ isLoading: true, error: null });
        try {
          const _result = await inboxService.markAllAsRead(userId);
          set({ unreadCount: 0 });
          await get().refresh();
        } catch (err: any) {
          set({ error: err.message || 'Failed to mark all as read' });
        } finally {
          set({ isLoading: false });
        }
      },

      refresh: async () => {
        const userId = getCurrentUserId();
        if (!userId) return;

        set({ isLoading: true, error: null });
        try {
          const { filter, searchQuery } = get();
          const [itemsData, unreadCountData] = await Promise.all([
            inboxService.getInbox(userId, { limit: INBOX_PAGE_SIZE, offset: 0, status: filter, search: searchQuery }),
            inboxService.getUnreadCount(userId),
          ]);

          const normalized = normalizeInboxItems(itemsData);

          const inboxCountData = unreadCountData as { count?: number; data?: { count?: number } };
          const rawCount = inboxCountData?.count ?? inboxCountData?.data?.count;
          const currentUserId = getCurrentUserId();
          const unreadFromItems = normalized.filter(
            (item: (typeof normalized)[number]) => !(item.read_by || []).includes(currentUserId)
          ).length;

          set({
            items: normalized,
            fetchedCount: normalized.length,
            hasMore: normalized.length === INBOX_PAGE_SIZE,
            unreadCount: typeof rawCount === 'number' ? rawCount : unreadFromItems,
          });
        } catch (err: any) {
          set({ error: err.message || 'Failed to load inbox' });
        } finally {
          set({ isLoading: false });
        }
      },

      loadMore: async () => {
        const state = get();
        if (state.isLoadingMore || !state.hasMore) return;
        const userId = getCurrentUserId();
        if (!userId) return;

        set({ isLoadingMore: true, error: null });
        try {
          const data = await inboxService.getInbox(userId, {
            limit: INBOX_PAGE_SIZE,
            offset: state.fetchedCount,
            status: state.filter,
            search: state.searchQuery,
          });
          const normalized = normalizeInboxItems(data);
          set((current) => {
            const existingIds = new Set(current.items.map((item) => item.id));
            const freshItems = normalized.filter(
              (item: (typeof normalized)[number]) => !existingIds.has(item.id)
            );
            return {
              items: [...current.items, ...freshItems],
              fetchedCount: current.fetchedCount + normalized.length,
              hasMore: normalized.length === INBOX_PAGE_SIZE,
            };
          });
        } catch (err: any) {
          set({ error: err.message || 'Failed to load more inbox items' });
        } finally {
          set({ isLoadingMore: false });
        }
      },

      clearInbox: () =>
        set({
          items: [],
          stats: null,
          unreadCount: 0,
          isLoadingMore: false,
          hasMore: false,
          fetchedCount: 0,
          error: null,
        }),
    }),
    {
      name: 'inbox-storage',
      partialize: (state) => ({
        filter: state.filter,
        searchQuery: state.searchQuery,
        inboxTab: state.inboxTab,
      }),
    }
  )
);

function normalizeInboxItems(data: any) {
  const inboxItems = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  return inboxItems.map((item: any) => ({
    ...item,
    itemId: item.item_id,
    toUserId: item.to_user_id,
    toEmail: item.to_email,
    fromUserId: item.from_user_id,
    fromEmail: item.from_email,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  }));
}

function getCurrentUserId(): string | null {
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
}
