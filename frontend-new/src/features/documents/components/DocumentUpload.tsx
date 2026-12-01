import React, { useState, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Box,
} from '@mui/material';
import { useTranslation } from 'react-i18next';

interface DocumentUploadProps {
  open: boolean;
  onClose: () => void;
  onUpload: (file: File, title: string, visibility: string, description?: string) => Promise<void>;
  uploading?: boolean;
}

const DocumentUpload: React.FC<DocumentUploadProps> = ({
  open,
  onClose,
  onUpload,
  uploading = false,
}) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('private');

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0] || null;
    setFile(selectedFile);
    if (selectedFile && !title) {
      setTitle(selectedFile.name);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (!file || !title) return;
    await onUpload(file, title, visibility, description);
    setFile(null);
    setTitle('');
    setDescription('');
    setVisibility('private');
    onClose();
  }, [file, title, description, visibility, onUpload, onClose]);

  const handleClose = useCallback(() => {
    setFile(null);
    setTitle('');
    setDescription('');
    setVisibility('private');
    onClose();
  }, [onClose]);

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('uploadDocuments') || 'Upload Document'}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          {t('select_files') || 'Select file(s)'}
        </DialogContentText>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label={t('title') || 'Title'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label={t('document_description') || 'DescriptionRounded'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            multiline
            rows={2}
          />
          <Button variant="outlined" component="label">
            {file ? file.name : (t('select_files') || 'Select file(s)')}
            <input type="file" hidden onChange={handleFileChange} />
          </Button>
          <FormControl fullWidth>
            <InputLabel>{t('visibility') || 'VisibilityRounded'}</InputLabel>
            <Select
              value={visibility}
              label={t('visibility') || 'VisibilityRounded'}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <MenuItem value="private">{t('private') || 'Private'}</MenuItem>
              <MenuItem value="public">{t('public') || 'Public'}</MenuItem>
              <MenuItem value="restricted">{t('restricted') || 'Restricted'}</MenuItem>
              <MenuItem value="hidden">{t('hidden') || 'Hidden'}</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={uploading}>
          {t('cancel') || 'Cancel'}
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!file || !title || uploading}
        >
          {uploading ? (t('uploading') || 'Uploading...') : (t('upload') || 'Upload')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DocumentUpload;
