import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Resource } from '../types/resource.types';

interface ResourceState {
  resources: Resource[];
  currentResource: Resource | null;
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  setResources: (resources: Resource[]) => void;
  setCurrentResource: (resource: Resource | null) => void;
  addResource: (resource: Resource) => void;
  updateResource: (resourceId: string, updates: Partial<Resource>) => void;
  removeResource: (resourceId: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setPagination: (pagination: any) => void;
  clearResources: () => void;
}

export const useResourceStore = create<ResourceState>()(
  persist(
    (set) => ({
      resources: [],
      currentResource: null,
      isLoading: false,
      error: null,
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
      
      setResources: (resources) =>
        set({
          resources: Array.isArray(resources) ? resources : [],
          error: null,
        }),
      
      setCurrentResource: (resource) =>
        set({
          currentResource: resource,
          error: null,
        }),
      
      addResource: (resource) =>
        set((state) => ({
          resources: [resource, ...state.resources],
        })),
      
      updateResource: (resourceId, updates) =>
        set((state) => ({
          resources: state.resources.map((r) =>
            r.id === resourceId ? { ...r, ...updates } : r
          ),
          currentResource: state.currentResource?.id === resourceId
            ? { ...state.currentResource, ...updates }
            : state.currentResource,
        })),
      
      removeResource: (resourceId) =>
        set((state) => ({
          resources: state.resources.filter((r) => r.id !== resourceId),
          currentResource: state.currentResource?.id === resourceId
            ? null
            : state.currentResource,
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
      
      clearResources: () =>
        set({
          resources: [],
          currentResource: null,
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
          },
        }),
    }),
    {
      name: 'resource-storage',
      partialize: (state) => ({
        resources: state.resources,
        currentResource: state.currentResource,
      }),
    }
  )
);
