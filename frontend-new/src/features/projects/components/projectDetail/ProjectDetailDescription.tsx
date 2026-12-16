import React from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { Project } from '../../types/project.types';
import { DetailFieldLabel } from '../../../../components/common/detailEditForm';
import { detailEditHeadingSx } from '../../../../components/common/detailEditStyles';

interface ProjectDetailDescriptionProps {
  currentProject: Project;
}

const ProjectDetailDescription: React.FC<ProjectDetailDescriptionProps> = ({ currentProject }) => {
  const { t } = useTranslation();

  return (
    <>
{/* Description accordions */}
              <Box sx={{ mt: 2 }}>
                <Typography variant="h6" sx={[detailEditHeadingSx, { mb: 1.5 }]}>
                  {t('project_detail_description')}
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                    gap: 2,
                    alignItems: 'start',
                  }}
                >
                  {[
                    { key: 'Objectives', label: t('objectives') },
                    { key: 'Scope', label: t('scope') },
                    { key: 'Deliverables', label: t('deliverables') },
                    { key: 'SuccessCriteria', label: t('successCriteria') },
                    { key: 'RisksAssumptions', label: t('risksAssumptions') },
                    { key: 'OtherInformation', label: t('otherInformation') },
                  ].map((section) => {
                    const value =
                      typeof currentProject.description === 'object'
                        ? (currentProject.description as Record<string, string | undefined>)[
                            section.key
                          ]
                        : undefined;
                    if (!value) return null;
                    return (
                      <Accordion
                        key={section.key}
                        defaultExpanded
                        disableGutters
                        elevation={0}
                        sx={{
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 1,
                          minWidth: 0,
                          '&:before': { display: 'none' },
                        }}
                      >
                        <AccordionSummary
                          expandIcon={<ExpandMoreIcon />}
                          aria-controls={`${section.key}-content`}
                          id={`${section.key}-header`}
                        >
                          <DetailFieldLabel sx={{ mb: 0 }}>{section.label}</DetailFieldLabel>
                        </AccordionSummary>
                        <AccordionDetails id={`${section.key}-content`}>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ whiteSpace: 'pre-wrap' }}
                          >
                            {value}
                          </Typography>
                        </AccordionDetails>
                      </Accordion>
                    );
                  })}
                  {(!currentProject.description ||
                    typeof currentProject.description !== 'object' ||
                    !Object.values(currentProject.description).some((v) => v)) && (
                    <Box sx={{ gridColumn: '1 / -1' }}>
                      <Typography variant="body2" color="text.secondary">
                        {t('noDescriptionYet')}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </Box>
    </>
  );
};

export default ProjectDetailDescription;
