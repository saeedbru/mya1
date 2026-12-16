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
import { DeleteRounded, Inventory2Rounded, ArrowUpward, ArrowDownward, CloseRounded, EditRounded, TouchApp, Link as LinkIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/utils/api';
import ConfirmDeleteDialog from '../../../components/common/ConfirmDeleteDialog';
import { toDisplayDate, toYmd } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import DateInputL10n from '../../../components/common/DateInputL10n';
import { useUserStore } from '@/features/users/store/user.store';
import ViewCount from '../../../components/common/ViewCount';

interface Ad {
  id: string;
  title?: string;
  description?: string;
  imageUrl: string;
  linkUrl?: string;
  startDate?: string;
  endDate?: string;
  views: number;
  clicks: number;
  position: number;
  isActive: boolean;
}

function normalizeAd(row: any): Ad {
  if (!row || typeof row !== 'object') return row as Ad;
  return {
    id: row.id || '',
    title: row.title || '',
    description: row.description || '',
    imageUrl: (row.image_url || row.imageUrl || '').replace(/^\/media\/ads\//, '/uploads/ads/'),
    linkUrl: row.link_url || row.linkUrl || '',
    startDate: row.start_date || row.startDate || '',
    endDate: row.end_date || row.endDate || '',
    views: typeof row.views === 'number' ? row.views : 0,
    clicks: typeof row.clicks === 'number' ? row.clicks : 0,
    position: typeof row.position === 'number' ? row.position : 0,
    isActive: typeof row.is_active === 'boolean' ? row.is_active : (typeof row.isActive === 'boolean' ? row.isActive : true),
  };
}

function normalizeAds(data: any): Ad[] {
  if (Array.isArray(data)) return data.map(normalizeAd);
  if (data && Array.isArray(data.data)) return data.data.map(normalizeAd);
  if (data && Array.isArray(data.ads)) return data.ads.map(normalizeAd);
  return [];
}

interface AdsManagerProps {
  open: boolean;
  onClose: () => void;
  onUpdate?: () => void;
}

const AdsManager: React.FC<AdsManagerProps> = ({ open, onClose, onUpdate }) => {
  const { t } = useTranslation();
  const { settings } = useUserStore();
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [adToDelete, setAdToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      fetchAds();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchAds defined below, mount-only effect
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
      const response = await apiClient.get('/api/v1/admin/ads');
      setAds(normalizeAds(response.data));
    } catch (err: any) {
      setError(t('ads_fetch_error', 'Failed to fetch ads'));
      console.error('Error fetching ads:', err);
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
      setError(t('ads_select_image', 'Please select an image'));
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    selectedFiles.forEach(file => formData.append('images', file));

    try {
      const response = await apiClient.post('/api/v1/ads/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        setSuccess(t('ads_upload_success', 'Ads uploaded successfully'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else if (response.data?.success) {
        setSuccess(t('ads_upload_success', 'Ads uploaded successfully'));
        setSelectedFiles([]);
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('ads_upload_error', 'Failed to upload ads'));
      }
    } catch (err: any) {
      const message = err?.response?.data?.message || err?.message || t('server_error', 'Server error');
      setError(message);
      console.error('Upload error:', err?.response?.data || err);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    setAdToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!adToDelete) return;
    setDeleteLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.delete(`/api/v1/admin/ads/${adToDelete}`);

      if (response.data?.success) {
        setSuccess(t('ads_delete_success', 'Ad deleted successfully'));
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('ads_delete_error', 'Failed to delete ad'));
      }
    } catch (err: any) {
      setError(t('server_error', 'Server error'));
      console.error('DeleteRounded error:', err);
    } finally {
      setDeleteLoading(false);
      setDeleteConfirmOpen(false);
      setAdToDelete(null);
    }
  };

  const handleMoveUp = async (index: number) => {
    if (index === 0) return;

    const newAds = [...ads];
    [newAds[index], newAds[index - 1]] = [newAds[index - 1], newAds[index]];

    await updateAdsOrder(newAds);
  };

  const handleMoveDown = async (index: number) => {
    if (index === ads.length - 1) return;

    const newAds = [...ads];
    [newAds[index], newAds[index + 1]] = [newAds[index + 1], newAds[index]];

    await updateAdsOrder(newAds);
  };

  const updateAdsOrder = async (newAds: Ad[]) => {
    setError('');
    setSuccess('');

    try {
      const response = await apiClient.post('/api/v1/admin/ads/reorder', {
        ads: newAds.map((ad, idx) => ({ id: ad.id, position: idx })),
      });

      if (response.data?.success) {
        setAds(newAds);
        setSuccess(t('ads_reorder_success', 'Ads reordered successfully'));
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('ads_reorder_error', 'Failed to reorder ads'));
      }
    } catch (err: any) {
      setError(t('server_error', 'Server error'));
      console.error('Reorder error:', err);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingAd) return;

    setError('');
    setSuccess('');

    try {
      const response = await apiClient.put(`/api/v1/admin/ads/${editingAd.id}`, {
        linkUrl: editingAd.linkUrl,
        startDate: editingAd.startDate,
        endDate: editingAd.endDate,
      });

      if (response.data) {
        setSuccess(t('ads_update_success', 'Ad updated successfully'));
        setEditingAd(null);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(t('ads_update_error', 'Failed to update ad'));
      }
    } catch (err: any) {
      setError(t('server_error', 'Server error'));
      console.error('Update error:', err);
    }
  };

  const handleSaveAndClose = async () => {
    await fetchAds();
    onClose();
  };

  const isAdActive = (ad: Ad) => {
    const now = new Date();
    if (ad.startDate && new Date(ad.startDate) > now) return false;
    if (ad.endDate && new Date(ad.endDate) < now) return false;
    return true;
  };

  const formatDate = (dateString: string) => {
    return toDisplayDate(dateString, settings?.dateFormat);
  };

  const getTimePart = (value?: string) => {
    if (!value) return '00:00';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '00:00';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const combineDateTime = (datePart: string | null, current?: string) =>
    datePart ? `${datePart}T${getTimePart(current)}` : undefined;

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">{t('ads_management', 'Ads Management')}</Typography>
          <IconButton onClick={onClose} size="small">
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
            {t('ads_upload_new', 'Upload New Ad')}
          </Typography>
          <Box display="flex" gap={2} alignItems="center">
            <Button
              variant="outlined"
              component="label"
              startIcon={<Inventory2Rounded />}
            >
              {t('ads_select_images', 'Select Images')}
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
                {t('slideshow_upload', 'Upload')} {formatNumber(selectedFiles.length)} {t('ads_ad', 'Ad')}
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
          {t('ads_existing', 'Existing Ads')} ({formatNumber(ads.length)})
        </Typography>

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : ads.length === 0 ? (
          <Typography color="textSecondary" align="center" py={4}>
            {t('ads_empty', 'No ads yet')}
          </Typography>
        ) : (
          <Grid container spacing={2}>
            {ads.map((ad, index) => (
              <Grid item xs={12} sm={6} md={4} key={ad.id}>
                <Card>
                  <CardMedia
                    component="img"
                    height="160"
                    image={ad.imageUrl || ''}
                    alt={`Ad ${index + 1}`}
                    sx={{ objectFit: 'cover' }}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <CardContent sx={{ pb: 1 }}>
                    <Box display="flex" gap={1} flexWrap="wrap" mb={1}>
                      {isAdActive(ad) ? (
                        <Chip label={t('ads_active', 'Active')} size="small" color="success" />
                      ) : (
                        <Chip label={t('ads_inactive', 'Inactive')} size="small" color="default" />
                      )}
                      <ViewCount count={ad.views || 0} />
                      <Chip
                        icon={<TouchApp fontSize="small" />}
                        label={ad.clicks || 0}
                        size="small"
                      />
                    </Box>
                    {ad.linkUrl && (
                      <Typography variant="caption" display="block" noWrap>
                        <LinkIcon fontSize="inherit" /> {ad.linkUrl}
                      </Typography>
                    )}
                    {(ad.startDate || ad.endDate) && (
                      <Typography variant="caption" color="textSecondary" display="block">
                        {ad.startDate && `${t("from", "From")}: ${formatDate(ad.startDate)}`}
                        {ad.endDate && ` ${t("to", "To")}: ${formatDate(ad.endDate)}`}
                      </Typography>
                    )}
                  </CardContent>
                  <CardActions sx={{ justifyContent: 'space-between', p: 1, pt: 0 }}>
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
                        disabled={index === ads.length - 1}
                        title={t('move_down', 'Move down')}
                      >
                        <ArrowDownward fontSize="small" />
                      </IconButton>
                    </Box>
                    <Box>
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => setEditingAd(ad)}
                        title={t('edit', 'EditRounded')}
                      >
                        <EditRounded fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(ad.id)}
                        title={t('delete', 'DeleteRounded')}
                      >
                        <DeleteRounded fontSize="small" />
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
        <Button onClick={onClose}>{t('close', 'CloseRounded')}</Button>
        <Button onClick={handleSaveAndClose} variant="contained">{t('save', 'Save')}</Button>
      </DialogActions>

      {/* EditRounded Dialog */}
      <Dialog open={!!editingAd} onClose={() => setEditingAd(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('ads_edit', 'EditRounded Ad')}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label={t('ads_link', 'Link URL')}
            value={editingAd?.linkUrl || ''}
            onChange={(e) => setEditingAd({ ...editingAd!, linkUrl: e.target.value })}
            margin="normal"
            placeholder={t('example_url', 'Example URL')}
          />
          <DateInputL10n
            label={t('ads_start_date', 'Start Date')}
            value={editingAd?.startDate ? toYmd(editingAd.startDate) : ''}
            onChange={(val) => setEditingAd({ ...editingAd!, startDate: combineDateTime(val, editingAd?.startDate) })}
          />
          <TextField
            fullWidth
            label={t('ads_start_time', 'Start Time')}
            type="time"
            value={getTimePart(editingAd?.startDate)}
            onChange={(e) => {
              const datePart = editingAd?.startDate ? toYmd(editingAd.startDate) : '';
              setEditingAd({ ...editingAd!, startDate: datePart ? `${datePart}T${e.target.value || '00:00'}` : undefined });
            }}
            margin="normal"
            InputLabelProps={{ shrink: true }}
            disabled={!editingAd?.startDate}
          />
          <DateInputL10n
            label={t('ads_end_date', 'End Date')}
            value={editingAd?.endDate ? toYmd(editingAd.endDate) : ''}
            onChange={(val) => setEditingAd({ ...editingAd!, endDate: combineDateTime(val, editingAd?.endDate) })}
          />
          <TextField
            fullWidth
            label={t('ads_end_time', 'End Time')}
            type="time"
            value={getTimePart(editingAd?.endDate)}
            onChange={(e) => {
              const datePart = editingAd?.endDate ? toYmd(editingAd.endDate) : '';
              setEditingAd({ ...editingAd!, endDate: datePart ? `${datePart}T${e.target.value || '00:00'}` : undefined });
            }}
            margin="normal"
            InputLabelProps={{ shrink: true }}
            disabled={!editingAd?.endDate}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingAd(null)}>{t('cancel', 'Cancel')}</Button>
          <Button onClick={handleSaveEdit} variant="contained">{t('save', 'Save')}</Button>
        </DialogActions>
      </Dialog>
    </Dialog>

    <ConfirmDeleteDialog
      open={deleteConfirmOpen}
      onClose={() => {
        setDeleteConfirmOpen(false);
        setAdToDelete(null);
      }}
      onConfirm={handleDeleteConfirm}
      title={t('confirmDeleteTitle') || 'Confirm DeleteRounded'}
      message={t('ads_confirm_delete', 'Are you sure you want to delete this ad?')}
      loading={deleteLoading}
    />
    </>
  );
};

export default AdsManager;
