import React, { useState } from 'react';
import { TextField, Button, Alert, CircularProgress, Box } from '@mui/material';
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
}

const OtpVerifyDialog: React.FC<OtpVerifyDialogProps> = ({ open, onClose, phone, email, onVerified }) => {
  const { t } = useTranslation();
  const { direction } = useRTL();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleVerify = async () => {
    if (!code.trim()) {
      setError(t('auth_otp_required') || 'Code is required');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await authService.verifyOTP({ phone, email, code: code.trim() });
      setSuccess(t('auth_otp_verified') || 'Verified successfully');
      onVerified?.();
      setTimeout(() => onClose(), 1200);
    } catch (err: any) {
      setError(err?.message || t('auth_otp_failed') || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <StandardDialog
      open={open}
      onClose={onClose}
      title={t('auth_verify_otp') || 'Verify Code'}
      size="xs"
      actions={
        <Button variant="contained" onClick={handleVerify} disabled={loading || !code.trim()}>
          {loading ? <CircularProgress size={20} /> : (t('auth_verify') || 'Verify')}
        </Button>
      }
    >
      <Box component="form" onSubmit={(e) => { e.preventDefault(); handleVerify(); }} sx={{ direction }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
        <TextField
          fullWidth
          label={t('auth_otp_code') || 'Verification Code'}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          disabled={loading}
          inputProps={{ dir: 'ltr', style: { textAlign: 'center', letterSpacing: 8 } }}
          autoFocus
        />
      </Box>
    </StandardDialog>
  );
};

export default OtpVerifyDialog;
