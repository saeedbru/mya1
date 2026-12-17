import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const UsersDocPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('documentation_users') || 'Users & Teams'}
      intro={t('documentation_users_desc') || 'Manage users, invite team members, and define roles and permissions.'}
      lastUpdated="documentationLastUpdated"
      date={t('documentationDate') || ''}
      sections={[
        {
          title: t('documentationCollaborationTitle') || 'Team Collaboration',
          text: t('documentationCollaborationText') || 'A1 Platform provides powerful collaboration tools to keep your team connected:',
          items: [
            { title: t('documentationTeamCommunication') || 'Real-time Team Communication' },
            { title: t('documentationFileSharing') || 'File Sharing & Document Collaboration' },
            { title: t('documentationNotificationCenter') || 'Centralized Notification Management' },
          ],
        },
        {
          title: t('documentationSupportTitle') || 'Support',
          text: t('documentationSupportText') || 'Need help? Our support team is here to assist you:',
          items: [
            { title: t('documentationSupportEmail') || 'Email' },
            { title: t('documentationSupportPhone') || 'Phone' },
            { title: t('documentationSupportHours') || 'Support Hours', description: t('documentationSupportHoursTime') || 'Monday - Friday, 9:00 AM - 6:00 PM (Iran Time)' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentation_activities') || 'Activities & Tasks', path: '/documentation/activities' },
        { title: t('documentation_help_center') || 'Help Center', path: '/help' },
      ]}
    />
  );
};

export default UsersDocPage;
