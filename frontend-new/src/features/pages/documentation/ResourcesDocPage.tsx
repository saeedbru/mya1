import React from 'react';
import { useTranslation } from 'react-i18next';
import DocumentationSection from './DocumentationSection';

const ResourcesDocPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <DocumentationSection
      title={t('documentation_resources') || 'Resources'}
      intro={t('documentation_resources_desc') || 'Upload, share, and manage project files and resources.'}
      lastUpdated="documentationLastUpdated"
      date={t('documentationDate') || ''}
      sections={[
        {
          title: t('documentation_resources_uploading') || 'Uploading Resources',
          text: t('documentation_resources_uploading_desc') || 'Upload and share files with your project team:',
          items: [
            { title: t('documentation_resources_file_types') || 'Supported File Types', description: t('documentation_resources_file_types_desc') || 'Documents: PDF, DOC, DOCX. Images: PNG, JPG, GIF. Videos: MP4, MOV. Archives: ZIP, RAR.' },
            { title: t('documentation_resources_upload_process') || 'Upload Process', description: t('documentation_resources_upload_process_desc') || 'Drag and drop files or browse to select from your computer.' },
            { title: t('documentation_resources_file_organization') || 'File Organization', description: t('documentation_resources_file_organization_desc') || 'Organize resources by project, type, and tags.' },
            { title: t('documentation_resources_editable_entities') || 'Project and activity selection', description: t('documentation_resources_editable_entities_desc') || 'Only the names of projects and activities you can edit are shown; IDs are hidden from the list.' },
          ],
        },
        {
          title: t('documentation_resources_managing') || 'Managing Resources',
          text: t('documentation_resources_managing_desc') || 'Edit, share, and control access to your resources:',
          items: [
            { title: t('documentation_resources_details') || 'Resource Details', description: t('documentation_resources_details_desc') || 'View file information, download history, and access permissions.' },
            { title: t('documentation_resources_sharing') || 'Sharing Resources', description: t('documentation_resources_sharing_desc') || 'Share files with team members or generate public links.' },
            { title: t('documentation_resources_version_control') || 'Version Control', description: t('documentation_resources_version_control_desc') || 'Track changes and manage different versions of a resource.' },
          ],
        },
      ]}
      relatedLinks={[
        { title: t('documentation_projects') || 'Projects', path: '/documentation/projects' },
        { title: t('documentation_activities') || 'Activities & Tasks', path: '/documentation/activities' },
      ]}
    />
  );
};

export default ResourcesDocPage;
