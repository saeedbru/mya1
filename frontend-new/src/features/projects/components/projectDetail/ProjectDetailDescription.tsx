import React from 'react';
import { Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { Project } from '../../types/project.types';
import { detailEditHeadingSx } from '../../../../components/common/detailEditStyles';
import DescriptionFieldsAccordion from '../../../../components/common/DescriptionFieldsAccordion';

interface ProjectDetailDescriptionProps {
  currentProject: Project;
}

const ProjectDetailDescription: React.FC<ProjectDetailDescriptionProps> = ({ currentProject }) => {
  const { t } = useTranslation();

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="h6" sx={[detailEditHeadingSx, { mb: 1.5 }]}>
        {t('project_detail_description')}
      </Typography>
      <DescriptionFieldsAccordion description={currentProject.description} />
    </Box>
  );
};

export default ProjectDetailDescription;
