export type TeamMemberDetailsInput = {
  roleStartDate?: string | null;
  roleEndDate?: string | null;
  role_start_date?: string | null;
  role_end_date?: string | null;
  description?: string | null;
};

export const normalizeTeamMemberDetails = (input?: TeamMemberDetailsInput | null) => {
  const roleStartDateRaw = input?.roleStartDate ?? input?.role_start_date ?? null;
  const roleEndDateRaw = input?.roleEndDate ?? input?.role_end_date ?? null;
  return {
    roleStartDate: roleStartDateRaw ? String(roleStartDateRaw).slice(0, 10) : null,
    roleEndDate: roleEndDateRaw ? String(roleEndDateRaw).slice(0, 10) : null,
    description: typeof input?.description === 'string' ? input.description.trim() : (input?.description ?? ''),
  };
};
