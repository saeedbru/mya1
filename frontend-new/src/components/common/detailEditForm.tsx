import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import type { Theme } from '@mui/material';
import type { SystemStyleObject } from '@mui/system';
import {
  detailEditActionsSx,
  detailEditCancelButtonSx,
  detailEditHeadingSx,
  detailEditLabelSx,
  detailEditSaveButtonSx,
} from './detailEditStyles';

export const DetailFieldLabel: React.FC<{ children: React.ReactNode; sx?: SystemStyleObject<Theme> }> = ({
  children,
  sx,
}) => (
  <Typography variant="subtitle2" sx={{ ...detailEditLabelSx, ...(sx ?? {}) }}>
    {children}
  </Typography>
);

export const DetailSectionHeading: React.FC<{ children: React.ReactNode; sx?: SystemStyleObject<Theme> }> = ({
  children,
  sx,
}) => (
  <Typography variant="h6" sx={{ ...detailEditHeadingSx, ...(sx ?? {}) }}>
    {children}
  </Typography>
);

interface DetailEditActionsProps {
  onCancel: () => void;
  onSave?: () => void;
  saving?: boolean;
  saveDisabled?: boolean;
  cancelLabel: string;
  saveLabel: string;
  savingLabel?: string;
  hideCancel?: boolean;
}

/**
 * Standard Cancel/Save row for detail-page edit forms.
 * Order/icons are mirrored automatically by flex direction in RTL.
 */
export const DetailEditActions: React.FC<DetailEditActionsProps> = ({
  onCancel,
  onSave,
  saving = false,
  saveDisabled = false,
  cancelLabel,
  saveLabel,
  savingLabel,
  hideCancel = false,
}) => (
  <Box sx={detailEditActionsSx}>
    {!hideCancel && (
      <Button
        type="button"
        size="small"
        variant="outlined"
        onClick={onCancel}
        disabled={saving}
        sx={detailEditCancelButtonSx}
      >
        {cancelLabel}
      </Button>
    )}
    {onSave && (
      <Button
        type="button"
        size="small"
        variant="contained"
        color="primary"
        onClick={onSave}
        disabled={saving || saveDisabled}
        sx={detailEditSaveButtonSx}
      >
        {saving && savingLabel ? savingLabel : saveLabel}
      </Button>
    )}
  </Box>
);

export default DetailEditActions;

