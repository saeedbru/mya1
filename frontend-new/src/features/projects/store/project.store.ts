import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Project, ProjectTeamMember } from '../types/project.types';

export type ProjectMember = ProjectTeamMember;

const normalizeMember = (member: ProjectMember): ProjectMember => {
  if ('assignment' in member && member.assignment) {
    return {
      ...member,
      assignment: {
        ...member.assignment,
        targetUserId: member.assignment.targetUserId || member.userId || '',
      },
    } as ProjectMember;
  }
  return member;
};

interface ProjectState {
  projects: Project[];
  currentProject: Project | null;
  members: ProjectMember[];
  isLoading: boolean;
  error: string | null;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project | null | ((prev: Project | null) => Project | null)) => void;
  setMembers: (members: ProjectMember[]) => void;
  addProject: (project: Project) => void;
  updateProject: (projectId: string, updates: Partial<Project>) => void;
  removeProject: (projectId: string) => void;
  addMember: (member: ProjectMember) => void;
  updateMember: (memberId: string, updates: Partial<ProjectMember>) => void;
  removeMember: (memberId: string) => void;
  updateMemberMasking: (memberId: string, masking: string) => void;
  addTeamMember: (member: any) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setPagination: (pagination: any) => void;
  clearProjects: () => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      projects: [],
      currentProject: null,
      members: [],
      isLoading: false,
      error: null,
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      },
      
      setProjects: (projects) =>
        set({
          projects: Array.isArray(projects) ? projects : [],
          error: null,
        }),
      
      setCurrentProject: (project) =>
        set((state) => ({
          currentProject:
            typeof project === 'function'
              ? (project as (prev: Project | null) => Project | null)(state.currentProject)
              : project,
          error: null,
        })),
      
      setMembers: (members) =>
        set({
          members,
          error: null,
        }),
      
      addProject: (project) =>
        set((state) => ({
          projects: [project, ...state.projects],
        })),
      
      updateProject: (projectId, updates) =>
        set((state) => ({
          projects: state.projects.map((p) =>
            p.id === projectId ? { ...p, ...updates } : p
          ),
          currentProject: state.currentProject?.id === projectId
            ? { ...state.currentProject, ...updates }
            : state.currentProject,
        })),
      
      removeProject: (projectId) =>
        set((state) => ({
          projects: state.projects.filter((p) => p.id !== projectId),
          currentProject: state.currentProject?.id === projectId
            ? null
            : state.currentProject,
        })),
      
      addMember: (member) =>
        set((state) => ({
          members: [...state.members, normalizeMember(member)],
        })),
      
      updateMember: (memberId, updates) =>
        set((state) => ({
          members: state.members.map((m) =>
            m.id === memberId ? normalizeMember({ ...m, ...updates } as ProjectMember) : m
          ),
        })),
      
      removeMember: (memberId) =>
        set((state) => ({
          members: state.members.filter((m) => m.id !== memberId),
        })),

      updateMemberMasking: (memberId, masking) =>
        set((state) => ({
          members: state.members.map((m) => {
            if (m.id !== memberId) return m;
            if ('assignment' in m && m.assignment) {
              return normalizeMember({ ...m, assignment: { ...m.assignment, masking: masking as any, updatedAt: new Date().toISOString() } } as ProjectMember);
            }
            return normalizeMember({ ...m, masking: masking as any } as unknown as ProjectMember);
          }),
        })),

      addTeamMember: (member) =>
        set((state) => ({
          members: [...state.members, member],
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
      
      clearProjects: () =>
        set({
          projects: [],
          currentProject: null,
          members: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
          },
        }),
    }),
    {
      name: 'project-storage',
      partialize: (state) => ({
        projects: state.projects,
        currentProject: state.currentProject,
      }),
    }
  )
);
