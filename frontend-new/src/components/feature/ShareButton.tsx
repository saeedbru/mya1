import React, { useState } from 'react';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import ShareIcon from '@mui/icons-material/Share';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import { tokens } from '../../styles/tokens';
import { useTranslation } from 'react-i18next';

export interface ShareButtonProps {
  entityType: string;
  entityId: string;
  title: string;
}

const ShareButton: React.FC<ShareButtonProps> = ({ entityType, entityId, title }) => {
  const { t } = useTranslation();
  const [openSnackbar, setOpenSnackbar] = useState(false);

  const handleShare = async () => {
    const url = `${window.location.origin}/${entityType}/${entityId}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setOpenSnackbar(true);
      }
    } catch {
      // ignore
    }
  };

  return (
    <>
      <Tooltip title={t('share')}>
        <IconButton onClick={handleShare} size="small">
          <ShareIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Tooltip>
      <Snackbar
        open={openSnackbar}
        autoHideDuration={2000}
        onClose={() => setOpenSnackbar(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setOpenSnackbar(false)}
          severity="success"
          icon={<ContentCopyIcon />}
          sx={{ borderRadius: tokens.borderRadius.md }}
        >
          {t('link_copied_to_clipboard') || 'لینک کپی به کلیپبورد شد'}
        </Alert>
      </Snackbar>
    </>
  );
};

export default ShareButton;
