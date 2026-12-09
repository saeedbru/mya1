import React, { useState, useEffect } from 'react';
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
  Chip,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Send as SendIcon,
  Email as EmailIcon,
  SettingsRounded as SettingsRoundedIcon,
  Sms as SmsIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import adminService, { AdminSmsLog } from '../services/admin.service';

interface EmailLog {
  to: string;
  subject: string;
  text?: string;
  time: string;
  status: 'success' | 'error';
}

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
  const { t } = useTranslation();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [text, setText] = useState('');
  const [html, setHtml] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [smsLogs, setSmsLogs] = useState<AdminSmsLog[]>([]);
  const [smsLogsLoading, setSmsLogsLoading] = useState(false);
  const [smsLogsError, setSmsLogsError] = useState('');

  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpLoading, setSmtpLoading] = useState(false);
  const [smtpError, setSmtpError] = useState('');
  const [smtpSuccess, setSmtpSuccess] = useState('');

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
    const loadSmsLogs = async () => {
      setSmsLogsLoading(true);
      setSmsLogsError('');
      try {
        setSmsLogs(await adminService.getSmsLogs());
      } catch (err) {
        setSmsLogsError(extractErrorMessage(err, 'بارگذاری تاریخچهٔ پیامک‌ها ناموفق بود'));
      } finally {
        setSmsLogsLoading(false);
      }
    };
    loadSmsLogs();
  }, []);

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
      setLogs(prev => [{ to: to.trim(), subject: subject.trim(), text: text.trim(), time: new Date().toLocaleString(), status: 'success' } as EmailLog, ...prev].slice(0, 20));
      setTo('');
      setSubject('');
      setText('');
      setHtml('');
    } catch (err) {
      const message = extractErrorMessage(err, t('admin_email_failed_send') || 'ارسال ایمیل ناموفق بود');
      setError(message);
      setLogs(prev => [{ to: to.trim(), subject: subject.trim(), text: text.trim(), time: new Date().toLocaleString(), status: 'error' } as EmailLog, ...prev].slice(0, 20));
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
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <SmsIcon fontSize="small" color="action" />
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
              پیامک‌های ارسالی
            </Typography>
          </Box>
          {smsLogsError && <Alert severity="error" sx={{ mb: 2 }}>{smsLogsError}</Alert>}
          {smsLogsLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress size={26} /></Box> : (
            <TableContainer>
              <Table size="small" aria-label="تاریخچه پیامک‌های ارسالی">
                <TableHead>
                  <TableRow>
                    <TableCell>گیرنده</TableCell>
                    <TableCell>متن پیام</TableCell>
                    <TableCell>زمان ارسال</TableCell>
                    <TableCell>وضعیت</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {smsLogs.map((log) => (
                    <TableRow key={log.id} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{log.recipient}</TableCell>
                      <TableCell sx={{ minWidth: 220, maxWidth: 420, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{log.message}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(log.created_at).toLocaleString()}</TableCell>
                      <TableCell>
                        <Chip size="small"
                          color={log.status === 'success' ? 'success' : log.status === 'failed' ? 'error' : 'warning'}
                          label={log.status === 'success' ? 'موفق' : log.status === 'failed' ? 'ناموفق' : 'شبیه‌سازی‌شده'} />
                        {log.error && <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>{log.error}</Typography>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {smsLogs.length === 0 && <TableRow><TableCell colSpan={4} align="center">پیامکی برای نمایش ثبت نشده است.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>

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
                    disabled={loading || !to.trim() || !subject.trim() || (!text.trim() && !html.trim())}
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

        {logs.length > 0 && (
          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
            {t('recent_activity')}
          </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2 } }}>
              {logs.map((log, idx) => (
                <Paper
                  key={idx}
                  variant="outlined"
                  sx={{
                    p: { xs: 1.5, sm: 2 },
                    borderColor: log.status === 'success' ? 'success.main' : 'error.main',
                    borderWidth: 1,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {t('admin_email_to') || 'به'}: {log.to}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {log.time}
                    </Typography>
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    {t('admin_email_subject') || 'موضوع'}: {log.subject}
                  </Typography>
                  {log.text && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {log.text}
                    </Typography>
                  )}
                </Paper>
              ))}
            </Box>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default AdminEmailPage;
