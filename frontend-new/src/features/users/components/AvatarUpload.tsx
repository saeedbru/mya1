import React, { useState } from 'react';
import {
  Box,
  Button,
  Avatar,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Alert,
  Divider,
} from '@mui/material';
import { CameraAlt as CameraIcon } from '@mui/icons-material';
import userService from '../services/user.service';
import { useUserStore } from '../store/user.store';
import { useTranslation } from 'react-i18next';
import { normalizeAvatarUrl } from '@/utils/api';

interface AvatarUploadProps {
  open: boolean;
  onClose: () => void;
}

const AvatarUpload: React.FC<AvatarUploadProps> = ({ open, onClose }) => {
  const { profile, setProfile } = useUserStore();
  const [preview, setPreview] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const { t } = useTranslation();

  const handleClose = () => {
    onClose();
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
      const updated = await userService.uploadAvatar(file, profile?.id);
      setProfile(updated);
      handleClose();
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message || err?.response?.data?.error;
      setError(backendMessage || err.message || 'Failed to upload avatar');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      await userService.deleteAvatar(profile?.id);
      setProfile({ ...profile!, avatar: undefined });
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message || err?.response?.data?.error;
      setError(backendMessage || err.message || 'Failed to delete avatar');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('avatar_upload_button') || 'Upload Avatar'}</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box sx={{ mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
          <Avatar
            src={normalizeAvatarUrl(profile?.avatar, profile?.id)}
            sx={{ width: 100, height: 100 }}
          >
            {profile?.firstName?.[0] || profile?.email?.[0]}
          </Avatar>
          {profile?.avatar && (
            <Button
              variant="text"
              color="error"
              onClick={handleDelete}
              size="small"
              disabled={isLoading}
            >
              {t('avatar_remove') || 'Remove Avatar'}
            </Button>
          )}
        </Box>
        <Divider sx={{ my: 2 }} />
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
          onClick={() => document.getElementById('avatar-input')?.click()}
        >
          <input
            id="avatar-input"
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          {preview ? (
            <Avatar
              src={preview}
              sx={{ width: 120, height: 120, margin: '0 auto' }}
            />
          ) : (
            <Box>
              <CameraIcon sx={{ fontSize: 48, color: 'grey.400' }} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {t('addImage') || 'Click to select image'}
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>{t('cancel') || 'Cancel'}</Button>
        <Button
          onClick={handleUpload}
          variant="contained"
          disabled={!file || isLoading}
        >
          {isLoading ? <CircularProgress size={24} /> : t('avatar_upload_button') || 'Upload Avatar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AvatarUpload;

