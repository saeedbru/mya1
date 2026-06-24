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
} from '@mui/material';
import {
  Delete,
  CloudUpload,
  ArrowUpward,
  ArrowDownward,
  Close,
} from '@mui/icons-material';
import { t } from '../../i18n';
import styles from './SlideshowManager.module.css';
import { getAPIBaseURL } from '../../utils/config';

const API_BASE = getAPIBaseURL();

function SlideshowManager({ open, onClose, onUpdate }) {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (open) {
      // Clear slides first
      setSlides([]);
      setError('');
      setSuccess('');
      // Then fetch fresh data
      fetchSlides();
    }
  }, [open]);

  useEffect(() => {
    // Cleanup preview URLs
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const fetchSlides = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/slideshow?t=${Date.now()}`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setSlides(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(t('slideshow_fetch_error'));
      console.error('Error fetching slides:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles(files);

    // Create preview URLs
    const urls = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      setError(t('slideshow_select_image'));
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    formData.append('type', 'slideshow');
    selectedFiles.forEach(file => formData.append('images', file));

    try {
      const response = await fetch(`${API_BASE}/upload-multiple`, {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(t('slideshow_upload_success'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchSlides();
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('slideshow_upload_error'));
      }
    } catch (err) {
      setError(t('server_error'));
      console.error('Upload error:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (filename) => {
    if (!window.confirm(t('slideshow_confirm_delete'))) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_BASE}/slideshow/${filename}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(t('slideshow_delete_success'));
        await fetchSlides();
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('slideshow_delete_error'));
      }
    } catch (err) {
      setError('خطا در ارتباط با سرور');
      console.error('Delete error:', err);
    }
  };

  const handleMoveUp = async (index) => {
    if (index === 0) return;

    const newSlides = [...slides];
    [newSlides[index], newSlides[index - 1]] = [newSlides[index - 1], newSlides[index]];

    await updateSlidesOrder(newSlides);
  };

  const handleMoveDown = async (index) => {
    if (index === slides.length - 1) return;

    const newSlides = [...slides];
    [newSlides[index], newSlides[index + 1]] = [newSlides[index + 1], newSlides[index]];

    await updateSlidesOrder(newSlides);
  };

  const updateSlidesOrder = async (newSlides) => {
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_BASE}/slideshow/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ slides: newSlides }),
      });

      const result = await response.json();

      if (result.success) {
        setSlides(newSlides);
        setSuccess(t('slideshow_reorder_success'));
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('slideshow_reorder_error'));
      }
    } catch (err) {
      setError('خطا در ارتباط با سرور');
      console.error('Reorder error:', err);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">{t('slideshow_management')}</Typography>
          <IconButton onClick={onClose} size="small">
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        {/* Upload Section */}
        <Box mb={3}>
          <Typography variant="subtitle1" gutterBottom fontWeight="bold">
            {t('slideshow_upload_new')}
          </Typography>
          <Box display="flex" gap={2} alignItems="center">
            <Button
              variant="outlined"
              component="label"
              startIcon={<CloudUpload />}
            >
              {t('slideshow_select_images')}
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
                startIcon={uploading ? <CircularProgress size={20} /> : <CloudUpload />}
              >
                {t('slideshow_upload')} {selectedFiles.length} {t('slideshow_image')}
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
                      height="120"
                      image={url}
                      alt={`Preview ${index + 1}`}
                      sx={{ objectFit: 'cover' }}
                    />
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </Box>

        {/* Existing Slides */}
        <Typography variant="subtitle1" gutterBottom fontWeight="bold">
          {t('slideshow_existing')} ({slides.length})
        </Typography>

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : slides.length === 0 ? (
          <Typography color="textSecondary" align="center" py={4}>
            {t('slideshow_empty')}
          </Typography>
        ) : (
          <Grid container spacing={2}>
            {slides.map((slide, index) => {
              const imagePath = `${API_BASE}/uploads/${slide.filename}`;

              return (
                <Grid item xs={12} sm={6} md={4} key={slide.filename || index}>
                  <Card className={styles.slideCard}>
                    <CardMedia
                      component="img"
                      height="160"
                      image={imagePath}
                      alt={`Slide ${index + 1}`}
                      sx={{ objectFit: 'cover' }}
                    />
                    <CardActions sx={{ justifyContent: 'space-between', p: 1 }}>
                      <Box>
                        <IconButton
                          size="small"
                          onClick={() => handleMoveUp(index)}
                          disabled={index === 0}
                          title="انتقال به بالا"
                        >
                          <ArrowUpward fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleMoveDown(index)}
                          disabled={index === slides.length - 1}
                          title="انتقال به پایین"
                        >
                          <ArrowDownward fontSize="small" />
                        </IconButton>
                      </Box>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(slide.filename)}
                        title="حذف"
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </CardActions>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>{t('close')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default SlideshowManager;
