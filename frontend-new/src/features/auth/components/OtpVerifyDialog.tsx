import React, { useEffect, useRef, useState } from 'react';
import { TextField, Button, Alert, CircularProgress, Box, Typography, MenuItem } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useRTL } from '@/contexts/RTLContext';
import StandardDialog from '@/components/common/StandardDialog';
import PhoneDisplay from '@/components/common/PhoneDisplay';
import authService from '../services/auth.service';

interface OtpVerifyDialogProps {
  open: boolean;
  onClose: () => void;
  email?: string;
  phone?: string;
  onVerified?: () => void;
  onInitialSend?: (method: 'email' | 'phone') => Promise<any>;
  onResend?: (method: 'email' | 'phone') => Promise<any>;
  onChangeEmail?: (email: string) => Promise<void>;
  onRequestEmail?: (email: string) => Promise<void>;
}

const OtpVerifyDialog: React.FC<OtpVerifyDialogProps> = ({ open, onClose, email, phone, onVerified, onInitialSend, onResend, onChangeEmail, onRequestEmail }) => {
  const { t } = useTranslation();
  const { direction } = useRTL();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialSending, setInitialSending] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(60);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [warning, setWarning] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailFallbackRequired, setEmailFallbackRequired] = useState(false);
  const [fallbackEmail, setFallbackEmail] = useState('');
  const [requestEmailLoading, setRequestEmailLoading] = useState(false);
  const [newEmail, setNewEmail] = useState(email || '');
  const [verificationMethod, setVerificationMethod] = useState<'email' | 'phone'>(email ? 'email' : 'phone');
  const initialSendStarted = useRef(false);
  const initialSendRef = useRef(onInitialSend);
  initialSendRef.current = onInitialSend;
  useEffect(() => {
    if (!open) {
      initialSendStarted.current = false;
      setInitialSending(false);
      return;
    }
    setResendCountdown(0);
    setCode('');
    setNewEmail(email || '');
    setVerificationMethod(email ? 'email' : 'phone');
    setEditingEmail(false);
    setEmailFallbackRequired(false);
    setFallbackEmail('');
    setError('');
    setSuccess('');
    setWarning('');
    const timer = setInterval(() => setResendCountdown((seconds) => Math.max(0, seconds - 1)), 1000);
    const method = email ? 'email' : 'phone';
    if (!initialSendStarted.current && initialSendRef.current) {
      initialSendStarted.current = true;
      setInitialSending(true);
      void initialSendRef.current(method).then((result) => {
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
        else setSuccess(t('auth_otp_sent'));
      }).catch((err: any) => {
        setError(err?.response?.data?.message || err?.message || t('auth_otp_resend_failed'));
      }).finally(() => setInitialSending(false));
    }
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- email/phone are stable props for this session
  }, [open, t]);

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
      await authService.verifyOTP({ email: verificationMethod === 'email' ? email : undefined, phone: verificationMethod === 'phone' ? phone : undefined, code: code.trim() });
      setSuccess(t('auth_otp_verified'));
      setTimeout(() => { onVerified?.(); onClose(); }, 1200);
    } catch {
      setError(t('auth_otp_failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!onResend) return;
    setResendLoading(true);
    setError('');
    setSuccess('');
    setWarning('');
    try {
      const result = await onResend(verificationMethod);
      if (result?.requestEmailFallback) setEmailFallbackRequired(true);
      setResendCountdown(60);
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
    if (!onRequestEmail) return;
    setRequestEmailLoading(true);
    setError('');
    try {
      await onRequestEmail(normalizedEmail);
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

  const handleChangeEmail = async () => {
    const normalizedEmail = newEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError(t('auth_email_invalid'));
      return;
    }
    if (!onChangeEmail) return;
    setResendLoading(true);
    setError('');
    try {
      await onChangeEmail(normalizedEmail);
      setEditingEmail(false);
      setCode('');
      setResendCountdown(60);
      setSuccess(t('auth_otp_email_changed'));
    } catch (err: any) {
      setError(t('auth_email_change_failed'));
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <StandardDialog
      open={open}
      onClose={onClose}
      title={t('auth_verify_otp')}
      size="xs"
      actions={
        <>
          {onChangeEmail && <Button variant="text" onClick={() => editingEmail ? void handleChangeEmail() : setEditingEmail(true)} disabled={loading || resendLoading}>{editingEmail ? t('auth_update_email') : t('auth_change_email')}</Button>}
          {onResend && (
            <Button variant="text" onClick={handleResend} disabled={loading || initialSending || resendLoading || resendCountdown > 0}>
              {initialSending || resendLoading ? <CircularProgress size={20} /> : resendCountdown > 0 ? t('auth_otp_resend_countdown', { seconds: resendCountdown }) : t('auth_otp_resend')}
            </Button>
          )}
          <Button variant="contained" onClick={handleVerify} disabled={loading || initialSending || resendLoading || !code.trim()}>
            {loading ? <CircularProgress size={20} aria-label={t('auth_otp_verifying')} /> : t('auth_otp_verify_button')}
          </Button>
        </>
      }
    >
      <Box component="form" onSubmit={(e) => { e.preventDefault(); handleVerify(); }} sx={{ direction }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
        {warning && <Alert severity="warning" sx={{ mb: 2 }}>{warning}</Alert>}
        {email && phone && <TextField select fullWidth label={t('auth_otp_delivery_method')} value={verificationMethod} onChange={(e) => { setVerificationMethod(e.target.value as 'email' | 'phone'); setCode(''); }} sx={{ mb: 2 }}>
          <MenuItem value="email">{t('auth_verify_by_email')}: {email}</MenuItem>
          <MenuItem value="phone">{t('auth_verify_by_sms')}: <PhoneDisplay phone={phone} variant="inherit" /></MenuItem>
        </TextField>}
        {verificationMethod === 'email' && email && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_email_sent_to', { email })}</Typography>}
        {verificationMethod === 'phone' && phone && <Typography variant="body2" sx={{ mb: 2, textAlign: 'center' }}>{t('auth_otp_sms_sent_to_prefix')} <PhoneDisplay phone={phone} variant="inherit" />{t('auth_otp_sms_sent_to_suffix')}</Typography>}
        {initialSending && <Alert severity="info" sx={{ mb: 2 }}>{t('auth_otp_sending')}</Alert>}
        {emailFallbackRequired && !email && <Box sx={{ mb: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>{t('auth_otp_email_fallback_prompt')}</Typography>
          <TextField fullWidth type="email" label={t('auth_otp_email_fallback_label')} value={fallbackEmail} onChange={(e) => setFallbackEmail(e.target.value)} sx={{ mb: 1 }} />
          <Button fullWidth variant="outlined" onClick={() => void handleRequestEmail()} disabled={requestEmailLoading || !fallbackEmail.trim()}>
            {requestEmailLoading ? <CircularProgress size={20} /> : t('auth_otp_email_fallback_send')}
          </Button>
        </Box>}
        {editingEmail && <TextField fullWidth type="email" label={t('auth_email_address')} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} sx={{ mb: 2 }} />}
        <TextField
          fullWidth
          label={t('auth_otp_code')}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={loading || resendLoading || initialSending}
          inputProps={{ dir: 'ltr', style: { textAlign: 'center', letterSpacing: 8 } }}
          autoFocus
        />
      </Box>
    </StandardDialog>
  );
};

export default OtpVerifyDialog;
