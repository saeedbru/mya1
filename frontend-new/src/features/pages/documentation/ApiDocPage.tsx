import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const ApiDocPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('apiReferenceTitle') || 'API Reference'}
      intro={t('apiReferenceIntroText') || 'Welcome to the A1 Platform API Reference.'}
      lastUpdated="apiReferenceLastUpdated"
      date={t('apiReferenceDate') || ''}
      sections={[
        {
          title: t('apiReferenceAuthenticationTitle') || 'Authentication',
          text: t('apiReferenceAuthenticationText') || 'A1 Platform API uses Bearer token authentication.',
          items: [
            { title: t('apiReferenceTokenTitle') || 'Getting Access Token', description: t('apiReferenceTokenText') || '' },
            { title: t('apiReferenceHeadersTitle') || 'Request Headers', description: t('apiReferenceHeadersText') || '' },
          ],
        },
        {
          title: t('apiReferenceEndpointsTitle') || 'API Endpoints',
          text: t('apiReferenceEndpointsText') || 'Available API endpoints organized by resource type:',
          items: [
            { title: t('apiReferenceProjectsTitle') || 'Projects API', description: t('apiReferenceGetProjectsDesc') || '' },
            { title: t('apiReferenceCreateProjectDesc') || 'Create Project' },
            { title: t('apiReferenceUpdateProjectDesc') || 'Update Project' },
            { title: t('apiReferenceDeleteProjectDesc') || 'Delete Project' },
            { title: t('apiReferenceUsersTitle') || 'Users API', description: t('apiReferenceGetProfileDesc') || '' },
          ],
        },
        {
          title: t('apiReferenceResponsesTitle') || 'Response Format',
          text: t('apiReferenceResponsesText') || 'All API responses follow a consistent JSON format.',
          items: [
            { title: t('apiReferenceSuccessTitle') || 'Success Response', description: t('apiReferenceSuccessText') || '' },
            { title: t('apiReferenceErrorTitle') || 'Error Response', description: t('apiReferenceErrorText') || '' },
          ],
        },
        {
          title: t('apiReferenceStatusCodesTitle') || 'HTTP Status Codes',
          text: t('apiReferenceStatusCodesText') || 'The API uses standard HTTP status codes:',
          items: [
            { title: t('apiReferenceStatus200') || 'OK' },
            { title: t('apiReferenceStatus201') || 'Created' },
            { title: t('apiReferenceStatus400') || 'Bad Request' },
            { title: t('apiReferenceStatus401') || 'Unauthorized' },
            { title: t('apiReferenceStatus403') || 'Forbidden' },
            { title: t('apiReferenceStatus404') || 'Not Found' },
            { title: t('apiReferenceStatus500') || 'Internal Server Error' },
          ],
        },
        {
          title: t('apiReferenceRateLimitTitle') || 'Rate Limiting',
          text: t('apiReferenceRateLimitText') || 'Rate limiting ensures fair usage:',
          items: [
            { title: t('apiReferenceRateLimit1') || '1000 requests per hour' },
            { title: t('apiReferenceRateLimit2') || 'Rate limit headers in responses' },
            { title: t('apiReferenceRateLimit3') || 'Temporary blocking for excessive usage' },
          ],
        },
        {
          title: t('apiReferenceSDKTitle') || 'SDKs & Examples',
          text: t('apiReferenceSDKText') || 'Official SDKs and code examples:',
          items: [
            { title: t('apiReferenceJavaScriptTitle') || 'JavaScript/Node.js SDK' },
            { title: t('apiReferencePythonTitle') || 'Python SDK' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentationGettingStartedTitle') || 'Getting Started', path: '/documentation/getting-started' },
        { title: t('documentationSupportTitle') || 'Support', path: '/documentation/users' },
      ]}
    />
  );
};

export default ApiDocPage;
