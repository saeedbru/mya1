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

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

const hasAclAccess = (acl: unknown, field: 'view' | 'edit' | 'delete'): boolean => {
  if (!acl) return false;
  let parsed: unknown = acl;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      return false;
    }
  }
  const record = asRecord(parsed);
  const arr = Array.isArray(record[field]) ? (record[field] as unknown[]) : [];
  const meEmail = getCurrentUserEmail();
  if (!meEmail) return false;
  return arr.some((e: unknown) => String(e).toLowerCase() === meEmail);
};

export const userHasRoleInProject = (project: unknown): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  const projectRecord = asRecord(project);

  if (Array.isArray(projectRecord.team)) {
    const inTeam = projectRecord.team.some((m: unknown) => {
      const member = asRecord(m);
      if (!m || typeof m !== 'object') return false;
      const assignment = asRecord(member.assignment);
      const memberId = String(member.userId || member.targetUserId || assignment.targetUserId || '');
      const memberEmail = String(member.email || '').toLowerCase();
      return (memberId && memberId === meId) || (memberEmail && memberEmail === meEmail);
    });
    if (inTeam) return true;
  }

  const creatorId = String(projectRecord.creator_id || projectRecord.creatorId || '');
  if (creatorId && creatorId === meId) return true;

  if (hasAclAccess(projectRecord.acl, 'view') || hasAclAccess(projectRecord.acl, 'edit') || hasAclAccess(projectRecord.acl, 'delete')) {
    return true;
  }

  return false;
};

export const userHasRoleInActivity = (activity: unknown): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  const activityRecord = asRecord(activity);

  const creatorId = String(activityRecord.creator_id || activityRecord.creatorId || '');
  if (creatorId && creatorId === meId) return true;

  const coordinatorId = String(activityRecord.coordinator_id || '');
  if (coordinatorId && coordinatorId === meId) return true;

  const coordinatorEmail = String(activityRecord.coordinator || '').toLowerCase();
  if (coordinatorEmail && coordinatorEmail === meEmail) return true;

  if (Array.isArray(activityRecord.assignments)) {
    const inAssignments = activityRecord.assignments.some((a: unknown) => {
      const assignment = asRecord(a);
      if (!a || typeof a !== 'object') return false;
      const nestedAssignment = asRecord(assignment.assignment);
      const user = asRecord(assignment.user);
      const targetId = String(assignment.targetUserId || nestedAssignment.targetUserId || user.id || '');
      const targetEmail = String(assignment.targetEmail || user.email || '').toLowerCase();
      return (targetId && targetId === meId) || (targetEmail && targetEmail === meEmail);
    });
    if (inAssignments) return true;
  }

  if (hasAclAccess(activityRecord.acl, 'view') || hasAclAccess(activityRecord.acl, 'edit') || hasAclAccess(activityRecord.acl, 'delete')) {
    return true;
  }

  return false;
};

export const userHasRoleInResource = (resource: unknown): boolean => {
  const meId = getCurrentUserId();
  const meEmail = getCurrentUserEmail();
  if (!meId && !meEmail) return false;

  const resourceRecord = asRecord(resource);

  const creatorId = String(resourceRecord.creator_id || resourceRecord.creatorId || resourceRecord.created_by || '');
  if (creatorId && creatorId === meId) return true;

  if (Array.isArray(resourceRecord.users)) {
    const inUsers = resourceRecord.users.some((u: unknown) => {
      const userRecord = asRecord(u);
      if (!u || typeof u !== 'object') return false;
      const assignment = asRecord(userRecord.assignment);
      const userId = String(userRecord.userId || userRecord.targetUserId || assignment.targetUserId || '');
      const userEmail = String(userRecord.email || '').toLowerCase();
      return (userId && userId === meId) || (userEmail && userEmail === meEmail);
    });
    if (inUsers) return true;
  }

  if (Array.isArray(resourceRecord.assignments)) {
    const inAssignments = resourceRecord.assignments.some((a: unknown) => {
      const assignment = asRecord(a);
      if (!a || typeof a !== 'object') return false;
      const targetId = String(assignment.targetUserId || '');
      return targetId && targetId === meId;
    });
    if (inAssignments) return true;
  }

  if (hasAclAccess(resourceRecord.acl, 'view') || hasAclAccess(resourceRecord.acl, 'edit') || hasAclAccess(resourceRecord.acl, 'delete')) {
    return true;
  }

  return false;
};
