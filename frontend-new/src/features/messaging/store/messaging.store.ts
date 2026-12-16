import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Conversation, Message } from '../services/messaging.service';

interface MessagingState {
  conversations: Conversation[];
  currentConversation: Conversation | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
  unreadCount: number;
  setConversations: (conversations: Conversation[]) => void;
  setCurrentConversation: (conversation: Conversation | null) => void;
  setMessages: (messages: Message[]) => void;
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  removeMessage: (messageId: string) => void;
  markAsRead: (messageId: string) => void;
  markConversationAsRead: (conversationId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setUnreadCount: (count: number) => void;
  clearMessages: () => void;
}

export const useMessagingStore = create<MessagingState>()(
  persist(
    (set) => ({
      conversations: [],
      currentConversation: null,
      messages: [],
      isLoading: false,
      error: null,
      unreadCount: 0,

      setConversations: (conversations) =>
        set({
          conversations,
          error: null,
        }),

      setCurrentConversation: (conversation) =>
        set({
          currentConversation: conversation,
          error: null,
        }),

      setMessages: (messages) =>
        set({
          messages,
          error: null,
        }),

      addMessage: (message) =>
        set((state) => ({
          messages: [...state.messages, message],
        })),

      updateMessage: (messageId, updates) =>
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId ? { ...m, ...updates } : m
          ),
        })),

      removeMessage: (messageId) =>
        set((state) => ({
          messages: state.messages.filter((m) => m.id !== messageId),
        })),

      markAsRead: (messageId) =>
        set((state) => ({
          messages: state.messages.map((m) =>
            m.id === messageId
              ? { ...m, read_by: [...(m.read_by || []), 'current-user'] }
              : m
          ),
        })),

      markConversationAsRead: (conversationId) =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === conversationId
              ? { ...c, unread_count: 0 }
              : c
          ),
          unreadCount: Math.max(0, state.unreadCount - (Number(state.conversations.find((c) => c.id === conversationId)?.unread_count) || 0)),
        })),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setError: (error) =>
        set({
          error,
        }),

      setUnreadCount: (unreadCount) =>
        set({
          unreadCount: Math.max(0, Number(unreadCount) || 0),
        }),

      clearMessages: () =>
        set({
          conversations: [],
          currentConversation: null,
          messages: [],
          unreadCount: 0,
        }),
    }),
    {
      name: 'messaging-storage',
      partialize: (state) => ({
        conversations: state.conversations,
        currentConversation: state.currentConversation,
        unreadCount: state.unreadCount,
      }),
    }
  )
);
