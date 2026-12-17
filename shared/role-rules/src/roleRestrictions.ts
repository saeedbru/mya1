export type AddMemberEntityType = 'project' | 'activity' | 'resource';

export const forbiddenRoleInputs: Record<AddMemberEntityType, string[]> = {
  project: [
    'creator',
    'Creator',
    'ایجادکننده',
    'creator_role',
    'team_role_creator',
    'owner',
    'Owner',
    'Project Owner',
    'مالک پروژه',
    'project_owner',
    'team_role_owner',
  ],
  activity: [
    'creator',
    'Creator',
    'ایجادکننده',
    'creator_role',
    'team_role_creator',
    'coordinator',
    'Coordinator',
    'هماهنگ‌کننده',
    'هماهنگ کننده',
    'coordinator_role',
    'team_role_coordinator',
    'supplier',
    'Supplier',
    'تامین‌کننده',
    'تامین کننده',
    'provider',
    'Provider',
    'team_role_supplier',
    'team_role_provider',
  ],
  resource: [
    'creator',
    'Creator',
    'ایجادکننده',
    'creator_role',
    'team_role_creator',
    'provider',
    'Provider',
    'تامین‌کننده',
    'تامین کننده',
    'supplier',
    'Supplier',
    'team_role_provider',
    'team_role_supplier',
  ],
};

const normalizeRoleValue = (value: string): string =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[\s\-_/.]/g, '')
    .replace(/[\u064a\u0649\u06cc]/g, 'y')
    .replace(/[\u0643\u06a9]/g, 'k');

const forbiddenRoleCache: Partial<Record<AddMemberEntityType, Set<string>>> = {};

export const isForbiddenRole = (role: string, entityType: AddMemberEntityType): boolean => {
  const normalized = normalizeRoleValue(role);
  if (!normalized) return false;

  let forbidden = forbiddenRoleCache[entityType];
  if (!forbidden) {
    forbidden = new Set(forbiddenRoleInputs[entityType].map(normalizeRoleValue));
    forbiddenRoleCache[entityType] = forbidden;
  }
  return forbidden.has(normalized);
};

export const isForbiddenAssignmentRole = (
  role: string | undefined,
  displayRole: string | undefined,
  entityType: AddMemberEntityType
): boolean =>
  isForbiddenRole(String(role || ''), entityType) ||
  isForbiddenRole(String(displayRole || ''), entityType);

export const isForbiddenRoleChange = (
  role: string | undefined,
  displayRole: string | undefined,
  currentRole: string | undefined,
  entityType: AddMemberEntityType,
  currentDisplayRole?: string
): boolean => {
  const roleChanged = role !== undefined && String(role) !== String(currentRole ?? '');
  const displayBaseline = currentDisplayRole || currentRole || '';
  const displayChanged = displayRole !== undefined && String(displayRole) !== String(displayBaseline);

  if (!roleChanged && !displayChanged) return false;

  return isForbiddenAssignmentRole(role, displayRole, entityType);
};