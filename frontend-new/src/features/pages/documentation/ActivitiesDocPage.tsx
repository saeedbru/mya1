import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const ActivitiesDocPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('documentationTaskManagementTitle') || 'Task Management'}
      intro={t('documentationTaskManagementText') || 'Organize and track work with our comprehensive task management system:'}
      lastUpdated="documentationLastUpdated"
      date={t('documentationDate') || ''}
      sections={[
        {
          title: t('documentationCreateTasks') || 'Create Tasks',
          text: t('documentationCreateActivitiesAccess') || 'Create and organize activities within projects you can edit.',
          items: [
            { title: t('documentationAssignTasks') || 'Assign Tasks', description: 'Assign tasks to team members' },
            { title: t('documentationTrackProgress') || 'Track Progress', description: 'Track progress and update task status' },
            { title: t('documentationSetDeadlines') || 'Deadlines', description: 'Set deadlines and priority levels' },
          ],
        },
        {
          title: t('documentationCollaborationTitle') || 'Collaboration Features',
          text: t('documentationCollaborationText') || 'A1 Platform provides powerful collaboration tools to keep your team connected:',
          items: [
            { title: t('documentationTeamCommunication') || 'Real-time Team Communication' },
            { title: t('documentationFileSharing') || 'File Sharing & Document Collaboration' },
            { title: t('documentationRealTimeUpdates') || 'Real-time Project Updates' },
            { title: t('documentationCommentSystem') || 'Comment & Feedback System' },
            { title: t('documentationNotificationCenter') || 'Centralized Notification Management' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentation_projects') || 'Projects', path: '/documentation/projects' },
        { title: t('documentation_users') || 'Users & Teams', path: '/documentation/users' },
      ]}
    />
  );
};

export default ActivitiesDocPage;
