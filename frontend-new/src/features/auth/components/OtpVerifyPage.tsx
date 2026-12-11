import React, { useEffect, useRef, useState } from 'react';
import { TextField, Button, Alert, CircularProgress, Box, Typography, MenuItem, Container, Avatar, CssBaseline } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import authService from '../services/auth.service';
import i18n from '@/i18n';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import LockOutlined from '@mui/icons-material/LockOutlined';

const OtpVerifyPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const email = searchParams.get('email') || undefined;
  const phone = searchParams.get('phone') || undefined;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialSending, setInitialSending] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(60);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verificationMethod, setVerificationMethod] = useState<'email' | 'phone'>(email ? 'email' : 'phone');
  const [emailFallbackRequired, setEmailFallbackRequired] = useState(false);
  const [fallbackEmail, setFallbackEmail] = useState('');
  const [requestEmailLoading, setRequestEmailLoading] = useState(false);
  const locale = String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en';
  const initialSendStartedRef = useRef(false);

  useEffect(() => {
    setCode('');
    setVerificationMethod(email ? 'email' : 'phone');
    setEmailFallbackRequired(false);
    setFallbackEmail('');
    setError('');
    setSuccess('');
    const timer = setInterval(() => setResendCountdown((seconds) => Math.max(0, seconds - 1)), 1000);
    if (!initialSendStartedRef.current) {
      initialSendStartedRef.current = true;
      setInitialSending(true);
      // OTP code was already sent from Register.tsx before navigation to this page.
      setTimeout(() => {
        setResendCountdown(60);
        setInitialSending(false);
      }, 0);
    }
    return () => clearInterval(timer);
  }, [email, phone, locale, t]);

  const handleVerify = async () => {
    if (!code.trim()) {
      setError(t('auth_otp_required'));
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await authService.verifyOTP({
        email: verificationMethod === 'email' ? email : undefined,
        phone: verificationMethod === 'phone' ? phone : undefined,
        code: code.trim(),
      });
      setSuccess(t('auth_otp_verified'));
      const identifier = verificationMethod === 'email' ? email : phone;
      const password = sessionStorage.getItem('otp_verify_password') || '';
      if (identifier && password) {
        await login(identifier, password);
      }
      sessionStorage.removeItem('otp_verify_password');
      setTimeout(() => { navigate('/feed'); }, 1200);
    } catch {
      sessionStorage.removeItem('otp_verify_password');
      setError(t('auth_otp_failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await authService.requestOTP({
        email: verificationMethod === 'email' ? email : undefined,
        phone: verificationMethod === 'phone' ? phone : undefined,
        locale,
      });
      setResendCountdown(60);
      if (result?.requestEmailFallback) setEmailFallbackRequired(true);
      if (result?.smsDeliveryFailed) setError(t('auth_otp_sms_delivery_failed'));
      else if (result?.emailDeliveryFailed) setError(t('auth_otp_email_delivery_failed'));
      else setSuccess(t('auth_otp_resent'));
    } catch (err: any) {
      const retryAfter = Number(err?.response?.data?.retryAfterSeconds);
      if (retryAfter > 0) setResendCountdown(retryAfter);
      setError(err?.response?.data?.message || err?.message || t('auth_otp_resend_failed'));
    } finally {
      setResendLoading(false);
    }
  };

  const handleRequestEmail = async () => {
    const normalizedEmail = fallbackEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError(t('auth_email_invalid'));
      return;
    }
    setRequestEmailLoading(true);
    setError('');
    try {
      await authService.requestPendingEmail({ phone: phone || '', email: normalizedEmail, locale });
      setEmailFallbackRequired(false);
      setVerificationMethod('email');
      setCode('');
      setSuccess(t('auth_otp_email_fallback_sent'));
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || t('auth_email_change_failed'));
    } finally {
      setRequestEmailLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="xs">
      <CssBaseline />
      <Box
        sx={{
          marginTop: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Box sx={{ alignSelf: 'flex-end', mr: 1 }}><LanguageSwitcher /></Box>
        <Avatar sx={{ m: 1, bgcolor: 'secondary.main' }}>
          <LockOutlined />
        </Avatar>
        <Typography component="h1" variant="h5">
          {t('auth_verify_otp')}
        </Typography>

        {error && <Alert severity="error" sx={{ mt: 2, width: '100%' }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mt: 2, width: '100%' }}>{success}</Alert>}

        {email && phone && (
          <TextField select fullWidth label={t('auth_otp_delivery_method')} value={verificationMethod} onChange={(e) => { setVerificationMethod(e.target.value as 'email' | 'phone'); setCode(''); }} sx={{ mb: 2 }}>
            <MenuItem value="email">{t('auth_verify_by_email')}: {email}</MenuItem>
            <MenuItem value="phone">{t('auth_verify_by_sms')}: {phone}</MenuItem>
          </TextField>
        )}
        {verificationMethod === 'email' && email && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_email_sent_to', { email })}</Typography>}
        {verificationMethod === 'phone' && phone && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_sms_sent_to', { phone })}</Typography>}
        {initialSending && <Alert severity="info" sx={{ mt: 2 }}>{t('auth_otp_sending')}</Alert>}
        {emailFallbackRequired && !email && <Box sx={{ mt: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>{t('auth_otp_email_fallback_prompt')}</Typography>
          <TextField fullWidth type="email" label={t('auth_otp_email_fallback_label')} value={fallbackEmail} onChange={(e) => setFallbackEmail(e.target.value)} sx={{ mb: 1 }} />
          <Button fullWidth variant="outlined" onClick={() => void handleRequestEmail()} disabled={requestEmailLoading || !fallbackEmail.trim()}>
            {requestEmailLoading ? <CircularProgress size={20} /> : t('auth_otp_email_fallback_send')}
          </Button>
        </Box>}
        <TextField
          fullWidth
          label={t('auth_otp_code')}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={loading || resendLoading || initialSending}
          inputProps={{ dir: 'ltr', style: { textAlign: 'center', letterSpacing: 8 } }}
          autoFocus
          sx={{ mb: 2 }}
        />
        <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
          <Button
            variant="text"
            onClick={handleResend}
            disabled={loading || initialSending || resendLoading || resendCountdown > 0}
            sx={{ flex: 1 }}
          >
            {initialSending || resendLoading ? <CircularProgress size={20} /> : resendCountdown > 0 ? t('auth_otp_resend_countdown', { seconds: resendCountdown }) : t('auth_otp_resend')}
          </Button>
          <Button
            variant="contained"
            onClick={handleVerify}
            disabled={loading || initialSending || resendLoading || !code.trim()}
            sx={{ flex: 1 }}
          >
            {loading ? <CircularProgress size={20} aria-label={t('auth_otp_verifying')} /> : t('auth_otp_verify_button')}
          </Button>
        </Box>
        <Box sx={{ textAlign: 'center', mt: 3 }}>
          <Button variant="text" component="a" href="/login">
            {t('auth_back_to_login')}
          </Button>
        </Box>
      </Box>
    </Container>
  );
};

export default OtpVerifyPage;
