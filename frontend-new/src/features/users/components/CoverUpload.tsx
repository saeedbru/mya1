import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import { CameraAlt as CameraIcon } from '@mui/icons-material';
import userService from '../services/user.service';
import { useUserStore } from '../store/user.store';
import { useTranslation } from 'react-i18next';

const CoverUpload: React.FC = () => {
  const { profile, setProfile } = useUserStore();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { t } = useTranslation();

  const handleOpen = () => setOpen(true);
  const handleClose = () => {
    setOpen(false);
    setPreview('');
    setFile(null);
    setError('');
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
      const updated = await userService.uploadCover(file, profile?.id);
      setProfile(updated);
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
      await userService.deleteCover(profile?.id);
      setProfile({ ...(profile || {}), coverImageUrl: undefined } as any);
    } catch (err: any) {
      setError(err.message || 'Failed to delete cover');
    } finally {
      setIsLoading(false);
    }
  };

  const coverUrl = profile?.coverImageUrl;

  const absoluteCoverUrl = coverUrl
    ? coverUrl.startsWith('http')
      ? coverUrl
      : `${import.meta.env.VITE_API_BASE_URL || ''}${coverUrl}`
    : undefined;

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'grey.200',
        minHeight: 200,
      }}
    >
      {absoluteCoverUrl ? (
        <img
          src={absoluteCoverUrl}
          alt="Cover"
          style={{ width: '100%', height: 240, objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Box display="flex" alignItems="center" justifyContent="center" height={200}>
          <Button variant="outlined" startIcon={<CameraIcon />} onClick={handleOpen}>
            {t('add_cover_image') || 'AddRounded Cover CloudUploadRounded'}
          </Button>
        </Box>
      )}

      {absoluteCoverUrl && (
        <Box sx={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 1 }}>
          <Tooltip title={t('change_cover')}>
            <IconButton size="small" onClick={handleOpen} sx={{ bgcolor: 'rgba(0,0,0,0.5)', color: 'white', '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' } }}>
              <CameraIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={t('remove_cover')}>
            <IconButton size="small" onClick={handleDelete} disabled={isLoading} sx={{ bgcolor: 'rgba(0,0,0,0.5)', color: 'white', '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' } }}>
              <CameraIcon fontSize="small" style={{ transform: 'rotate(180deg)' }} />
            </IconButton>
          </Tooltip>
        </Box>
      )}

      <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
        <DialogTitle>
          {absoluteCoverUrl ? (t('change_cover_image') || 'Change Cover CloudUploadRounded') : (t('upload_cover_image') || 'Upload Cover CloudUploadRounded')}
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
          <Button onClick={handleUpload} variant="contained" disabled={!file || isLoading}>
            {isLoading ? <CircularProgress size={24} /> : (t('upload') || 'Upload')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CoverUpload;
