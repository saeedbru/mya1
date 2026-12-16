export const getProjectDisplayName = (project: unknown): string => {
  if (!project || typeof project !== 'object') return '';

  const record = project as Record<string, unknown>;
  return String(
    record.projectname ||
    record.name ||
    record.title ||
    record.id ||
    ''
  );
};
