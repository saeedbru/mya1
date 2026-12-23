import React from 'react';
import { Box, TableCell, TableRow, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import ExpandableText from '../../../components/common/ExpandableText';

interface TeamMemberDescriptionRowProps {
  description?: string | null;
  colSpan: number;
}

export const TeamMemberDescriptionRow: React.FC<TeamMemberDescriptionRowProps> = ({ description, colSpan }) => {
  const { t } = useTranslation();
  if (!description?.trim()) return null;
  return (
    <TableRow>
      <TableCell colSpan={colSpan} sx={{ pt: 0, pb: 1 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, whiteSpace: 'nowrap', flexShrink: 0, lineHeight: 1.6 }}>
            {t('achievements_description') || 'Description'}:
          </Typography>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <ExpandableText text={description} variant="body2" />
          </Box>
        </Box>
      </TableCell>
    </TableRow>
  );
};
