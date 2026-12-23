import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Box,
  Grid,
  Card,
  CardMedia,
  CardActions,
  CircularProgress,
  Typography,
  Alert,
  TextField,
  Switch,
  FormControlLabel,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  DeleteRounded,
  Inventory2Rounded,
  ArrowUpward,
  ArrowDownward,
  CloseRounded,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/utils/api';
import { formatNumber } from '@/utils/number';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';

interface Slide {
  id: string;
  filename: string;
  url: string;
  title?: string;
  description?: string;
  position: number;
  isActive: boolean;
}

function normalizeSlide(row: any): Slide {
  if (!row || typeof row !== 'object') return row as Slide;
  return {
    id: row.id || '',
    filename: row.filename || '',
    url: row.url || '',
    title: row.title || '',
    description: row.description || '',
    position: typeof row.position === 'number' ? row.position : 0,
    isActive: typeof row.is_active === 'boolean' ? row.is_active : (typeof row.isActive === 'boolean' ? row.isActive : true),
  };
}

function normalizeSlides(data: any): Slide[] {
  if (Array.isArray(data)) return data.map(normalizeSlide);
  if (data && Array.isArray(data.data)) return data.data.map(normalizeSlide);
  return [];
}

interface SlideshowManagerProps {
  open: boolean;
  onClose: () => void;
  onUpdate?: () => void;
}

