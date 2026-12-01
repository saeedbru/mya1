import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Post, Comment } from '../types/post.types';

interface PostState {
  posts: Post[];
  currentPost: Post | null;
  comments: Comment[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  setPosts: (posts: Post[]) => void;
  setCurrentPost: (post: Post | null) => void;
  setComments: (comments: Comment[]) => void;
  addPost: (post: Post) => void;
  upsertPost: (post: Post) => void;
  updatePost: (postId: string, updates: Partial<Post>) => void;
  removePost: (postId: string) => void;
  addComment: (comment: Comment) => void;
  updateComment: (commentId: string, updates: Partial<Comment>) => void;
  removeComment: (commentId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setPagination: (pagination: any) => void;
  clearPosts: () => void;
}

export const usePostStore = create<PostState>()(
  persist(
    (set) => ({
      posts: [],
      currentPost: null,
      comments: [],
      isLoading: false,
      error: null,
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
      
      setPosts: (posts) =>
        set({
          posts: Array.isArray(posts) ? posts : [],
          error: null,
        }),
      
      setCurrentPost: (post) =>
        set({
          currentPost: post,
          error: null,
        }),
      
      setComments: (comments) =>
        set({
          comments,
          error: null,
        }),
      
  addPost: (post) =>
    set((state) => ({
      posts: [post, ...state.posts],
    })),
  
  upsertPost: (post) =>
    set((state) => ({
      posts: state.posts.some((p) => p.id === post.id)
        ? state.posts.map((p) => (p.id === post.id ? { ...p, ...post } : p))
        : [post, ...state.posts],
      currentPost: state.currentPost?.id === post.id
        ? { ...state.currentPost, ...post }
        : state.currentPost,
    })),
  
  updatePost: (postId, updates) =>
    set((state) => ({
      posts: state.posts.map((p) =>
        p.id === postId ? { ...p, ...updates } : p
      ),
      currentPost: state.currentPost?.id === postId
        ? { ...state.currentPost, ...updates }
        : state.currentPost,
    })),
      
      removePost: (postId) =>
        set((state) => ({
          posts: state.posts.filter((p) => p.id !== postId),
          currentPost: state.currentPost?.id === postId
            ? null
            : state.currentPost,
        })),
      
      addComment: (comment) =>
        set((state) => ({
          comments: [...state.comments, comment],
        })),
      
      updateComment: (commentId, updates) =>
        set((state) => ({
          comments: state.comments.map((c) =>
            c.id === commentId ? { ...c, ...updates } : c
          ),
        })),
      
      removeComment: (commentId) =>
        set((state) => ({
          comments: state.comments.filter((c) => c.id !== commentId),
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
      
      clearPosts: () =>
        set({
          posts: [],
          currentPost: null,
          comments: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
          totalPages: 0,
          },
        }),
    }),
    {
      name: 'post-storage',
      partialize: (state) => ({
        posts: state.posts,
        currentPost: state.currentPost,
      }),
    }
  )
);
