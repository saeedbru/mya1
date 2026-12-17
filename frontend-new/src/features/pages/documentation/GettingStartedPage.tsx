import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const GettingStartedPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('documentationGettingStartedTitle') || 'Getting Started'}
      intro={t('documentationGettingStartedText') || 'Follow these steps to quickly get up and running with A1 Platform.'}
      lastUpdated="documentationLastUpdated"
      date={t('documentationDate') || ''}
      sections={[
        {
          title: t('documentationAccountSetupTitle') || 'Account Setup',
          text: t('documentationAccountSetupText') || 'First, you will need to create and configure your account:',
          items: [
            { title: t('documentationCreateAccount') || 'Create your account', description: t('documentationVerifyEmail') || 'Verify your email address' },
            { title: t('documentationCompleteProfile') || 'Complete your profile' },
            { title: t('documentationSetPreferences') || 'Set language & notification preferences' },
          ],
        },
        {
          title: t('documentationFirstStepsTitle') || 'First Steps',
          text: t('documentationFirstStepsText') || 'After setting up your account, take these initial steps:',
          items: [
            { title: t('documentationExploreInterface') || 'Explore the UI & navigation' },
            { title: t('documentationCreateFirstProject') || 'Create your first project' },
            { title: t('documentationInviteTeamMembers') || 'Invite team members' },
            { title: t('documentationSetupNotifications') || 'Configure notifications' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentation_api_reference') || 'API Reference', path: '/documentation/api' },
        { title: t('documentation_projects') || 'Projects', path: '/documentation/projects' },
      ]}
    />
  );
};

export default GettingStartedPage;