const SlideshowManager: React.FC<SlideshowManagerProps> = ({ open, onClose, onUpdate }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [dirtySlides, setDirtySlides] = useState<Record<string, { title: string; description: string; isActive: boolean }>>({});
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [slideToDelete, setSlideToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSlides([]);
      setError('');
      setSuccess('');
      setDirtySlides({});
      fetchSlides();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchSlides defined below, mount-only effect
  }, [open]);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const fetchSlides = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/api/v1/admin/slideshow');
      setSlides(normalizeSlides(response.data));
    } catch (err: any) {
      setError(t('slideshow_fetch_error', 'Failed to fetch slides'));
      console.error('Error fetching slides:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setSelectedFiles(files);

    const urls = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      setError(t('slideshow_select_image', 'Please select an image'));
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    selectedFiles.forEach(file => formData.append('images', file));

    try {
      const response = await apiClient.post('/api/v1/slideshow/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const normalizedUpload = Array.isArray(response.data) ? response.data : (response.data?.data || []);
      if (normalizedUpload.length > 0) {
        setSuccess(t('slideshow_upload_success', 'Slideshow uploaded successfully'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchSlides();
        if (onUpdate) onUpdate();
      } else if (response.data?.success) {
        setSuccess(t('slideshow_upload_success', 'Slideshow uploaded successfully'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchSlides();
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('slideshow_upload_error', 'Failed to upload slideshow'));
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || t('server_error', 'Server error'));
      console.error('Upload error:', err?.response?.data || err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setSlideToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!slideToDelete) return;
    setDeleteLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.delete(`/api/v1/admin/slideshow/${slideToDelete}`);

      if (response.data?.success) {
        setSuccess(t('slideshow_delete_success', 'Slide deleted successfully'));
        await fetchSlides();
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('slideshow_delete_error', 'Failed to delete slide'));
      }
    } catch (err: any) {
      setError(t('server_error', 'Server error'));
      console.error('DeleteRounded error:', err);
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setSlideToDelete(null);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;

    const newSlides = [...slides];
    [newSlides[index], newSlides[index - 1]] = [newSlides[index - 1], newSlides[index]];

    await updateSlidesOrder(newSlides);
  };

  const handleMoveDown = async (index: number) => {
    if (index === slides.length - 1) return;

    const newSlides = [...slides];
    [newSlides[index], newSlides[index + 1]] = [newSlides[index + 1], newSlides[index]];

    await updateSlidesOrder(newSlides);
  };

  const updateSlidesOrder = async (newSlides: Slide[]) => {
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.post('/api/v1/admin/slideshow/reorder', {
        slides: newSlides.map((slide, idx) => ({ id: slide.id, position: idx })),
      });

      if (response.data?.success) {
        setSlides(newSlides);
        setSuccess(t('slideshow_reorder_success', 'Slideshow reordered successfully'));
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('slideshow_reorder_error', 'Failed to reorder slideshow'));
      }
    } catch (err: any) {
      setError(t('server_error', 'Server error'));
      console.error('Reorder error:', err);
    }
  };

  const handleFieldChange = (id: string, field: 'title' | 'description' | 'isActive', value: any) => {
    setDirtySlides(prev => {
      const current = prev[id] || {
        title: slides.find(s => s.id === id)?.title || '',
        description: slides.find(s => s.id === id)?.description || '',
        isActive: slides.find(s => s.id === id)?.isActive ?? true,
      };
      return {
        ...prev,
        [id]: {
          ...current,
          [field]: value,
        }
      };
    });
  };

  const handleSave = async () => {
    const dirtyIds = Object.keys(dirtySlides);
    if (dirtyIds.length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const updatePromises = dirtyIds.map(id => {
        const edits = dirtySlides[id];
        return apiClient.put(`/api/v1/admin/slideshow/${id}`, {
          title: edits.title,
          description: edits.description,
          isActive: edits.isActive,
        });
      });

      await Promise.all(updatePromises);
      setSuccess(t('slideshow_save_success', 'Slideshow saved successfully'));
      setDirtySlides({});
      if (onUpdate) onUpdate();
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || t('server_error', 'Server error'));
      console.error('Save error:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth fullScreen={fullScreen}>
      <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">{t('slideshow_management', 'Slideshow Management')}</Typography>
            <IconButton onClick={onClose} size="small" aria-label={t('close', 'CloseRounded')}>
              <CloseRounded />
            </IconButton>
          </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        {/* Upload Section */}
        <Box mb={3}>
          <Typography variant="subtitle1" gutterBottom fontWeight="bold">
            {t('slideshow_upload_new', 'Upload New Slide')}
          </Typography>
          <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
            <Button
              variant="outlined"
              component="label"
              startIcon={<Inventory2Rounded />}
            >
              {t('slideshow_select_images', 'Select Images')}
              <input
                type="file"
                hidden
                multiple
                accept="image/*"
                onChange={handleFileSelect}
              />
            </Button>
            {selectedFiles.length > 0 && (
              <Button
                variant="contained"
                onClick={handleUpload}
                disabled={uploading}
                startIcon={uploading ? <CircularProgress size={20} /> : <Inventory2Rounded />}
              >
                {t('slideshow_upload', 'Upload')} {formatNumber(selectedFiles.length)} {t('slideshow_image', 'CloudUploadRounded')}
              </Button>
            )}
          </Box>

          {/* Preview Selected Files */}
          {previewUrls.length > 0 && (
            <Grid container spacing={2} mt={1}>
              {previewUrls.map((url, index) => (
                <Grid item xs={6} sm={4} md={3} key={index}>
                  <Card>
                    <CardMedia
                      component="img"
                      sx={{ height: { xs: 100, sm: 120 }, objectFit: 'cover' }}
                      image={url}
                      alt={`Preview ${index + 1}`}
                    />
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </Box>

        {/* Existing Slides */}
        <Typography variant="subtitle1" gutterBottom fontWeight="bold">
          {t('slideshow_existing', 'Existing Slides')} ({formatNumber(slides.length)})
        </Typography>

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : slides.length === 0 ? (
          <Typography color="textSecondary" align="center" py={4}>
            {t('slideshow_empty', 'No slides yet')}
          </Typography>
        ) : (
          <Grid container spacing={2}>
            {slides.map((slide, index) => (
              <Grid item xs={12} sm={6} md={4} key={slide.id || index}>
                <Card>
                  <CardMedia
                    component="img"
                    sx={{ height: { xs: 140, sm: 160 }, objectFit: 'cover' }}
                    image={slide.url}
                    alt={`Slide ${index + 1}`}
                  />
                  <CardActions sx={{ justifyContent: 'space-between', p: 1 }}>
                    <Box>
                      <IconButton
                        size="small"
                        onClick={() => handleMoveUp(index)}
                        disabled={index === 0}
                        title={t('move_up', 'Move up')}
                      >
                        <ArrowUpward fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={() => handleMoveDown(index)}
                        disabled={index === slides.length - 1}
                        title={t('move_down', 'Move down')}
                      >
                        <ArrowDownward fontSize="small" />
                      </IconButton>
                    </Box>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(slide.id)}
                        title={t('delete', 'DeleteRounded')}
                      >
                        <DeleteRounded fontSize="small" />
                      </IconButton>
                  </CardActions>
                  <Box sx={{ p: 1, pt: 0 }}>
                    <TextField
                      size="small"
                      label={t('slideshow_title', 'Title')}
                      value={dirtySlides[slide.id]?.title ?? slide.title ?? ''}
                      onChange={(e) => handleFieldChange(slide.id, 'title', e.target.value)}
                      fullWidth
                      sx={{ mb: 1 }}
                    />
                    <TextField
                      size="small"
                      label={t('slideshow_description', 'DescriptionRounded')}
                      value={dirtySlides[slide.id]?.description ?? slide.description ?? ''}
                      onChange={(e) => handleFieldChange(slide.id, 'description', e.target.value)}
                      fullWidth
                      multiline
                      rows={2}
                      sx={{ mb: 1 }}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={dirtySlides[slide.id]?.isActive ?? slide.isActive}
                          onChange={(e) => handleFieldChange(slide.id, 'isActive', e.target.checked)}
                        />
                      }
                      label={t('slideshow_active', 'Active')}
                    />
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={saving}>{t('close', 'CloseRounded')}</Button>
        <Button onClick={handleSave} variant="contained" disabled={saving}>
          {saving ? t('savingEllipsis', 'Saving...') : t('save', 'Save')}
        </Button>
      </DialogActions>
    </Dialog>

    <ConfirmDeleteDialog
      open={deleteConfirmOpen}
      onClose={() => {
        setDeleteConfirmOpen(false);
        setSlideToDelete(null);
      }}
      onConfirm={handleDeleteConfirm}
      title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
      message={t('slideshow_confirm_delete', 'Are you sure you want to delete this slide?')}
      loading={deleteLoading}
    />
    </>
  );
};

export default SlideshowManager;
