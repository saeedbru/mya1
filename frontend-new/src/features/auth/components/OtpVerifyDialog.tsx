import React, { useEffect, useState } from 'react';
import { TextField, Button, Alert, CircularProgress, Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { useRTL } from '@/contexts/RTLContext';
import StandardDialog from '@/components/common/StandardDialog';
import authService from '../services/auth.service';

interface OtpVerifyDialogProps {
  open: boolean;
  onClose: () => void;
  phone?: string;
  email?: string;
  onVerified?: () => void;
  onSkip?: () => Promise<void> | void;
}

const OtpVerifyDialog: React.FC<OtpVerifyDialogProps> = ({ open, onClose, phone, email, onVerified, onSkip }) => {
  const { t } = useTranslation();
  const { direction } = useRTL();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [skipLoading, setSkipLoading] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const hasSkipAction = Boolean(onSkip);

  useEffect(() => {
    setCanSkip(false);
    if (!open || !hasSkipAction) return;

    const timer = setTimeout(() => setCanSkip(true), 15000);
    return () => clearTimeout(timer);
  }, [open, hasSkipAction]);

  const handleVerify = async () => {
    if (!code.trim()) {
      setError(t('auth_otp_required'));
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await authService.verifyOTP({ phone, email, code: code.trim() });
      setSuccess(t('auth_otp_verified'));
      onVerified?.();
      setTimeout(() => onClose(), 1200);
    } catch {
      setError(t('auth_otp_failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async () => {
    if (!onSkip) return;
    setSkipLoading(true);
    setError('');
    try {
      await onSkip();
    } catch (err: any) {
      setError(err?.message || t('auth_continue_without_verification_failed'));
    } finally {
      setSkipLoading(false);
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
          {onSkip && canSkip && (
            <Button variant="text" onClick={handleSkip} disabled={loading || skipLoading}>
              {skipLoading ? <CircularProgress size={20} /> : t('auth_continue_without_verification')}
            </Button>
          )}
          <Button variant="contained" onClick={handleVerify} disabled={loading || skipLoading || !code.trim()}>
            {loading ? <CircularProgress size={20} aria-label={t('auth_otp_verifying')} /> : t('auth_otp_verify_button')}
          </Button>
        </>
      }
    >
      <Box component="form" onSubmit={(e) => { e.preventDefault(); handleVerify(); }} sx={{ direction }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
        <TextField
          fullWidth
          label={t('auth_otp_code')}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={loading || skipLoading}
          inputProps={{ dir: 'ltr', style: { textAlign: 'center', letterSpacing: 8 } }}
          autoFocus
        />
        {onSkip && canSkip && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            {t('auth_otp_skip_warning')}
          </Typography>
        )}
      </Box>
    </StandardDialog>
  );
};

export default OtpVerifyDialog;
