import React from 'react';
import { Box, Button, TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import StandardDialog from '../../../components/common/StandardDialog';

export interface TeamMemberDetailsDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: () => void;
  saving?: boolean;
  disabled?: boolean;
  startDate: string;
  endDate: string;
  description: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  descriptionMinRows?: number;
}

const TeamMemberDetailsDialog: React.FC<TeamMemberDetailsDialogProps> = ({
  open,
  onClose,
  onSave,
  saving = false,
  disabled = false,
  startDate,
  endDate,
  description,
  onStartDateChange,
  onEndDateChange,
  onDescriptionChange,
  descriptionMinRows = 3,
}) => {
  const { t } = useTranslation();

  return (
    <StandardDialog
      open={open}
      onClose={onClose}
      size="sm"
      fullScreenOnMobile
      title={t('edit_team_member_details') || 'Edit team member details'}
      actions={
        <>
          <Button onClick={onClose} disabled={saving}>
            {t('cancel') || 'Cancel'}
          </Button>
          <Button onClick={onSave} variant="contained" disabled={saving || disabled}>
            {saving ? t('saving') || 'Saving...' : t('save') || 'Save'}
          </Button>
        </>
      }
    >
      <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TextField
          size="small"
          type="date"
          label={t('role_start_date') || 'Role start date'}
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
        />
        <TextField
          size="small"
          type="date"
          label={t('role_end_date') || 'Role end date'}
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
        />
        <TextField
          size="small"
          label={t('achievements_description') || 'Achievements / Description'}
          fullWidth
          multiline
          minRows={descriptionMinRows}
          InputLabelProps={{ shrink: true }}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder={t('achievements_description_placeholder') || 'Describe role achievements and responsibilities'}
        />
      </Box>
    </StandardDialog>
  );
};

export default TeamMemberDetailsDialog;
