import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Chip,
  Divider,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Send as SendIcon,
  Email as EmailIcon,
  SettingsRounded as SettingsRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import adminService, { AdminEmailLog } from '../services/admin.service';
import { formatDateTime } from '../../../utils/date';

const extractErrorMessage = (err: unknown, fallback: string): string => {
  if (err && typeof err === 'object') {
    const response = (err as any).response;
    if (response?.data?.message && typeof response.data.message === 'string') {
      return response.data.message;
    }
    if (err instanceof Error && err.message && !/^Request failed with status code/i.test(err.message)) {
      return err.message;
    }
  }
  return fallback;
};

const AdminEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { t } = useTranslation();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [emailLogs, setEmailLogs] = useState<AdminEmailLog[]>([]);
  const [emailLogsLoading, setEmailLogsLoading] = useState(false);
  const [emailLogsError, setEmailLogsError] = useState('');
  const [orderBy, setOrderBy] = useState<string>('created_at');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('desc');
  const handleRequestSort = (property: string) => {
    const isAsc = orderBy === property && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };
  const sortedEmailLogs = useMemo(() => {
    const getValue = (l: AdminEmailLog): string | number => {
      switch (orderBy) {
        case 'recipient': return (l.recipient || '').toLowerCase();
        case 'subject': return (l.subject || '').toLowerCase();
        case 'created_at': return l.created_at || '';
        case 'status': return (l.status || '').toLowerCase();
        default: return '';
      }
    };
    return [...emailLogs].sort((a, b) => {
      const av = getValue(a);
      const bv = getValue(b);
      if (av < bv) return orderDirection === 'asc' ? -1 : 1;
      if (av > bv) return orderDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [emailLogs, orderBy, orderDirection]);

  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpError, setSmtpError] = useState('');
  const [smtpSuccess, setSmtpSuccess] = useState('');

  const loadEmailLogs = useCallback(async () => {
    setEmailLogsLoading(true);
    setEmailLogsError('');
    try {
      setEmailLogs(await adminService.getEmailLogs());
    } catch (err) {
      setEmailLogsError(extractErrorMessage(err, 'بارگذاری تاریخچهٔ ایمیل‌ها ناموفق بود'));
    } finally {
      setEmailLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadSmtpConfig = async () => {
      setSmtpLoading(true);
      setSmtpError('');
      try {
        const config = await adminService.getSmtpConfig();
        setSmtpHost(config.host || '');
        setSmtpPort(String(config.port || 587));
        setSmtpUser(config.user || '');
        setSmtpPass(config.pass === '********' ? '' : config.pass || '');
        setSmtpFrom(config.from || '');
      } catch (err) {
        setSmtpError(err instanceof Error ? err.message : t('admin_email_failed_load_config') || 'بارگذاری پیکربندی SMTP ناموفق بود');
      } finally {
        setSmtpLoading(false);
      }
    };
    loadSmtpConfig();
  }, [t]);

  useEffect(() => {
    void loadEmailLogs();
  }, [loadEmailLogs]);

  const handleSend = async () => {
    if (!to.trim() || !subject.trim() || (!text.trim() && !html.trim())) {
      setError(t('admin_email_fill_all_fields') || 'لطفاً گیرنده، متن و متن پیام را وارد کنید');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await adminService.sendEmail({ to: to.trim(), subject: subject.trim(), text: text.trim() || undefined, html: html.trim() || undefined });
      setSuccess(t('admin_email_sent_successfully') || 'ایمیل با موفقیت ارسال شد');
      void loadEmailLogs();
      setTo('');
      setSubject('');
      setText('');
      setHtml('');
    } catch (err) {
      const message = extractErrorMessage(err, t('admin_email_failed_send') || 'ارسال ایمیل ناموفق بود');
      setError(message);
      void loadEmailLogs();
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSmtp = async () => {
    if (!smtpHost.trim() || !smtpUser.trim() || !smtpPass.trim()) {
      setSmtpError(t('admin_email_smtp_required') || 'میزبان، نام کاربری و رمز عبور الزامی است');
      return;
    }
    setSmtpLoading(true);
    setSmtpError('');
    setSmtpSuccess('');
    try {
      await adminService.setSmtpConfig({ host: smtpHost.trim(), port: parseInt(smtpPort || '587', 10), user: smtpUser.trim(), pass: smtpPass, from: smtpFrom.trim() });
      setSmtpSuccess(t('admin_email_smtp_saved') || 'پیکربندی SMTP با موفقیت ذخیره شد');
      setSmtpPass('');
    } catch (err) {
      setSmtpError(extractErrorMessage(err, t('failed_to_save_smtp')));
    } finally {
      setSmtpLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: { xs: 2, sm: 3 } }}>
          <IconButton onClick={() => navigate(-1)} aria-label={t('admin_back')} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <EmailIcon fontSize="medium" />
            {t('email_management')}
          </Typography>
        </Box>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: { xs: 2, sm: 3 } }}>
            <SettingsRoundedIcon fontSize="small" color="action" />
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
              {t('smtp_configuration')}
            </Typography>
          </Box>
          {smtpError && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSmtpError('')}>{smtpError}</Alert>}
          {smtpSuccess && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSmtpSuccess('')}>{smtpSuccess}</Alert>}
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleSaveSmtp(); }}>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('smtp_host')}
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  disabled={smtpLoading}
                  placeholder={t('admin_email_smtp_host_placeholder') || 'مثلاً smtp.gmail.com'}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('smtp_port')}
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  disabled={smtpLoading}
                  inputProps={{ min: 1, max: 65535 }}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('smtp_username')}
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  disabled={smtpLoading}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('smtp_password')}
                  type="password"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  disabled={smtpLoading}
                  autoComplete="off"
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('smtp_from_email')}
                  type="email"
                  value={smtpFrom}
                  onChange={(e) => setSmtpFrom(e.target.value)}
                  disabled={smtpLoading}
                  placeholder={t('admin_email_smtp_from_placeholder') || 'noreply@example.com'}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={smtpLoading}
                    sx={{ order: { xs: 1, sm: 0 } }}
                  >
                    {smtpLoading ? <CircularProgress size={24} /> : t('save_smtp_configuration')}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
            {t('send_test_email')}
          </Typography>
          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('recipient_email')}
                  type="email"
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
                  label={t('email_subject')}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  disabled={loading}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('plain_text_body')}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={loading}
                  multiline
                  rows={4}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('html_body_optional')}
                  value={html}
                  onChange={(e) => setHtml(e.target.value)}
                  disabled={loading}
                  multiline
                  rows={3}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={loading || !to.trim() || !subject.trim() || !text.trim()}
                    sx={{ order: { xs: 1, sm: 0 } }}
                  >
                    {loading ? <CircularProgress size={24} /> : <SendIcon fontSize="small" sx={{ mr: 1 }} />}
                    {loading ? t('sending_email') : t('send_email')}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>

        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: { xs: 2, sm: 3 } }}>
            <EmailIcon fontSize="small" color="action" />
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
              {t('admin_email_latest_emails') || 'آخرین ایمیل‌های ارسالی'}
            </Typography>
          </Box>
          {emailLogsError && <Alert severity="error" sx={{ mb: 2 }}>{emailLogsError}</Alert>}
          {emailLogsLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress size={26} /></Box> : (
            isMobile ? (
              sortedEmailLogs.slice(0, 20).length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">{t('admin_email_logs_empty') || 'ایمیلی برای نمایش ثبت نشده است.'}</Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {sortedEmailLogs.slice(0, 20).map((log) => (
                    <Paper key={log.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                        <Chip
                          size="small"
                          color={log.status === 'success' ? 'success' : log.status === 'failed' ? 'error' : 'warning'}
                          label={t(`email_status_${log.status}`) || log.status}
                        />
                        <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>{formatDateTime(log.created_at)}</Typography>
                      </Box>
                      <Divider sx={{ mb: 1.5 }} />
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 1.5, rowGap: 0.75, alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{t('recipient_email') || 'گیرنده'}</Typography>
                        <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{log.recipient}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('email_subject') || 'موضوع'}</Typography>
                        <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{log.subject || '-'}</Typography>

                        <Typography variant="caption" color="text.secondary">{t('admin_email_message') || 'متن پیام'}</Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{log.message}</Typography>
                      </Box>
                      {log.error && <Typography variant="caption" color="error" display="block" sx={{ mt: 1 }}>{log.error}</Typography>}
                    </Paper>
                  ))}
                </Box>
              )
            ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 760 }} aria-label={t('admin_email_latest_emails') || 'آخرین ایمیل‌های ارسالی'}>
                                <TableHead>
                  <TableRow>
                    <TableCell><TableSortLabel active={orderBy === 'recipient'} direction={orderBy === 'recipient' ? orderDirection : 'asc'} onClick={() => handleRequestSort('recipient')}>{t('recipient_email') || 'گیرنده'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'subject'} direction={orderBy === 'subject' ? orderDirection : 'asc'} onClick={() => handleRequestSort('subject')}>{t('email_subject') || 'موضوع'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'message'} direction={orderBy === 'message' ? orderDirection : 'asc'} onClick={() => handleRequestSort('message')}>{t('admin_email_message') || 'متن پیام'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'created_at'} direction={orderBy === 'created_at' ? orderDirection : 'asc'} onClick={() => handleRequestSort('created_at')}>{t('sms_sent_at') || 'زمان ارسال'}</TableSortLabel></TableCell>
                    <TableCell><TableSortLabel active={orderBy === 'status'} direction={orderBy === 'status' ? orderDirection : 'asc'} onClick={() => handleRequestSort('status')}>{t('status') || 'وضعیت'}</TableSortLabel></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sortedEmailLogs.slice(0, 20).map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{log.recipient}</TableCell>
                    <TableCell sx={{ minWidth: 140, maxWidth: 260, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{log.subject || '-'}</TableCell>
                      <TableCell sx={{ minWidth: 220, maxWidth: 420, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{log.message}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.created_at)}</TableCell>
                      <TableCell>
                        <Chip size="small"
                          color={log.status === 'success' ? 'success' : log.status === 'failed' ? 'error' : 'warning'}
                          label={t(`email_status_${log.status}`) || log.status} />
                        {log.error && <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>{log.error}</Typography>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {sortedEmailLogs.length === 0 && <TableRow><TableCell colSpan={5} align="center">{t('admin_email_logs_empty') || 'ایمیلی برای نمایش ثبت نشده است.'}</TableCell></TableRow>}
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

export default AdminEmailPage;
