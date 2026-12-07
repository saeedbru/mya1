import React from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import IconButton from '@mui/material/IconButton';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useRTL } from '../../contexts/RTLContext';
import { tokens } from '../../styles/tokens';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  actions?: React.ReactNode;
}

const sizeMap: Record<string, string> = {
  sm: 'xs',
  md: 'md',
  lg: 'lg',
  xl: 'xl',
};

const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  size = 'md',
  children,
  actions,
}) => {
  const { isRTL } = useRTL();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={sizeMap[size] as any}
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: tokens.borderRadius.lg,
          direction: isRTL ? 'rtl' : 'ltr',
        },
      }}
    >
      {title && (
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 3, py: 2 }}>
          {title}
          <IconButton onClick={onClose} size="small" aria-label="close">
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
      )}
      <DialogContent dividers sx={{ px: 3, py: 2 }}>{children}</DialogContent>
      {actions && <DialogActions sx={{ px: 3, py: 2, justifyContent: isRTL ? 'flex-start' : 'flex-end' }}>{actions}</DialogActions>}
    </Dialog>
  );
};

export default Modal;
