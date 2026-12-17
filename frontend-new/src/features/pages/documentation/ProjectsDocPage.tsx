import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const ProjectsDocPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('documentationProjectManagementTitle') || 'Project Management'}
      intro={t('documentationProjectManagementText') || 'Learn how to effectively manage your projects from creation to completion.'}
      lastUpdated="documentationLastUpdated"
      date={t('documentationDate') || ''}
      sections={[
        {
          title: t('documentationCreateProjectTitle') || 'Creating Projects',
          text: t('documentationCreateProjectText') || 'Projects are the foundation of your work in A1 Platform.',
          items: [
            { title: t('documentationProjectBasicInfo') || 'Basic Info', description: 'Enter project name, domain, and basic information' },
            { title: t('documentationProjectDescription') || 'Description', description: 'Add detailed project description and objectives' },
            { title: t('documentationProjectTimeline') || 'Timeline', description: 'Set project timeline and milestones' },
            { title: t('documentationProjectTeamAssignment') || 'Team Assignment', description: 'Assign team members and define roles' },
          ],
        },
        {
          title: t('documentationBestPracticesTitle') || 'Best Practices',
          text: t('documentationProjectOrganization') || 'Effective project organization strategies:',
          items: [
            { title: t('documentationDataBackup') || 'Data Backup & Recovery' },
            { title: t('documentationSecurity') || 'Security Guidelines' },
            { title: t('documentationPerformanceOptimization') || 'Performance Optimization' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentationGettingStartedTitle') || 'Getting Started', path: '/documentation/getting-started' },
        { title: t('documentation_activities') || 'Activities & Tasks', path: '/documentation/activities' },
      ]}
    />
  );
};

export default ProjectsDocPage;
