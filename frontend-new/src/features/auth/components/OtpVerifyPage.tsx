import React, { useEffect, useRef, useState } from 'react';
import { TextField, Button, Alert, CircularProgress, Box, Typography, MenuItem, Container, Avatar, CssBaseline } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import authService from '../services/auth.service';
import i18n from '@/i18n';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';
import PhoneDisplay from '@/components/common/PhoneDisplay';
import LockOutlined from '@mui/icons-material/LockOutlined';

const OtpVerifyPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { loginWithTokens } = useAuth();

  const email = searchParams.get('email') || undefined;
  const phone = searchParams.get('phone') || undefined;
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialSending, setInitialSending] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(60);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [warning, setWarning] = useState('');
  const [verificationMethod, setVerificationMethod] = useState<'email' | 'phone'>(email ? 'email' : 'phone');
  const [emailFallbackRequired, setEmailFallbackRequired] = useState(false);
  const [fallbackEmail, setFallbackEmail] = useState('');
  const [requestEmailLoading, setRequestEmailLoading] = useState(false);
  const locale = String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en';
  const initialSendStartedRef = useRef(false);
  const initialDeliveryShownRef = useRef(false);

  useEffect(() => {
    setCode('');
    setVerificationMethod(email ? 'email' : 'phone');
    setEmailFallbackRequired(false);
    setFallbackEmail('');
    setError('');
    setSuccess('');
    setWarning('');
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
    if (!initialDeliveryShownRef.current) {
      initialDeliveryShownRef.current = true;
      const state = location.state as { delivery?: { email?: boolean; phone?: boolean }; smsDeliveryFailed?: boolean; emailDeliveryFailed?: boolean } | null;
      if (state && (state.delivery || state.smsDeliveryFailed !== undefined || state.emailDeliveryFailed !== undefined)) {
        const smsFailed = state.smsDeliveryFailed === true;
        const emailFailed = state.emailDeliveryFailed === true;
        const smsSent = state.delivery?.phone === true;
        const emailSent = state.delivery?.email === true;
        if (smsFailed && emailFailed) setError(t('auth_otp_delivery_failed_both'));
        else if (smsFailed && emailSent) setWarning(t('auth_otp_sms_failed_email_sent'));
        else if (emailFailed && smsSent) setWarning(t('auth_otp_email_failed_sms_sent'));
        else if (smsFailed) setError(t('auth_otp_sms_delivery_failed'));
        else if (emailFailed) setError(t('auth_otp_email_delivery_failed'));
        else if (emailSent && smsSent) setSuccess(t('auth_otp_sent_to_both'));
        else if (emailSent && email) setSuccess(t('auth_otp_email_sent_to', { email }));
        else if (smsSent && phone) setSuccess(t('auth_otp_sms_sent_to', { phone }));
        else setSuccess(t('auth_otp_sent'));
      }
    }
    return () => clearInterval(timer);
  }, [email, phone, locale, t, location.state]);

  const handleVerify = async () => {
    if (!code.trim()) {
      setError(t('auth_otp_required'));
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    setWarning('');
    try {
      const response = await authService.verifyOTP({
        email: verificationMethod === 'email' ? email : undefined,
        phone: verificationMethod === 'phone' ? phone : undefined,
        code: code.trim(),
      });
      // Backend returns tokens directly after successful OTP verification
      if (response?.access_token || response?.accessToken) {
        await loginWithTokens(response);
      }
      setSuccess(t('auth_otp_verified'));
      setTimeout(() => { navigate('/feed'); }, 1200);
    } catch {
      setError(t('auth_otp_failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    setError('');
    setSuccess('');
    setWarning('');
    try {
      const result = await authService.requestOTP({
        email: verificationMethod === 'email' ? email : undefined,
        phone: verificationMethod === 'phone' ? phone : undefined,
        locale,
      });
      setResendCountdown(60);
      if (result?.requestEmailFallback) setEmailFallbackRequired(true);
      const smsFailed = result?.smsDeliveryFailed === true;
      const emailFailed = result?.emailDeliveryFailed === true;
      const smsSent = result?.delivery?.phone === true;
      const emailSent = result?.delivery?.email === true;
      if (smsFailed && emailFailed) setError(t('auth_otp_delivery_failed_both'));
      else if (smsFailed && emailSent) setWarning(t('auth_otp_sms_failed_email_sent'));
      else if (emailFailed && smsSent) setWarning(t('auth_otp_email_failed_sms_sent'));
      else if (smsFailed) setError(t('auth_otp_sms_delivery_failed'));
      else if (emailFailed) setError(t('auth_otp_email_delivery_failed'));
      else if (emailSent && smsSent) setSuccess(t('auth_otp_sent_to_both'));
      else if (emailSent && email) setSuccess(t('auth_otp_email_sent_to', { email }));
      else if (smsSent && phone) setSuccess(t('auth_otp_sms_sent_to', { phone }));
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
        {warning && <Alert severity="warning" sx={{ mt: 2, width: '100%' }}>{warning}</Alert>}

        {email && phone && (
          <TextField select fullWidth label={t('auth_otp_delivery_method')} value={verificationMethod} onChange={(e) => { setVerificationMethod(e.target.value as 'email' | 'phone'); setCode(''); }} sx={{ mb: 2 }}>
            <MenuItem value="email">{t('auth_verify_by_email')}: {email}</MenuItem>
            <MenuItem value="phone">{t('auth_verify_by_sms')}: <PhoneDisplay phone={phone} variant="inherit" /></MenuItem>
          </TextField>
        )}
        {verificationMethod === 'email' && email && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_email_sent_to', { email })}</Typography>}
        {verificationMethod === 'phone' && phone && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_sms_sent_to_prefix')} <PhoneDisplay phone={phone} variant="inherit" />{t('auth_otp_sms_sent_to_suffix')}</Typography>}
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
