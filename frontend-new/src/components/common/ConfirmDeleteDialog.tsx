import React from 'react';
import { useTranslation } from 'react-i18next';
import StandardDialog from './StandardDialog';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

export interface ConfirmDeleteDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  entityName?: string;
}

const ConfirmDeleteDialog: React.FC<ConfirmDeleteDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  loading = false,
  entityName,
}) => {
  const { t } = useTranslation();
  const handleConfirm = async () => {
    await onConfirm();
  };

  return (
    <StandardDialog
      open={open}
      onClose={onClose}
      title={title}
      size="xs"
      actions={
        <>
          <Button onClick={onClose} disabled={loading}>
            {t('cancel')}
          </Button>
          <Button onClick={handleConfirm} variant="contained" color="error" disabled={loading}>
            {loading ? <CircularProgress size={20} /> : confirmLabel || t('delete')}
          </Button>
        </>
      }
    >
      <Typography variant="body2">{message}</Typography>
      {entityName && (
        <Typography variant="body2" sx={{ mt: 1, fontWeight: 500 }}>
          {entityName}
        </Typography>
      )}
    </StandardDialog>
  );
};

export default ConfirmDeleteDialog;
