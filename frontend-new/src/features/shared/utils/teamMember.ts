import { Public as PublicIcon, Lock as LockIcon, Block as RejectedIcon } from '@mui/icons-material';
import type { SvgIconComponent } from '@mui/icons-material';

export type TeamMasking = 'public' | 'private' | 'rejected';
export type TeamEntityType = 'project' | 'activity' | 'resource' | 'legal_entity';

export interface TeamMemberLike {
  id?: string;
  userId?: string;
  targetUserId?: string;
  name?: string;
  username?: string;
  email?: string;
  role?: string;
  displayRole?: string;
  isPrimary?: boolean;
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string | null;
  masking?: string | null;
  status?: string;
  avatarUrl?: string;
  avatarThumb?: string;
  createdAt?: string;
  updatedAt?: string;
  assignment?: {
    masking?: string | null;
    status?: string;
    targetUserId?: string;
    updatedAt?: string;
  } | null;
  user?: {
    id?: string;
    name?: string;
    displayName?: string;
    display_name?: string;
    username?: string;
    email?: string;
    avatar?: string;
    avatarThumb?: string;
  } | null;
}

export interface TeamMemberView {
  id: string;
  userId: string;
  name: string;
  username?: string;
  email?: string;
  avatarUrl?: string;
  avatarThumb?: string;
  role: string;
  displayRole?: string;
  isPrimary?: boolean;
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  description?: string | null;
  masking: TeamMasking;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  sourceEntity: TeamEntityType;
  raw: TeamMemberLike;
}

/** Normalize masking value from either direct field or nested assignment.masking. */
export const normalizeTeamMasking = (value: unknown): TeamMasking => {
  return value === 'public' || value === 'private' || value === 'rejected' ? value : 'private';
};

/** Read masking from common team-member shapes across entities. */
export const getTeamMemberMasking = (member: TeamMemberLike | null | undefined): TeamMasking => {
  return normalizeTeamMasking(member?.assignment?.masking ?? member?.masking);
};

export const TEAM_MASKING_ICON_MAP: Record<TeamMasking, SvgIconComponent> = {
  public: PublicIcon,
  private: LockIcon,
  rejected: RejectedIcon,
};

export const TEAM_MASKING_COLOR_MAP: Record<TeamMasking, 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning'> = {
  public: 'success',
  private: 'info',
  rejected: 'error',
};

const firstString = (...values: unknown[]): string => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
};

const optionalString = (...values: unknown[]): string | undefined => {
  const value = firstString(...values);
  return value || undefined;
};

export const toTeamMemberView = (
  member: TeamMemberLike | null | undefined,
  sourceEntity: TeamEntityType,
): TeamMemberView => {
  const m = member || {};
  const user = m.user || undefined;
  const userId = firstString(m.userId, m.targetUserId, m.assignment?.targetUserId, user?.id, m.id);
  const name = firstString(m.name, user?.name, user?.displayName, user?.display_name, m.username, user?.username, m.email, user?.email, userId);
  return {
    id: firstString(m.id, userId),
    userId,
    name,
    username: optionalString(m.username, user?.username),
    email: optionalString(m.email, user?.email),
    avatarUrl: optionalString(m.avatarUrl, user?.avatar),
    avatarThumb: optionalString(m.avatarThumb, user?.avatarThumb),
    role: typeof m.role === 'string' ? m.role : '',
    displayRole: optionalString(m.displayRole),
    isPrimary: m.isPrimary === true,
    roleStartDate: m.roleStartDate ?? null,
    roleEndDate: m.roleEndDate ?? null,
    description: m.description ?? null,
    masking: getTeamMemberMasking(m),
    status: optionalString(m.status, m.assignment?.status),
    createdAt: optionalString(m.createdAt),
    updatedAt: optionalString(m.updatedAt, m.assignment?.updatedAt),
    sourceEntity,
    raw: m,
  };
};

export const toTeamMemberViews = (
  members: Array<TeamMemberLike | null | undefined> | null | undefined,
  sourceEntity: TeamEntityType,
): TeamMemberView[] => (Array.isArray(members) ? members : []).map((m) => toTeamMemberView(m, sourceEntity));
