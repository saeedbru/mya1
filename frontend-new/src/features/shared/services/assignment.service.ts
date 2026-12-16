import projectService from '../../projects/services/project.service';
import activityService from '../../activities/services/activity.service';
import resourceService from '../../resources/services/resource.service';
import { getUserDisplayName } from '../../../utils/userDisplayName';

export interface ContentAssignment {
  id: string;
  userId?: string;
  targetUserId?: string;
  targetEmail?: string;
  role: string;
  masking: 'public' | 'private' | 'rejected';
  displayName: string;
  isCreator?: boolean;
  status?: string;
}

export interface AclState {
  view: string[];
  edit: string[];
  delete: string[];
}

const toContentMasking = (m?: string): ContentAssignment['masking'] => {
  if (m === 'visible') return 'public';
  if (m === 'public') return 'public';
  if (m === 'rejected') return 'rejected';
  return 'private';
};

class SharedAssignmentService {
  private getService(type: 'project' | 'activity' | 'resource') {
    switch (type) {
      case 'project':
        return projectService;
      case 'activity':
        return activityService;
      case 'resource':
        return resourceService;
    }
  }

  async getAssignments(type: 'project' | 'activity' | 'resource', id: string): Promise<ContentAssignment[]> {
    if (type === 'project') {
      const project = await projectService.getProject(id);
      if (!project?.team) return [];
      return project.team.map((member: any) => ({
        id: member.id || member.userId || `team-${member.userId}`,
        userId: member.userId,
        targetUserId: member.userId,
        targetEmail: member.user?.email || member.email || '',
        role: member.displayRole || member.role,
        masking: toContentMasking(member.assignment?.masking),
        displayName: getUserDisplayName(member.user, '') || getUserDisplayName(member, '') || 'Unknown',
        isCreator: String(member.role || '').toLowerCase() === 'project owner',
        status: member.assignment?.status || 'pending',
      }));
    }
    if (type === 'activity') {
      const activity = await activityService.getActivity(id);
      if (!activity?.assignments) return [];
      return activity.assignments.map((a: any) => ({
        id: a.id || `${id}-${a.role}-${a.targetUserId}`,
        userId: a.targetUserId,
        targetUserId: a.targetUserId,
        targetEmail: a.targetEmail || '',
        role: a.role,
        masking: toContentMasking(a.assignment?.masking),
        displayName: getUserDisplayName(a, '') || a.targetUserId || a.targetEmail || 'Unknown',
        isCreator: String(a.role || '').toLowerCase() === 'coordinator',
        status: a.status || 'pending',
      }));
    }
    if (type === 'resource') {
      const resource = await resourceService.getResource(id);
      const users = resource?.users || [];
      return users.map((u: any) => ({
        id: `${id}-${u.userId}`,
        userId: u.userId,
        targetUserId: u.userId,
        targetEmail: u.email || '',
        role: u.role,
        masking: toContentMasking(u.assignment?.masking),
        displayName: getUserDisplayName(u, 'Unknown'),
        isCreator: String(u.role || '').toLowerCase() === 'provider',
        status: u.assignment?.status || 'pending',
      }));
    }
    return [];
  }

  async getAcl(type: 'project' | 'activity' | 'resource', id: string): Promise<AclState> {
    if (type === 'project') {
      const project = await projectService.getProject(id);
      return project?.acl || { view: [], edit: [], delete: [] };
    }
    if (type === 'activity') {
      const activity = await activityService.getActivity(id);
      return activity?.acl || { view: [], edit: [], delete: [] };
    }
    if (type === 'resource') {
      const resource = await resourceService.getResource(id);
      const acl = resource?.resource?.acl || resource?.acl;
      return { view: acl?.view || [], edit: acl?.edit || [], delete: acl?.delete || [] };
    }
    return { view: [], edit: [], delete: [] };
  }

