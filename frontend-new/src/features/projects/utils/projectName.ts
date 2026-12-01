export const getProjectDisplayName = (project: any): string => {
  if (!project) return '';

  return (
    project.projectname ||
    project.name ||
    project.title ||
    project.id ||
    ''
  );
};
