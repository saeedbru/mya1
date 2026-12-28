import React, { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  TextField,
  Button,
  CircularProgress,
  Alert,
  Grid,
  IconButton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Chip,
  Tooltip,
  Divider,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Send as SendIcon,
  Sms as SmsIcon,
  SettingsRounded as SettingsRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { formatNumber } from '@/utils/number';
import PhoneDisplay from '@/components/common/PhoneDisplay';
import { useTranslation } from 'react-i18next';
import adminService, { AdminSmsLog } from '../services/admin.service';
import { formatDateTime } from '../../../utils/date';

const AdminSmsPage: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { t } = useTranslation();

  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [logs, setLogs] = useState<AdminSmsLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState('');
  const [copiedLogId, setCopiedLogId] = useState<number | null>(null);
  const [orderBy, setOrderBy] = useState<string>('created_at');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('desc');
  const handleRequestSort = (property: string) => {
    const isAsc = orderBy === property && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };
  const sortedLogs = useMemo(() => {
    const getValue = (l: AdminSmsLog): string | number => {
      switch (orderBy) {
        case 'recipient': return (l.recipient || '').toLowerCase();
        case 'from_number': return (l.from_number || '').toLowerCase();
        case 'message': return (l.message || '').toLowerCase();
        case 'created_at': return l.created_at || '';
        case 'status': return (l.status || '').toLowerCase();
        default: return '';
      }
    };
    return [...logs].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return orderDirection === 'asc' ? -1 : 1;
      if (av > bv) return orderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [logs, orderBy, orderDirection]);

  const loadSmsLogs = async () => {
    setLogsLoading(true);
    setLogsError('');
    try {
      setLogs(await adminService.getSmsLogs());
    } catch (err) {
      setLogsError(err instanceof Error ? err.message : t('sms_failed_load_logs'));
    } finally {
      setLogsLoading(false);
    }
  };

  const [apiKey, setApiKey] = useState('');
  const [fromNumber, setFromNumber] = useState('');
  const [senderId, setSenderId] = useState('');
  const [patternCode, setPatternCode] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [configLoading, setConfigLoading] = useState(false);
  const [configError, setConfigError] = useState('');
  const [configSuccess, setConfigSuccess] = useState('');

  useEffect(() => {
    const loadSmsConfig = async () => {
      setConfigLoading(true);
      setConfigError('');
      try {
        const config = await adminService.getSmsConfig();
        setApiKey(config.api_key === '********' ? '' : config.api_key || '');
        setFromNumber(config.from_number || '');
        setSenderId(config.sender_id || '');
        setPatternCode(config.pattern_code || '');
        setEnabled(config.enabled || false);
      } catch (err) {
        setConfigError(err instanceof Error ? err.message : t('sms_failed_load_config') || 'بارگذاری پیکربندی پیامک ناموفق بود');
      } finally {
        setConfigLoading(false);
      }
    };
    loadSmsConfig();
  }, [t]);

  useEffect(() => {
    void loadSmsLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadSmsLogs defined above, mount-only effect
  }, []);

  const handleSend = async () => {
    if (!to.trim() || !text.trim()) {
      setError(t('sms_fill_all_fields') || 'لطفاً تمام فیلدها را پر کنید');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await adminService.sendSms({ to: to.trim(), text: text.trim() });
      if (result?.dev || result?.queued === false) {
        const message = t('sms_test_logged_only') || 'پیامک واقعاً ارسال نشد و فقط در لاگ ثبت شد. ارائه‌دهنده، فعال‌بودن سرویس و کلید API را بررسی کنید. / SMS was not sent; it was only logged. Check the provider, enabled setting, and API key.';
        setError(message);
        void loadSmsLogs();
        return;
      }
      setSuccess(t('sms_sent_successfully') || 'پیامک با موفقیت ارسال شد');
      void loadSmsLogs();
      setTo('');
      setText('');
    } catch (err) {
      const message = err instanceof Error ? err.message : t('sms_failed_send') || 'ارسال پیامک ناموفق بود';
      setError(message);
      void loadSmsLogs();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!apiKey.trim()) {
      setConfigError(t('sms_provider_api_key_required') || 'صنعت و کلید API الزامی است');
      return;
    }
    setConfigLoading(true);
    setConfigError('');
    setConfigSuccess('');
    try {
      await adminService.setSmsConfig({
        api_key: apiKey,
        from_number: fromNumber.trim(),
        sender_id: senderId.trim(),
        pattern_code: patternCode.trim(),
        enabled,
      });
      setConfigSuccess(t('sms_config_saved') || 'پیکربندی پیامک با موفقیت ذخیره شد');
      setApiKey('');
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : t('sms_failed_save_config') || 'ذخیره پیکربندی پیامک ناموفق بود');
    } finally {
      setConfigLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: { xs: 2, sm: 3 } }}>
          <IconButton onClick={() => navigate(-1)} aria-label={t('back') || 'بازگشت'} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SmsIcon fontSize="medium" />
            {t('sms_management_title') || 'مدیریت پیامک'}
          </Typography>
        </Box>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: { xs: 2, sm: 3 } }}>
            <SettingsRoundedIcon fontSize="small" color="action" />
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
              {t('sms_configuration_title') || 'پیکربندی پیامک'}
            </Typography>
          </Box>

          {configError && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setConfigError('')}>{configError}</Alert>}
          {configSuccess && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setConfigSuccess('')}>{configSuccess}</Alert>}

          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleSaveConfig(); }}>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_api_key') || 'کلید API'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  disabled={configLoading}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_from_number') || 'شماره فرستنده / شناسه فرستنده'}
                  value={fromNumber || senderId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setFromNumber(v);
                    setSenderId(v);
                  }}
                  disabled={configLoading}
                  placeholder={t('sms_from_number_placeholder') || 'شماره تلفن یا شناسه فرستنده را وارد کنید'}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_pattern_code') || 'کد الگو'}
                  value={patternCode}
                  onChange={(e) => setPatternCode(e.target.value)}
                  disabled={configLoading}
                  placeholder={t('sms_pattern_code_placeholder') || 'مثلاً abc123def456'}
                  InputLabelProps={{ shrink: true }}
                  helperText={t('sms_pattern_code_helper') || 'لازم برای ارسال پیامک مبتنی بر الگو (OTP، کدهای تایید)'}
                />
              </Grid>

              <Grid item xs={12}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Switch
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    disabled={configLoading}
                  />
                  <Typography variant="body2">
                    {t('sms_enabled') || 'فعال‌سازی پیامک'}
                  </Typography>
                </Box>
              </Grid>

              <Grid item xs={12}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={configLoading}
                    sx={{ order: { xs: 1, sm: 0 } }}
                  >
                    {configLoading ? <CircularProgress size={24} /> : t('save') || 'ذخیره پیکربندی پیامک'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
            {t('sms_test_title') || 'ارسال پیامک تستی'}
          </Typography>

          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_recipient') || 'شماره تلفن گیرنده'}
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  disabled={loading}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_message') || 'پیام'}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={loading}
                  multiline
                  rows={4}
                  InputLabelProps={{ shrink: true }}
                  helperText={text.length > 0 ? `${formatNumber(text.length)} ${t('sms_characters') || 'کاراکتر'}` : ''}
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={loading || !to.trim() || !text.trim()}
                    sx={{ order: { xs: 1, sm: 0 } }}
                  >
                    {loading ? <CircularProgress size={24} /> : <SendIcon fontSize="small" sx={{ mr: 1 }} />}
                    {loading ? t('sending') || 'در حال ارسال...' : t('send_sms') || 'ارسال پیامک'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
              {t('sms_recent_activity') || 'فعالیت‌های اخیر'}
            </Typography>
            {logsError && <Alert severity="error" sx={{ mb: 2 }}>{logsError}</Alert>}
            {logsLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress size={26} /></Box> : (
              isMobile ? (
                sortedLogs.length === 0 ? (
                  <Box sx={{ py: 4, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">{t('sms_logs_empty') || 'هنوز پیامکی ثبت نشده است'}</Typography>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {sortedLogs.map(log => (
                      <Paper key={log.id} variant="outlined" sx={{ p: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                          <Tooltip title={log.error ? (copiedLogId === log.id ? (t('copied') || 'کپی شد') : (t('sms_copy_error_hint') || 'برای کپی خطا کلیک کنید')) : ''}>
                            <Chip
                              size="small"
                              color={log.status === 'success' ? 'success' : log.status === 'failed' ? 'error' : 'warning'}
                              label={t(`sms_status_${log.status}`) || log.status}
                              onClick={log.error ? async () => {
                                try {
                                  await navigator.clipboard.writeText(log.error || '');
                                  setCopiedLogId(log.id);
                                  window.setTimeout(() => setCopiedLogId(current => current === log.id ? null : current), 1800);
                                } catch {
                                  setLogsError(t('sms_copy_error_failed') || 'کپی خطا انجام نشد؛ دسترسی کلیپ‌بورد مرورگر را بررسی کنید.');
                                }
                              } : undefined}
                              sx={log.error ? { cursor: 'copy' } : undefined}
                            />
                          </Tooltip>
                          <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>{formatDateTime(log.created_at)}</Typography>
                        </Box>
                        <Divider sx={{ mb: 1.5 }} />
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.75, alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary">{t('sms_recipient') || 'گیرنده'}</Typography>
                          <PhoneDisplay phone={log.recipient} variant="body2" />

                          <Typography variant="caption" color="text.secondary">{t('sms_from_number') || 'فرستنده'}</Typography>
                          <PhoneDisplay phone={log.from_number || undefined} variant="body2" />

                          <Typography variant="caption" color="text.secondary">{t('sms_message') || 'پیام'}</Typography>
                          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{log.message}</Typography>
                        </Box>
                      </Paper>
                    ))}
                  </Box>
                )
              ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" sx={{ minWidth: 700 }}>
                  <TableHead><TableRow>
                    <TableCell><TableSortLabel active={orderBy === 'recipient'} direction={orderBy === 'recipient' ? orderDirection : 'asc'} onClick={() => handleRequestSort('recipient')}>{t('sms_recipient') || 'گیرنده'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'from_number'} direction={orderBy === 'from_number' ? orderDirection : 'asc'} onClick={() => handleRequestSort('from_number')}>{t('sms_from_number') || 'فرستنده'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'message'} direction={orderBy === 'message' ? orderDirection : 'asc'} onClick={() => handleRequestSort('message')}>{t('sms_message') || 'پیام'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'created_at'} direction={orderBy === 'created_at' ? orderDirection : 'asc'} onClick={() => handleRequestSort('created_at')}>{t('sms_sent_at') || 'زمان ارسال'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? orderDirection : 'asc'} onClick={() => handleRequestSort('status')}>{t('status') || 'وضعیت'}</TableSortLabel></TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {sortedLogs.length ? sortedLogs.map(log => (
                      <TableRow key={log.id} hover>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}><PhoneDisplay phone={log.recipient} variant="body2" /></TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}><PhoneDisplay phone={log.from_number || undefined} variant="body2" /></TableCell>
                        <TableCell sx={{ minWidth: 240, maxWidth: 480, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{log.message}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.created_at)}</TableCell>
                        <TableCell>
                          <Tooltip title={log.error ? (copiedLogId === log.id ? (t('copied') || 'کپی شد') : (t('sms_copy_error_hint') || 'برای کپی خطا کلیک کنید')) : ''}>
                            <Chip
                              size="small"
                              color={log.status === 'success' ? 'success' : log.status === 'failed' ? 'error' : 'warning'}
                              label={t(`sms_status_${log.status}`) || log.status}
                              onClick={log.error ? async () => {
                                try {
                                  await navigator.clipboard.writeText(log.error || '');
                                  setCopiedLogId(log.id);
                                  window.setTimeout(() => setCopiedLogId(current => current === log.id ? null : current), 1800);
                                } catch {
                                  setLogsError(t('sms_copy_error_failed') || 'کپی خطا انجام نشد؛ دسترسی کلیپ‌بورد مرورگر را بررسی کنید.');
                                }
                              } : undefined}
                              sx={log.error ? { cursor: 'copy' } : undefined}
                            />
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    )) : <TableRow><TableCell colSpan={5} align="center">{t('sms_logs_empty') || 'هنوز پیامکی ثبت نشده است'}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </TableContainer>
              )
            )}
          </Paper>
      </Box>
    </Container>
  );
};

export default AdminSmsPage;
