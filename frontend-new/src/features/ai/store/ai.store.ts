import { create } from 'zustand';

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface AISuggestion {
  id: string;
  title: string;
  description: string;
  action?: string;
  route?: string;
}

interface AIState {
  messages: AIMessage[];
  suggestions: AISuggestion[];
  isLoading: boolean;
  error: string | null;
  isOpen: boolean;
  addMessage: (message: Omit<AIMessage, 'id' | 'timestamp'>) => void;
  clearMessages: () => void;
  setSuggestions: (suggestions: AISuggestion[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setIsOpen: (isOpen: boolean) => void;
  toggleOpen: () => void;
}

export const useAIStore = create<AIState>()((set) => ({
  messages: [],
  suggestions: [],
  isLoading: false,
  error: null,
  isOpen: false,

  addMessage: (message) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          ...message,
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          timestamp: new Date().toISOString(),
        },
      ],
    })),

  clearMessages: () =>
    set({
      messages: [],
    }),

  setSuggestions: (suggestions) =>
    set({
      suggestions,
    }),

  setLoading: (isLoading) =>
    set({
      isLoading,
    }),

  setError: (error) =>
    set({
      error,
    }),

  setIsOpen: (isOpen) =>
    set({
      isOpen,
    }),

  toggleOpen: () =>
    set((state) => ({
      isOpen: !state.isOpen,
    })),
}));
