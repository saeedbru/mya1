import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  Box,
  Button,
  Typography,
} from '@mui/material';
import { CameraAlt as CameraIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';

interface CoverUploadDialogProps {
  open: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<void>;
  onDelete: () => Promise<void>;
  currentCoverUrl?: string;
}

const CoverUploadDialog: React.FC<CoverUploadDialogProps> = ({
  open,
  onClose,
  onUpload,
  onDelete,
  currentCoverUrl,
}) => {
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { t } = useTranslation();

  const handleClose = () => {
    setPreview('');
    setFile(null);
    setError('');
    onClose();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsLoading(true);
    setError('');

    try {
      await onUpload(file);
      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to upload cover');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      await onDelete();
      handleClose();
    } catch (err: any) {
      setError(err.message || 'Failed to delete cover');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {currentCoverUrl ? (t('change_cover_image') || 'Change Cover CloudUploadRounded') : (t('upload_cover_image') || 'Upload Cover CloudUploadRounded')}
      </DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box
          sx={{
            border: '2px dashed',
            borderColor: 'grey.300',
            borderRadius: 2,
            p: 4,
            textAlign: 'center',
            cursor: 'pointer',
            '&:hover': {
              borderColor: 'primary.main',
            },
          }}
          onClick={() => document.getElementById('cover-input')?.click()}
        >
          <input
            id="cover-input"
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          {preview ? (
            <img src={preview} alt={t('preview_title')} style={{ width: '100%', maxHeight: 200, objectFit: 'contain' }} />
          ) : (
            <Box>
              <CameraIcon sx={{ fontSize: 48, color: 'grey.400' }} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {t('click_to_select_image') || 'Click to select image'}
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>{t('cancel') || 'Cancel'}</Button>
        {currentCoverUrl && (
          <Button onClick={handleDelete} color="error" disabled={isLoading}>
            {isLoading ? <CircularProgress size={24} /> : (t('delete') || 'DeleteRounded')}
          </Button>
        )}
        <Button onClick={handleUpload} variant="contained" disabled={!file || isLoading}>
          {isLoading ? <CircularProgress size={24} /> : (t('upload') || 'Upload')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CoverUploadDialog;
