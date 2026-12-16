import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Button,
  TextField,
  Typography,
  Container,
  Avatar,
  CssBaseline,
  Link,
  Alert,
  CircularProgress,
} from '@mui/material';
import { LockReset } from '@mui/icons-material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import authService from '../services/auth.service';
import { useTranslation } from 'react-i18next';
import Captcha from './Captcha';
import SampleTextField from '@/components/common/SampleTextField';

const requestSchema = yup.object().shape({
  email: yup.string().email('Invalid email').optional(),
  phone: yup.string().optional(),
  captchaId: import.meta.env.DEV ? yup.string().optional() : yup.string().required('CAPTCHA is required'),
  captchaCode: import.meta.env.DEV ? yup.string().optional() : yup.string().required('CAPTCHA code is required'),
});

const resetSchema = yup.object().shape({
  otp: yup.string().required('Code is required'),
  password: yup.string().min(6, 'Password must be at least 6 characters').required('Password is required'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords must match')
    .required('Confirm password is required'),
});

type RequestForm = { email?: string; phone?: string; captchaId?: string; captchaCode?: string };
type ResetForm = { otp: string; password: string; confirmPassword: string };

const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [captchaError, setCaptchaError] = useState<string>('');
  const [, setIdentifier] = useState<{ email?: string; phone?: string }>({});

  const requestForm = useForm<RequestForm>({
    resolver: yupResolver(requestSchema),
  });
  const resetForm = useForm<ResetForm>({
    resolver: yupResolver(resetSchema),
    defaultValues: { otp: '', password: '', confirmPassword: '' },
  });

  const handleCaptchaChange = (id: string, code: string) => {
    requestForm.setValue('captchaId', id);
    requestForm.setValue('captchaCode', code);
    setCaptchaError('');
  };

  const onRequest = async (data: RequestForm) => {
    setError('');
    setCaptchaError('');
    const email = String(data.email || '').trim();
    const phone = String(data.phone || '').trim();
    if (!email && !phone) {
      setError(t('auth_email_or_phone_required'));
      return;
    }
    const isIranian = phone.startsWith('+98');
    if (phone && !isIranian && !email) {
      setError(t('auth_email_required_for_non_iranian'));
      return;
    }
    setIsLoading(true);
    try {
      await authService.forgotPassword(email || undefined, data.captchaId, data.captchaCode, phone || undefined, String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en');
      setIdentifier({ email: email || undefined, phone: phone || undefined });
      setStep('reset');
    } catch (err: any) {
      const message = err.message || 'Failed to send reset code. Please try again.';
      setError(message);
      if (err?.response?.data?.error === 'INVALID_CAPTCHA') {
        setCaptchaError(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const onReset = async (data: ResetForm) => {
    setError('');
    setIsLoading(true);
    try {
      await authService.resetPassword(data.otp, data.password);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <Container component="main" maxWidth="xs">
        <CssBaseline />
        <Box
          sx={{
            marginTop: 8,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Avatar sx={{ m: 1, bgcolor: 'success.main' }}>
            <LockReset />
          </Avatar>
          <Typography component="h1" variant="h5">
            {t('auth_reset_code_sent')}
          </Typography>
          <Alert severity="success" sx={{ mt: 2, width: '100%' }}>
            {t('auth_password_reset_success')}
          </Alert>
          <Button
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            onClick={() => navigate('/login')}
          >
            {t('auth_back_to_login')}
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container component="main" maxWidth="xs">
      <CssBaseline />
      <Box
        sx={{
          marginTop: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Avatar sx={{ m: 1, bgcolor: 'secondary.main' }}>
          <LockReset />
        </Avatar>
        <Typography component="h1" variant="h5">
          {t('forgot_password')}
        </Typography>

        {error && !captchaError && (
          <Alert severity="error" sx={{ mt: 2, width: '100%' }}>
            {error}
          </Alert>
        )}

        {step === 'request' ? (
          <Box component="form" onSubmit={requestForm.handleSubmit(onRequest)} sx={{ mt: 1 }}>
            <TextField
              margin="normal"
              fullWidth
              id="email"
              label={t('auth_email_address')}
              autoComplete="email"
              autoFocus
              {...requestForm.register('email')}
              error={!!requestForm.formState.errors.email}
              helperText={requestForm.formState.errors.email?.message}
            />
            <SampleTextField
              margin="normal"
              fullWidth
              id="phone"
              label={t('auth_mobile_number')}
              autoComplete="tel"
              sample="+98 912 345 6789"
              {...requestForm.register('phone')}
              error={!!requestForm.formState.errors.phone}
              helperText={requestForm.formState.errors.phone?.message}
            />
            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
              <Captcha
                onChange={handleCaptchaChange}
                error={captchaError || requestForm.formState.errors.captchaCode?.message}
              />
            </Box>
            <input type="hidden" {...requestForm.register('captchaId')} />
            <input type="hidden" {...requestForm.register('captchaCode')} />
            {requestForm.formState.errors.captchaCode && !captchaError && (
              <Typography variant="caption" color="error" sx={{ display: 'block', textAlign: 'center', mt: 1 }}>
                {requestForm.formState.errors.captchaCode.message}
              </Typography>
            )}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2 }}
              disabled={isLoading}
            >
              {isLoading ? <CircularProgress size={24} /> : t('auth_send_reset_code')}
            </Button>
            <Link component={RouterLink} to="/login" variant="body2">
              {t('auth_back_to_login')}
            </Link>
          </Box>
        ) : (
          <Box component="form" onSubmit={resetForm.handleSubmit(onReset)} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 1 }}>
              {t('auth_reset_code_sent_desc')}
            </Typography>
            <SampleTextField
              margin="normal"
              required
              fullWidth
              id="otp"
              label={t('auth_otp_code')}
              sample="123456"
              inputProps={{ inputMode: 'numeric', maxLength: 6, autoComplete: 'one-time-code' }}
              autoFocus
              {...resetForm.register('otp')}
              error={!!resetForm.formState.errors.otp}
              helperText={resetForm.formState.errors.otp?.message}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              id="password"
              label={t('auth_new_password')}
              type="password"
              autoComplete="new-password"
              {...resetForm.register('password')}
              error={!!resetForm.formState.errors.password}
              helperText={resetForm.formState.errors.password?.message}
            />
            <TextField
              margin="normal"
              required
              fullWidth
              id="confirmPassword"
              label={t('auth_confirm_password')}
              type="password"
              autoComplete="new-password"
              {...resetForm.register('confirmPassword')}
              error={!!resetForm.formState.errors.confirmPassword}
              helperText={resetForm.formState.errors.confirmPassword?.message}
            />
            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2 }}
              disabled={isLoading}
            >
              {isLoading ? <CircularProgress size={24} /> : t('auth_reset_password')}
            </Button>
            <Link component={RouterLink} to="/login" variant="body2">
              {t('auth_back_to_login')}
            </Link>
          </Box>
        )}
      </Box>
    </Container>
  );
};

export default ForgotPassword;