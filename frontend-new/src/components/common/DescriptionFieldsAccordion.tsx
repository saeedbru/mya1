import React, { useMemo, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';
import { ExpandMore as ExpandMoreIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { DetailFieldLabel } from './detailEditForm';

export interface DescriptionFieldsAccordionProps {
  description?: Record<string, string | undefined> | string | null;
  /** Optional: override section keys/labels */
  sections?: Array<{ key: string; label: string }>;
}

const getFirstLine = (value: string): string => {
  const first = value.split(/\r?\n/).find((line) => line.trim().length > 0) || '';
  return first.trim();
};

const DescriptionFieldsAccordion: React.FC<DescriptionFieldsAccordionProps> = ({
  description,
  sections: sectionsProp,
}) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const sections = useMemo(
    () =>
      sectionsProp ?? [
        { key: 'Objectives', label: t('objectives') },
        { key: 'Scope', label: t('scope') },
        { key: 'Deliverables', label: t('deliverables') },
        { key: 'SuccessCriteria', label: t('successCriteria') },
        { key: 'RisksAssumptions', label: t('risksAssumptions') },
        { key: 'OtherInformation', label: t('otherInformation') },
      ],
    [sectionsProp, t]
  );

  const descriptionObj =
    typeof description === 'object' && description !== null
      ? (description as Record<string, string | undefined>)
      : undefined;

  const hasAnyValue =
    !!descriptionObj && sections.some((s) => !!descriptionObj[s.key]?.trim());

  if (!hasAnyValue) {
    return (
      <Typography variant="body2" color="text.secondary">
        {t('noDescriptionYet')}
      </Typography>
    );
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      {sections.map((section) => {
        const value = descriptionObj?.[section.key];
        if (!value || !value.trim()) return null;
        const isExpanded = !!expanded[section.key];
        const preview = getFirstLine(value);
        return (
          <Accordion
            key={section.key}
            expanded={isExpanded}
            onChange={(_, next) => setExpanded((prev) => ({ ...prev, [section.key]: next }))}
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
              sx={{ alignItems: 'flex-start', '& .MuiAccordionSummary-content': { my: 1.25, minWidth: 0 } }}
            >
              <Box sx={{ minWidth: 0, width: '100%', pr: 1 }}>
                <DetailFieldLabel sx={{ mb: 0 }}>{section.label}</DetailFieldLabel>
                {!isExpanded && preview && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{ mt: 0.5, display: 'block' }}
                  >
                    {preview}
                  </Typography>
                )}
              </Box>
            </AccordionSummary>
            <AccordionDetails id={`${section.key}-content`} sx={{ pt: 0 }}>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                {value}
              </Typography>
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
};

export default DescriptionFieldsAccordion;
