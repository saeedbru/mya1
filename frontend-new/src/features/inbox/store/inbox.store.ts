import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import inboxService from '../services/inbox.service';
import { InboxItem, InboxStats } from '../types/inbox.types';

interface InboxState {
  items: InboxItem[];
  stats: InboxStats | null;
  unreadCount: number;
  isLoading: boolean;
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
  clearInbox: () => void;
}

export const useInboxStore = create<InboxState>()(
  persist(
    (set, get) => ({
      items: [],
      stats: null,
      unreadCount: 0,
      isLoading: false,
      error: null,
      filter: 'unread',
      searchQuery: '',
      inboxTab: 'notifications',

      setItems: (items) => set({ items, error: null }),
      setStats: (stats) => set({ stats }),
      setUnreadCount: (unreadCount) => set({ unreadCount }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setInboxTab: (inboxTab) => set({ inboxTab }),

      addItem: (item) =>
        set((state) => ({
          items: [item, ...state.items],
        })),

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
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        })),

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
          set((state) => ({
            items: state.items.map((item) => ({
              ...item,
              unread: false,
              read_by: [...(item.read_by || []), userId],
            })),
            unreadCount: 0,
          }));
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
          const [items, unreadCountData] = await Promise.all([
            inboxService.getInbox(userId),
            inboxService.getUnreadCount(userId),
          ]);

          const data = items as any;
          const inboxItems = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
          const normalized = inboxItems.map((item: any) => ({
            ...item,
            itemId: item.item_id,
            toUserId: item.to_user_id,
            toEmail: item.to_email,
            fromUserId: item.from_user_id,
            fromEmail: item.from_email,
            createdAt: item.created_at,
            updatedAt: item.updated_at,
          }));

          set({
            items: normalized,
            unreadCount: unreadCountData?.count || 0,
          });
        } catch (err: any) {
          set({ error: err.message || 'Failed to load inbox' });
        } finally {
          set({ isLoading: false });
        }
      },

      clearInbox: () =>
        set({
          items: [],
          stats: null,
          unreadCount: 0,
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