  async addAssignment(
    type: 'project' | 'activity' | 'resource',
    id: string,
    data: { targetUserId?: string; targetEmail?: string; role: string; masking?: 'public' | 'private' | 'rejected'; userName?: string; name?: string; category?: string; displayRole?: string }
  ): Promise<void> {
    if (type === 'project') {
      await projectService.addTeamMember(id, {
        userId: data.targetUserId,
        name: data.name || data.userName || '',
        role: data.role,
        category: data.category || 'team',
        displayRole: data.displayRole || data.role,
        assignment: { masking: data.masking || 'private', targetUserId: data.targetUserId },
      });
    } else if (type === 'activity') {
      await activityService.addAssignment(id, {
        targetUserId: data.targetUserId,
        targetEmail: data.targetEmail,
        name: data.name || data.userName || '',
        role: data.role,
        category: data.category || 'team',
        displayRole: data.displayRole || data.role,
        masking: data.masking || 'private',
      });
    } else if (type === 'resource') {
      await resourceService.addUser(id, data.targetUserId || '', data.role, data.targetEmail, data.name || data.userName || '', data.category || 'team', data.displayRole || data.role);
    }
  }

  async removeAssignment(type: 'project' | 'activity' | 'resource', id: string, assignmentId: string): Promise<void> {
    if (type === 'project') {
      // Use the project update method to remove team member
      const project = await projectService.getProject(id);
      if (project?.team) {
        const updatedTeam = project.team.filter((member: any) => member.id !== assignmentId);
        await projectService.updateProject(id, { team: updatedTeam });
      }
    } else if (type === 'activity') {
      await activityService.removeAssignee(id, assignmentId);
    } else if (type === 'resource') {
      await resourceService.removeUser(id, assignmentId);
    }
  }

  async updateMasking(
    type: 'project' | 'activity' | 'resource',
    id: string,
    assignmentId: string,
    masking: 'public' | 'private' | 'rejected'
  ): Promise<void> {
    if (type === 'project') {
      // Use the project update method to update team member masking
      const project = await projectService.getProject(id);
      if (project?.team) {
        const updatedTeam = project.team.map((member: any) => 
          member.id === assignmentId 
            ? { ...member, assignment: { ...member.assignment, masking } }
            : member
        );
        await projectService.updateProject(id, { team: updatedTeam });
      }
    } else if (type === 'activity') {
      await activityService.updateAssignmentMasking(id, { assignmentId, masking, userId: assignmentId });
    } else if (type === 'resource') {
      await resourceService.updateAssignmentMasking(id, assignmentId, masking);
    }
  }

  async updateAcl(type: 'project' | 'activity' | 'resource', id: string, acl: AclState): Promise<void> {
    if (type === 'project') {
      await projectService.updateACL(id, acl);
    } else if (type === 'activity') {
      await activityService.updateACL(id, acl);
    } else if (type === 'resource') {
      await resourceService.updateACL(id, acl);
    }
  }

  async transferOwnership(type: 'project' | 'activity' | 'resource', id: string, newUserId: string): Promise<void> {
    if (type === 'project') {
      await projectService.transferOwnership(id, newUserId);
    } else if (type === 'activity') {
      await activityService.transferCoordinator(id, newUserId);
    } else if (type === 'resource') {
      await resourceService.transferProvider(id, newUserId);
    }
  }

  async canTransferOwnership(type: 'project' | 'activity' | 'resource', id: string): Promise<boolean> {
    try {
      if (type === 'project') {
        const project = await projectService.getProject(id);
        const team = project?.team || [];
        const currentUserId = typeof window !== 'undefined' ? (() => {
          try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            return user?.id || user?.userId || '';
          } catch {
            return '';
          }
        })() : '';
        const owner = team.find((m: any) => String(m.role || '').toLowerCase() === 'project owner');
        return !!owner && String(owner.userId || '') === String(currentUserId);
      }
      if (type === 'activity') {
        const activity = await activityService.getActivity(id);
        const assignments = activity?.assignments || [];
        const currentUserId = typeof window !== 'undefined' ? (() => {
          try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            return user?.id || user?.userId || '';
          } catch {
            return '';
          }
        })() : '';
        const coordinator = assignments.find((a: any) => String(a.role || '').toLowerCase() === 'coordinator');
        return !!coordinator && String(coordinator.targetUserId || '') === String(currentUserId);
      }
      if (type === 'resource') {
        const resource = await resourceService.getResource(id);
        const users = resource?.users || [];
        const currentUserId = typeof window !== 'undefined' ? (() => {
          try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            return user?.id || user?.userId || '';
          } catch {
            return '';
          }
        })() : '';
        const provider = users.find((u: any) => String(u.role || '').toLowerCase() === 'provider');
        return !!provider && String(provider.userId || '') === String(currentUserId);
      }
      return false;
    } catch {
      return false;
    }
  }
}

export default new SharedAssignmentService();
