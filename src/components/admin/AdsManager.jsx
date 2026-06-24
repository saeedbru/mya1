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
  CardContent,
  CardActions,
  CircularProgress,
  Typography,
  Alert,
  TextField,
  Chip,
} from '@mui/material';
import {
  Delete,
  CloudUpload,
  ArrowUpward,
  ArrowDownward,
  Close,
  Edit,
  Visibility,
  TouchApp,
  Link as LinkIcon,
} from '@mui/icons-material';
import { t, formatDate } from '../../i18n';
import styles from './AdsManager.module.css';
import { getAPIBaseURL } from '../../utils/config';

const API_BASE = getAPIBaseURL();

function AdsManager({ open, onClose, onUpdate }) {
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingAd, setEditingAd] = useState(null);

  useEffect(() => {
    if (open) {
      fetchAds();
    }
  }, [open]);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const fetchAds = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/admin/ads?t=${Date.now()}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      setAds(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(t('ads_fetch_error'));
      console.error('Error fetching ads:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles(files);

    const urls = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      setError(t('ads_select_image'));
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    selectedFiles.forEach(file => formData.append('images', file));

    try {
      const response = await fetch(`${API_BASE}/ads/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(t('ads_upload_success'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('ads_upload_error'));
      }
    } catch (err) {
      setError(t('server_error'));
      console.error('Upload error:', err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('ads_confirm_delete'))) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_BASE}/ads/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(t('ads_delete_success'));
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('ads_delete_error'));
      }
    } catch (err) {
      setError(t('server_error'));
      console.error('Delete error:', err);
    }
  };

  const handleMoveUp = async (index) => {
    if (index === 0) return;

    const newAds = [...ads];
    [newAds[index], newAds[index - 1]] = [newAds[index - 1], newAds[index]];

    await updateAdsOrder(newAds);
  };

  const handleMoveDown = async (index) => {
    if (index === ads.length - 1) return;

    const newAds = [...ads];
    [newAds[index], newAds[index + 1]] = [newAds[index + 1], newAds[index]];

    await updateAdsOrder(newAds);
  };

  const updateAdsOrder = async (newAds) => {
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_BASE}/ads/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ ads: newAds }),
      });

      const result = await response.json();

      if (result.success) {
        setAds(newAds);
        setSuccess(t('ads_reorder_success'));
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('ads_reorder_error'));
      }
    } catch (err) {
      setError(t('server_error'));
      console.error('Reorder error:', err);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingAd) return;

    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${API_BASE}/ads/${editingAd.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          link: editingAd.link,
          startDate: editingAd.startDate,
          endDate: editingAd.endDate,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(t('ads_update_success'));
        setEditingAd(null);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(result.message || t('ads_update_error'));
      }
    } catch (err) {
      setError(t('server_error'));
      console.error('Update error:', err);
    }
  };

  const isAdActive = (ad) => {
    const now = new Date();
    if (ad.startDate && new Date(ad.startDate) > now) return false;
    if (ad.endDate && new Date(ad.endDate) < now) return false;
    return true;
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">{t('ads_management')}</Typography>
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
            {t('ads_upload_new')}
          </Typography>
          <Box display="flex" gap={2} alignItems="center">
            <Button
              variant="outlined"
              component="label"
              startIcon={<CloudUpload />}
            >
              {t('ads_select_images')}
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
                {t('slideshow_upload')} {selectedFiles.length} {t('ads_ad')}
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

        {/* Existing Ads */}
        <Typography variant="subtitle1" gutterBottom fontWeight="bold">
          {t('ads_existing')} ({ads.length})
        </Typography>

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : ads.length === 0 ? (
          <Typography color="textSecondary" align="center" py={4}>
            {t('ads_empty')}
          </Typography>
        ) : (
          <Grid container spacing={2}>
            {ads.map((ad, index) => (
              <Grid item xs={12} sm={6} md={4} key={ad.id}>
                <Card className={styles.adCard}>
                  <CardMedia
                    component="img"
                    height="160"
                    image={`${API_BASE}/uploads/${ad.filename}`}
                    alt={`Ad ${index + 1}`}
                    sx={{ objectFit: 'cover' }}
                  />
                  <CardContent sx={{ pb: 1 }}>
                    <Box display="flex" gap={1} flexWrap="wrap" mb={1}>
                      {isAdActive(ad) ? (
                        <Chip label={t('ads_active')} size="small" color="success" />
                      ) : (
                        <Chip label={t('ads_inactive')} size="small" color="default" />
                      )}
                      <Chip
                        icon={<Visibility fontSize="small" />}
                        label={ad.views || 0}
                        size="small"
                      />
                      <Chip
                        icon={<TouchApp fontSize="small" />}
                        label={ad.clicks || 0}
                        size="small"
                      />
                    </Box>
                    {ad.link && (
                      <Typography variant="caption" display="block" noWrap>
                        <LinkIcon fontSize="inherit" /> {ad.link}
                      </Typography>
                    )}
                    {(ad.startDate || ad.endDate) && (
                      <Typography variant="caption" color="textSecondary" display="block">
                        {ad.startDate && `${t("from")}: ${formatDate(ad.startDate)}`}
                        {ad.endDate && ` ${t("to")}: ${formatDate(ad.endDate)}`}
                      </Typography>
                    )}
                  </CardContent>
                  <CardActions sx={{ justifyContent: 'space-between', p: 1, pt: 0 }}>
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
                        disabled={index === ads.length - 1}
                        title="انتقال به پایین"
                      >
                        <ArrowDownward fontSize="small" />
                      </IconButton>
                    </Box>
                    <Box>
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => setEditingAd(ad)}
                        title="ویرایش"
                      >
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(ad.id)}
                        title="حذف"
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Box>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>{t('close')}</Button>
      </DialogActions>

      {/* Edit Dialog */}
      <Dialog open={!!editingAd} onClose={() => setEditingAd(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('ads_edit')}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label={t('ads_link')}
            value={editingAd?.link || ''}
            onChange={(e) => setEditingAd({ ...editingAd, link: e.target.value })}
            margin="normal"
            placeholder="https://example.com"
          />
          <TextField
            fullWidth
            label={t('ads_start_date')}
            type="datetime-local"
            value={editingAd?.startDate ? new Date(editingAd.startDate).toISOString().slice(0, 16) : ''}
            onChange={(e) => setEditingAd({ ...editingAd, startDate: e.target.value || null })}
            margin="normal"
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            fullWidth
            label={t('ads_end_date')}
            type="datetime-local"
            value={editingAd?.endDate ? new Date(editingAd.endDate).toISOString().slice(0, 16) : ''}
            onChange={(e) => setEditingAd({ ...editingAd, endDate: e.target.value || null })}
            margin="normal"
            InputLabelProps={{ shrink: true }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingAd(null)}>{t('cancel')}</Button>
          <Button onClick={handleSaveEdit} variant="contained">{t('save')}</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}

export default AdsManager;
