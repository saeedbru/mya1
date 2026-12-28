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
  useMediaQuery,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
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
  placement?: string;
  targetPlans?: string[];
  targetLocale?: string;
  targetDomains?: string[];
  targetRoles?: string[];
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
    placement: row.placement || 'global',
    targetPlans: Array.isArray(row.target_plans) ? row.target_plans : (Array.isArray(row.targetPlans) ? row.targetPlans : []),
    targetLocale: row.target_locale || row.targetLocale || '',
    targetDomains: Array.isArray(row.target_domains) ? row.target_domains : (Array.isArray(row.targetDomains) ? row.targetDomains : []),
    targetRoles: Array.isArray(row.target_roles) ? row.target_roles : (Array.isArray(row.targetRoles) ? row.targetRoles : []),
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
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploadLinkUrl, setUploadLinkUrl] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  const [dateError, setDateError] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [adToDelete, setAdToDelete] = useState<string | null>(null);
  const [report, setReport] = useState<{ items: any[]; byPlacement: any[]; daily?: any[] } | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [reportPlacement, setReportPlacement] = useState('all');

  useEffect(() => {
    if (open) {
      fetchAds();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/open only
  }, [open]);

  useEffect(() => {
    if (open) {
      fetchReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reportPlacement]);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const fetchReport = async () => {
    setReportLoading(true);
    try {
      const params: any = {};
      if (reportFrom) params.from = new Date(reportFrom).toISOString();
      if (reportTo) {
        const to = new Date(reportTo);
        to.setHours(23,59,59,999);
        params.to = to.toISOString();
      }
      if (reportPlacement && reportPlacement !== 'all') params.placement = reportPlacement;
      const res = await apiClient.get('/api/v1/admin/ads/report', { params });
      setReport(res.data || null);
    } catch {
      // ignore
    } finally {
      setReportLoading(false);
    }
  };

  const exportReportCsv = () => {
    const rows = (report?.byPlacement || []).filter((r: any) => reportPlacement === 'all' || String(r.placement || 'global') === reportPlacement).map((r: any) => {
      const views = Number(r.views || 0);
      const clicks = Number(r.clicks || 0);
      const ctr = views > 0 ? ((clicks / views) * 100).toFixed(2) : '0.00';
      return { section: 'by_placement', id: '', title: '', placement: String(r.placement || 'global'), views, clicks, ctr_percent: ctr, dismisses: Number(r.dismisses || 0), hides: Number(r.hides || 0) };
    });
    const itemRows = (report?.items || []).filter((r: any) => reportPlacement === 'all' || String(r.placement || 'global') === reportPlacement).map((r: any) => {
      const views = Number(r.views || 0);
      const clicks = Number(r.clicks || 0);
      const ctr = views > 0 ? ((clicks / views) * 100).toFixed(2) : '0.00';
      return { section: 'by_ad', id: String(r.id || ''), title: String(r.title || ''), placement: String(r.placement || 'global'), views, clicks, ctr_percent: ctr, dismisses: Number(r.dismisses || 0), hides: Number(r.hides || 0) };
    });
    const dailyRows = ((report as any)?.daily || []).map((r: any) => {
      const views = Number(r.views || 0);
      const clicks = Number(r.clicks || 0);
      const ctr = views > 0 ? ((clicks / views) * 100).toFixed(2) : '0.00';
      return { section: 'daily', id: String(r.day || ''), title: '', placement: '', views, clicks, ctr_percent: ctr, dismisses: Number(r.dismisses || 0), hides: Number(r.hides || 0) };
    });
    const all = [...rows, ...itemRows, ...dailyRows];
    const header = ['section','id','title','placement','views','clicks','ctr_percent','dismisses','hides'];
    const escape = (v: any) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = [header.join(','), ...all.map((r: any) => header.map((h) => escape(r[h])).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ads-report-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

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

    const trimmedUploadLink = uploadLinkUrl.trim();
    if (trimmedUploadLink) {
      try {
        const parsed = new URL(trimmedUploadLink);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setError(t('ads_link_invalid', 'Link URL must start with http:// or https://'));
          return;
        }
      } catch {
        setError(t('ads_link_invalid', 'Link URL must start with http:// or https://'));
        return;
      }
    }

    setUploading(true);
    setError('');
    setSuccess('');

    const formData = new FormData();
    selectedFiles.forEach(file => formData.append('images', file));
    if (trimmedUploadLink) formData.append('linkUrl', trimmedUploadLink);

    try {
      const response = await apiClient.post('/api/v1/ads/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (Array.isArray(response.data) && response.data.length > 0) {
        setSuccess(t('ads_upload_success', 'Ads uploaded successfully'));
        setSelectedFiles([]);
        setUploadLinkUrl('');
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setPreviewUrls([]);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else if (response.data?.success) {
        setSuccess(t('ads_upload_success', 'Ads uploaded successfully'));
        setSelectedFiles([]);
        setUploadLinkUrl('');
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

    if (!editingAd.startDate || !editingAd.endDate) {
      setDateError(true);
      setError(t('fillRequiredFields', 'Please fill required fields'));
      return;
    }
    setDateError(false);

    const trimmedLink = (editingAd.linkUrl || '').trim();
    if (trimmedLink) {
      try {
        const parsed = new URL(trimmedLink);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setError(t('ads_link_invalid', 'Link URL must start with http:// or https://'));
          return;
        }
      } catch {
        setError(t('ads_link_invalid', 'Link URL must start with http:// or https://'));
        return;
      }
    }

    setError('');
    setSuccess('');

    try {
      const response = await apiClient.put(`/api/v1/admin/ads/${editingAd.id}`, {
        linkUrl: trimmedLink,
        startDate: editingAd.startDate,
        endDate: editingAd.endDate,
        placement: editingAd.placement || 'global',
        targetPlans: editingAd.targetPlans || [],
        targetLocale: editingAd.targetLocale || '',
        targetDomains: editingAd.targetDomains || [],
        targetRoles: editingAd.targetRoles || [],
      });

      if (response.data) {
        setSuccess(t('ads_update_success', 'Ad updated successfully'));
        setEditingAd(null);
        await fetchAds();
        if (onUpdate) onUpdate();
      } else {
        setError(response.data?.message || t('ads_update_error', 'Failed to update ad'));
      }
    } catch (err: any) {
      const message = err?.response?.data?.message || t('server_error', 'Server error');
      setError(message);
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
      <Dialog open={open} onClose={onClose} maxWidth="lg" fullWidth fullScreen={fullScreen}>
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

        <Box mb={3} p={2} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={1} gap={1} flexWrap="wrap">
            <Typography variant="subtitle1" fontWeight="bold">{t('ads_report_title', 'Ad performance report')}</Typography>
            <Box display="flex" gap={1} alignItems="center" flexWrap="wrap">
              <TextField
                size="small"
                type="date"
                label={t('from', 'From')}
                value={reportFrom}
                onChange={(e) => setReportFrom(e.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={{ width: 160 }}
              />
              <TextField
                size="small"
                type="date"
                label={t('to', 'To')}
                value={reportTo}
                onChange={(e) => setReportTo(e.target.value)}
                InputLabelProps={{ shrink: true }}
                sx={{ width: 160 }}
              />
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel id="report-placement-label">{t('ad_placement', 'Placement')}</InputLabel>
                <Select
                  labelId="report-placement-label"
                  label={t('ad_placement', 'Placement')}
                  value={reportPlacement}
                  onChange={(e) => setReportPlacement(String(e.target.value))}
                >
                  <MenuItem value="all">{t('all', 'All')}</MenuItem>
                  <MenuItem value="global">global</MenuItem>
                  <MenuItem value="marketplace">marketplace</MenuItem>
                  <MenuItem value="corner">corner</MenuItem>
                  <MenuItem value="popup">popup</MenuItem>
                </Select>
              </FormControl>
              <Button size="small" variant="outlined" onClick={fetchReport} disabled={reportLoading}>{reportLoading ? t('loading') : t('refresh', 'Refresh')}</Button>
              <Button size="small" variant="outlined" onClick={exportReportCsv} disabled={!report?.byPlacement?.length}>{t('export_csv', 'Export CSV')}</Button>
            </Box>
          </Box>
          {report?.byPlacement?.length ? (
            <Box sx={{ overflowX: 'auto' }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('ads_report_by_placement', 'By placement')}</Typography>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <Box component="thead">
                  <Box component="tr">
                    {['Placement','Views','Clicks','CTR','Dismiss','Hide'].map((h) => (
                      <Box component="th" key={h} sx={{ textAlign: 'left', borderBottom: '1px solid', borderColor: 'divider', py: 0.5, pr: 1 }}>{h}</Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {report.byPlacement.filter((r: any) => reportPlacement === 'all' || String(r.placement || 'global') === reportPlacement).map((r: any, i: number) => {
                    const views = Number(r.views || 0);
                    const clicks = Number(r.clicks || 0);
                    const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) + '%' : '0%';
                    return (
                      <Box component="tr" key={String(r.placement || i)}>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{String(r.placement || 'global')}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{views}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{clicks}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{ctr}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{Number(r.dismisses || 0)}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{Number(r.hides || 0)}</Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">{reportLoading ? t('loading') : t('ads_report_empty', 'No event data yet. Views/clicks will appear after ads are shown.')}</Typography>
          )}

          {report?.items?.length ? (
            <Box sx={{ overflowX: 'auto', mt: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('ads_report_by_ad', 'By ad / campaign')}</Typography>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <Box component="thead">
                  <Box component="tr">
                    {['Ad', 'Placement', 'Views', 'Clicks', 'CTR', 'Dismiss', 'Hide', 'Active'].map((h) => (
                      <Box component="th" key={h} sx={{ textAlign: 'left', borderBottom: '1px solid', borderColor: 'divider', py: 0.5, pr: 1 }}>{h}</Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {report.items.filter((r: any) => reportPlacement === 'all' || String(r.placement || 'global') === reportPlacement).map((r: any) => {
                    const views = Number(r.views || 0);
                    const clicks = Number(r.clicks || 0);
                    const ctr = views > 0 ? ((clicks / views) * 100).toFixed(1) + '%' : '0%';
                    return (
                      <Box component="tr" key={String(r.id)}>
                        <Box component="td" sx={{ py: 0.5, pr: 1, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{String(r.title || r.id || '')}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{String(r.placement || 'global')}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{views}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{clicks}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{ctr}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{Number(r.dismisses || 0)}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{Number(r.hides || 0)}</Box>
                        <Box component="td" sx={{ py: 0.5, pr: 1 }}>{r.is_active ? 'yes' : 'no'}</Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Box>
          ) : null}

          {report?.daily && report.daily.length > 0 && (() => {
            const daily = report.daily as any[];
            const w = 640; const h = 180; const pad = 28;
            const maxY = Math.max(1, ...daily.map((d: any) => Math.max(Number(d.views || 0), Number(d.clicks || 0))));
            const x = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, daily.length - 1);
            const y = (v: number) => h - pad - ((v / maxY) * (h - pad * 2));
            const line = (key: 'views' | 'clicks') => daily.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(Number(d[key] || 0)).toFixed(1)}`).join(' ');
            const ctr = (d: any) => { const v = Number(d.views || 0); const c = Number(d.clicks || 0); return v > 0 ? (c / v) * 100 : 0; };
            const maxCtr = Math.max(1, ...daily.map(ctr));
            const ctrY = (v: number) => h - pad - ((v / maxCtr) * (h - pad * 2));
            const ctrLine = daily.map((d: any, i: number) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${ctrY(ctr(d)).toFixed(1)}`).join(' ');
            return (
              <Box mt={2}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('ads_report_daily_trend', 'Daily trend (views/clicks) & CTR')}</Typography>
                <Box sx={{ overflowX: 'auto' }}>
                  <svg width={w} height={h} style={{ maxWidth: '100%', display: 'block' }}>
                    <line x1={pad} y1={h-pad} x2={w-pad} y2={h-pad} stroke="#ccc" />
                    <line x1={pad} y1={pad} x2={pad} y2={h-pad} stroke="#ccc" />
                    <path d={line('views')} fill="none" stroke="#1976d2" strokeWidth="2" />
                    <path d={line('clicks')} fill="none" stroke="#2e7d32" strokeWidth="2" />
                    <path d={ctrLine} fill="none" stroke="#ed6c02" strokeWidth="1.5" strokeDasharray="4 3" />
                    {daily.map((d: any, i: number) => (
                      <g key={String(d.day || i)}>
                        <circle cx={x(i)} cy={y(Number(d.views || 0))} r="2.5" fill="#1976d2" />
                        <circle cx={x(i)} cy={y(Number(d.clicks || 0))} r="2.5" fill="#2e7d32" />
                      </g>
                    ))}
                    <text x={pad} y={12} fontSize="10" fill="#666">max {maxY} / CTR max {maxCtr.toFixed(1)}%</text>
                  </svg>
                </Box>
                <Box display="flex" gap={2} flexWrap="wrap" mt={0.5}>
                  <Typography variant="caption" sx={{ color: '#1976d2' }}>● Views</Typography>
                  <Typography variant="caption" sx={{ color: '#2e7d32' }}>● Clicks</Typography>
                  <Typography variant="caption" sx={{ color: '#ed6c02' }}>-- CTR %</Typography>
                </Box>
              </Box>
            );
          })()}
        </Box>

        {/* Upload Section */}
        <Box mb={3}>
          <Typography variant="subtitle1" gutterBottom fontWeight="bold">
            {t('ads_upload_new', 'Upload New Ad')}
          </Typography>
          <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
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
          <TextField
            fullWidth
            size="small"
            label={t('ads_link', 'Link URL')}
            value={uploadLinkUrl}
            onChange={(e) => setUploadLinkUrl(e.target.value)}
            margin="normal"
            placeholder={t('example_url', 'Example URL')}
            helperText={t('ads_link_optional_help', 'Optional. If set, clicking the ad opens this link in a new tab.')}
          />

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
                    <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }} color="text.secondary">
                      {t('ad_placement', 'Placement')}: {ad.placement || 'global'}
                      {(ad.targetPlans && ad.targetPlans.length > 0) ? ` | ${t('ad_target_plans', 'Target plans')}: ${ad.targetPlans.join(', ')}` : ''}
                      {ad.targetLocale ? ` | ${t('ad_target_locale', 'Target language')}: ${ad.targetLocale}` : ''}
                      {(ad.targetDomains && ad.targetDomains.length > 0) ? ` | ${t('ad_target_domains', 'Domains')}: ${ad.targetDomains.join(', ')}` : ''}
                      {(ad.targetRoles && ad.targetRoles.length > 0) ? ` | ${t('ad_target_roles', 'Roles')}: ${ad.targetRoles.join(', ')}` : ''}
                    </Typography>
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
                        onClick={() => { setError(''); setSuccess(''); setDateError(false); setEditingAd(ad); }}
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
      <Dialog open={!!editingAd} onClose={() => { setEditingAd(null); setError(''); setDateError(false); }} maxWidth="sm" fullWidth fullScreen={fullScreen}>
        <DialogTitle>{t('ads_edit', 'EditRounded Ad')}</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <TextField
            fullWidth
            label={t('ads_link', 'Link URL')}
            value={editingAd?.linkUrl || ''}
            onChange={(e) => setEditingAd({ ...editingAd!, linkUrl: e.target.value })}
            margin="normal"
            placeholder={t('example_url', 'Example URL')}
          />
          <DateInputL10n
            label={`${t('ads_start_date', 'Start Date')} *`}
            value={editingAd?.startDate ? toYmd(editingAd.startDate) : ''}
            onChange={(val) => setEditingAd({ ...editingAd!, startDate: combineDateTime(val, editingAd?.startDate) })}
            error={dateError && !editingAd?.startDate}
            helperText={t('fillRequiredFields', 'Please fill required fields')}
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
            label={`${t('ads_end_date', 'End Date')} *`}
            value={editingAd?.endDate ? toYmd(editingAd.endDate) : ''}
            onChange={(val) => setEditingAd({ ...editingAd!, endDate: combineDateTime(val, editingAd?.endDate) })}
            error={dateError && !editingAd?.endDate}
            helperText={t('fillRequiredFields', 'Please fill required fields')}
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
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel id="ad-placement-label">{t('ad_placement', 'Placement')}</InputLabel>
            <Select
              labelId="ad-placement-label"
              label={t('ad_placement', 'Placement')}
              value={editingAd?.placement || 'global'}
              onChange={(e) => setEditingAd({ ...editingAd!, placement: String(e.target.value) })}
            >
              <MenuItem value="global">{t('ad_placement_global', 'Global (all)')}</MenuItem>
              <MenuItem value="marketplace">{t('ad_placement_marketplace', 'Marketplace')}</MenuItem>
              <MenuItem value="corner">{t('ad_placement_corner', 'Corner slide-in')}</MenuItem>
              <MenuItem value="popup">{t('ad_placement_popup', 'Popup (limited)')}</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel id="ad-target-plans-label">{t('ad_target_plans', 'Target plans')}</InputLabel>
            <Select
              labelId="ad-target-plans-label"
              multiple
              label={t('ad_target_plans', 'Target plans')}
              value={editingAd?.targetPlans || []}
              onChange={(e) => {
                const value = e.target.value;
                setEditingAd({ ...editingAd!, targetPlans: (Array.isArray(value) ? value : String(value).split(',')).filter(Boolean) });
              }}
              renderValue={(selected) => (selected as string[]).length ? (selected as string[]).join(', ') : t('ad_target_all', 'All plans')}
            >
              {['basic', 'professional', 'unlimited'].map((plan) => (
                <MenuItem key={plan} value={plan}>{plan}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl fullWidth margin="normal" size="small">
            <InputLabel id="ad-target-locale-label">{t('ad_target_locale', 'Target language')}</InputLabel>
            <Select
              labelId="ad-target-locale-label"
              label={t('ad_target_locale', 'Target language')}
              value={editingAd?.targetLocale || ''}
              onChange={(e) => setEditingAd({ ...editingAd!, targetLocale: String(e.target.value) })}
            >
              <MenuItem value="">{t('ad_target_all_languages', 'All languages')}</MenuItem>
              <MenuItem value="fa">فارسی</MenuItem>
              <MenuItem value="en">English</MenuItem>
            </Select>
          </FormControl>
          <TextField
            fullWidth
            margin="normal"
            size="small"
            label={t('ad_target_domains', 'Target domains (comma separated)')}
            value={(editingAd?.targetDomains || []).join(', ')}
            onChange={(e) => setEditingAd({ ...editingAd!, targetDomains: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })}
            placeholder="marketing-advertising, it-software"
            helperText={t('ad_target_domains_hint', 'Empty = all domains. Use project domain keys.')}
          />
          <TextField
            fullWidth
            margin="normal"
            size="small"
            label={t('ad_target_roles', 'Target roles (comma separated)')}
            value={(editingAd?.targetRoles || []).join(', ')}
            onChange={(e) => setEditingAd({ ...editingAd!, targetRoles: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })}
            placeholder="owner, manager"
            helperText={t('ad_target_roles_hint', 'Empty = all roles. Matches project membership roles.')}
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
