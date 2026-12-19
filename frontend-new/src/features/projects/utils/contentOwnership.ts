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

export const userCanEditActivity = (activity: unknown): boolean => {
  const user = getStoredUser();
  if (!user || !activity) return false;

  const activityRecord = asRecord(activity);
  const userId = String(user.userId || user.id || '');
  const userEmail = String(user.email || '').toLowerCase();
  const username = String(user.username || '').toLowerCase();

  if ([user.role, user.type].some((role) => String(role || '').toLowerCase() === 'admin')) return true;

  const coordinator = asRecord(activityRecord.coordinator);
  const coordinatorId = String(activityRecord.coordinator_id || activityRecord.coordinatorId || coordinator.id || '');
  if (userId && coordinatorId === userId) return true;

  const assignments = Array.isArray(activityRecord.assignments) ? activityRecord.assignments : [];
  const isCoordinator = assignments.some((value: unknown) => {
    const assignment = asRecord(value);
    const assignedUser = asRecord(assignment.user);
    const assignmentId = String(assignment.targetUserId || assignment.user_id || '');
    const assignmentEmail = String(assignment.targetEmail || assignedUser.email || '').toLowerCase();
    return (
      String(assignment.role || '').toLowerCase() === 'coordinator' &&
      Boolean((userId && assignmentId === userId) || (userEmail && assignmentEmail === userEmail))
    );
  });
  if (isCoordinator) return true;

  const isEditor = assignments.some((value: unknown) => {
    const assignment = asRecord(value);
    const assignmentId = String(assignment.targetUserId || assignment.user_id || '');
    const role = String(assignment.role || '').toLowerCase();
    const masking = String(assignment.masking || assignment.status || '').toLowerCase();
    return Boolean(
      userId &&
      assignmentId === userId &&
      (role === 'coordinator' || role === 'editor') &&
      masking !== 'rejected'
    );
  });
  if (isEditor) return true;

  const acl = asRecord(activityRecord.acl);
  const editEntries = Array.isArray(acl.edit) ? acl.edit : [];
  const userTokens = [userId, userEmail, username].filter(Boolean);
  return editEntries.some((entry: unknown) =>
    userTokens.some((token) => String(entry).toLowerCase() === token)
  );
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
