import { getStoredUser } from './authStorage';

export const getCurrentUserId = (): string => {
  if (typeof window === 'undefined') return '';
  const user = getStoredUser();
  return String(user?.id || '');
};

export const getCurrentUserEmail = (): string => {
  if (typeof window === 'undefined') return '';
  const user = getStoredUser();
  return String(user?.email || '').toLowerCase();
};

const hasAclAccess = (acl: any, field: 'view' | 'edit' | 'delete'): boolean => {
  if (!acl) return false;
  let parsed = acl;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return false;
    }
  }
  const arr = Array.isArray(parsed?.[field]) ? parsed[field] : [];
  const meEmail = getCurrentUserEmail();
  if (!meEmail) return false;
  return arr.some((e: string) => String(e).toLowerCase() === meEmail);
};

export const userHasRoleInProject = (project: any): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  if (Array.isArray(project?.team)) {
    const inTeam = project.team.some((m: any) => {
      if (!m || typeof m !== 'object') return false;
      const memberId = String(m.userId || m.targetUserId || m.assignment?.targetUserId || '');
      const memberEmail = String(m.email || '').toLowerCase();
      return (memberId && memberId === meId) || (memberEmail && memberEmail === meEmail);
    });
    if (inTeam) return true;
  }

  const creatorId = String(project?.creator_id || project?.creatorId || project?.creatorId || '');
  if (creatorId && creatorId === meId) return true;

  if (hasAclAccess(project?.acl, 'view') || hasAclAccess(project?.acl, 'edit') || hasAclAccess(project?.acl, 'delete')) {
    return true;
  }

  return false;
};

export const userHasRoleInActivity = (activity: any): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  const creatorId = String(activity?.creator_id || activity?.creatorId || '');
  if (creatorId && creatorId === meId) return true;

  const coordinatorId = String(activity?.coordinator_id || '');
  if (coordinatorId && coordinatorId === meId) return true;

  const coordinatorEmail = String(activity?.coordinator || '').toLowerCase();
  if (coordinatorEmail && coordinatorEmail === meEmail) return true;

  if (Array.isArray(activity?.assignments)) {
    const inAssignments = activity.assignments.some((a: any) => {
      if (!a || typeof a !== 'object') return false;
      const targetId = String(a.targetUserId || a.assignment?.targetUserId || a.user?.id || '');
      const targetEmail = String(a.targetEmail || a.user?.email || '').toLowerCase();
      return (targetId && targetId === meId) || (targetEmail && targetEmail === meEmail);
    });
    if (inAssignments) return true;
  }

  if (hasAclAccess(activity?.acl, 'view') || hasAclAccess(activity?.acl, 'edit') || hasAclAccess(activity?.acl, 'delete')) {
    return true;
  }

  return false;
};

export const userHasRoleInResource = (resource: any): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  const creatorId = String(resource?.creator_id || resource?.creatorId || resource?.created_by || '');
  if (creatorId && creatorId === meId) return true;

  if (Array.isArray(resource?.users)) {
    const inUsers = resource.users.some((u: any) => {
      if (!u || typeof u !== 'object') return false;
      const userId = String(u.userId || u.targetUserId || u.assignment?.targetUserId || '');
      const userEmail = String(u.email || '').toLowerCase();
      return (userId && userId === meId) || (userEmail && userEmail === meEmail);
    });
    if (inUsers) return true;
  }

  if (Array.isArray(resource?.assignments)) {
    const inAssignments = resource.assignments.some((a: any) => {
      if (!a || typeof a !== 'object') return false;
      const targetId = String(a.targetUserId || '');
      return targetId && targetId === meId;
    });
    if (inAssignments) return true;
  }

  if (hasAclAccess(resource?.acl, 'view') || hasAclAccess(resource?.acl, 'edit') || hasAclAccess(resource?.acl, 'delete')) {
    return true;
  }

  return false;
};