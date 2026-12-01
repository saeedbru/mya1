import React, { useState, useEffect } from 'react';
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
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Send as SendIcon,
  Sms as SmsIcon,
  SettingsRounded as SettingsRoundedIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import adminService from '../services/admin.service';

interface SmsLog {
  to: string;
  text: string;
  time: string;
  status: 'success' | 'error';
}

const AdminSmsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [logs, setLogs] = useState<SmsLog[]>([]);

  const [provider, setProvider] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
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
        setProvider(config.provider || '');
        setApiKey(config.api_key === '********' ? '' : config.api_key || '');
        setApiSecret(config.api_secret === '********' ? '' : config.api_secret || '');
        setFromNumber(config.from_number || '');
        setSenderId(config.sender_id || '');
        setPatternCode(config.pattern_code || '');
        setEnabled(config.enabled || false);
      } catch (err) {
        setConfigError(err instanceof Error ? err.message : 'Failed to load SMS configuration');
      } finally {
        setConfigLoading(false);
      }
    };
    loadSmsConfig();
  }, []);

  const handleSend = async () => {
    if (!to.trim() || !text.trim()) {
      setError('Please fill in all fields');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await adminService.sendSms({ to: to.trim(), text: text.trim() });
      setSuccess('SMS sent successfully');
      setLogs(prev => [{ to: to.trim(), text: text.trim(), time: new Date().toLocaleString(), status: 'success' } as SmsLog, ...prev].slice(0, 20));
      setTo('');
      setText('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send SMS';
      setError(message);
      setLogs(prev => [{ to: to.trim(), text: text.trim(), time: new Date().toLocaleString(), status: 'error' } as SmsLog, ...prev].slice(0, 20));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!provider.trim() || !apiKey.trim()) {
      setConfigError('Provider and API Key are required');
      return;
    }
    setConfigLoading(true);
    setConfigError('');
    setConfigSuccess('');
    try {
      await adminService.setSmsConfig({
        provider: provider.trim(),
        api_key: apiKey,
        api_secret: apiSecret,
        from_number: fromNumber.trim(),
        sender_id: senderId.trim(),
        pattern_code: patternCode.trim(),
        enabled,
      });
      setConfigSuccess('SMS configuration saved');
      setApiKey('');
      setApiSecret('');
    } catch (err) {
      setConfigError(err instanceof Error ? err.message : 'Failed to save SMS configuration');
    } finally {
      setConfigLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: { xs: 2, sm: 3 } }}>
          <IconButton onClick={() => navigate(-1)} aria-label={t('back') || 'Back'} size="small">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SmsIcon fontSize="medium" />
            {t('sms_management_title') || 'SMS Management'}
          </Typography>
        </Box>

        {error && <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 } }} onClose={() => setSuccess('')}>{success}</Alert>}

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: { xs: 2, sm: 3 } }}>
            <SettingsRoundedIcon fontSize="small" color="action" />
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
              {t('sms_configuration_title') || 'SMS Configuration'}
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
                  label={t('sms_provider') || 'Provider'}
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  disabled={configLoading}
                  placeholder={t('sms_provider_placeholder') || 'e.g. twilio, aws'}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_api_key') || 'API Key'}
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
                  label={t('sms_api_secret') || 'API Secret'}
                  type="password"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  disabled={configLoading}
                  autoComplete="off"
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_from_number') || 'From Number / Sender ID'}
                  value={fromNumber || senderId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setFromNumber(v);
                    setSenderId(v);
                  }}
                  disabled={configLoading}
                  placeholder={t('sms_from_number_placeholder') || 'Enter phone number or sender ID'}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_pattern_code') || 'Pattern Code'}
                  value={patternCode}
                  onChange={(e) => setPatternCode(e.target.value)}
                  disabled={configLoading}
                  placeholder={t('sms_pattern_code_placeholder') || 'e.g. abc123def456'}
                  InputLabelProps={{ shrink: true }}
                  helperText={t('sms_pattern_code_helper') || 'Required for pattern-based SMS (OTP, verification codes)'}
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
                    {t('sms_enabled') || 'Enable SMS'}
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
                    {configLoading ? <CircularProgress size={24} /> : t('save') || 'Save SMS Configuration'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        <Paper sx={{ p: { xs: 2, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
            {t('sms_test_title') || 'Send Test SMS'}
          </Typography>

          <Box component="form" onSubmit={(e) => { e.preventDefault(); handleSend(); }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('sms_recipient') || 'Recipient Phone Number'}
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
                  label={t('sms_message') || 'Message'}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={loading}
                  multiline
                  rows={4}
                  InputLabelProps={{ shrink: true }}
                  helperText={text.length > 0 ? `${text.length} ${t('sms_characters') || 'characters'}` : ''}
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
                    {loading ? t('sending') || 'Sending...' : t('send_sms') || 'Send SMS'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Paper>

        {logs.length > 0 && (
          <Paper sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600, mb: { xs: 2, sm: 3 } }}>
              {t('sms_recent_activity') || 'Recent Activity'}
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
                      {t('sms_to') || 'To'}: {log.to}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {log.time}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {log.text}
                  </Typography>
                </Paper>
              ))}
            </Box>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default AdminSmsPage;
