import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Button,
  TextField,
  Typography,
  Container, Avatar,
  CssBaseline,
  FormControlLabel,
  Checkbox,
  Link,
  Grid,
  Alert,
  CircularProgress,
  Divider,
} from '@mui/material';
import { LockOutlined, VisibilityRounded } from '@mui/icons-material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoginFormData } from '../types/auth.types';
import { useTranslation } from 'react-i18next';
import Captcha from './Captcha';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';

const loginSchema = yup.object().shape({
  // Backend accepts email, username, or phone — not email-only
  email: yup
    .string()
    .trim()
    .required('Email, username or phone is required')
    .min(3, 'Identifier is too short'),
  password: yup
    .string()
    .min(6, 'Password must be at least 6 characters')
    .required('Password is required'),
  rememberMe: yup.boolean(),
  captchaId: import.meta.env.DEV ? yup.string().optional() : yup.string().required('CAPTCHA is required'),
  captchaCode: import.meta.env.DEV ? yup.string().optional() : yup.string().required('CAPTCHA code is required'),
});

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login, isAuthenticated, loginAsGuest } = useAuth();
  const { t } = useTranslation();
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [captchaError, setCaptchaError] = useState<string>('');

  React.useEffect(() => {
    if (isAuthenticated && !localStorage.getItem('forcePasswordReset')) {
      navigate('/feed');
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<LoginFormData>({
    resolver: yupResolver(loginSchema),
  });

  const handleCaptchaChange = (id: string, code: string) => {
    setValue('captchaId', id);
    setValue('captchaCode', code);
    setCaptchaError('');
  };

  const onSubmit = async (data: LoginFormData) => {
    setError('');
    setIsLoading(true);
    setCaptchaError('');

    try {
      await login(data.email, data.password, data.rememberMe, data.captchaId, data.captchaCode);
    } catch (err: any) {
      const message =
        err?.message ||
        err?.response?.data?.message ||
        'LoginRounded failed. Please try again.';
      setError(message);
      if (err?.response?.data?.error === 'INVALID_CAPTCHA') {
        setCaptchaError(message);
      }
    } finally {
      setIsLoading(false);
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
          {t('auth_sign_in')}
        </Typography>

        {error && !captchaError && (
          <Alert severity="error" sx={{ mt: 2, width: '100%' }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 1 }} noValidate>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label={t('auth_email_username_mobile')}
            autoComplete="username"
            autoFocus
            {...register('email')}
            error={!!errors.email}
            helperText={errors.email?.message || t('auth_login_phone_format_hint')}
          />
          <TextField
            margin="normal"
            required
            fullWidth
            label={t('auth_password')}
            type="password"
            id="password"
            autoComplete="current-password"
            {...register('password')}
            error={!!errors.password}
            helperText={errors.password?.message}
          />
          <FormControlLabel
            control={<Checkbox color="primary" />}
            label={t('auth_remember_me')}
            {...register('rememberMe')}
          />
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
            <Captcha
              onChange={handleCaptchaChange}
              error={captchaError || errors.captchaCode?.message}
            />
          </Box>
          <input type="hidden" {...register('captchaId')} />
          <input type="hidden" {...register('captchaCode')} />
          {errors.captchaCode && !captchaError && (
            <Typography variant="caption" color="error" sx={{ display: 'block', textAlign: 'center', mt: 1 }}>
              {errors.captchaCode.message}
            </Typography>
          )}
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            disabled={isLoading}
          >
            {isLoading ? <CircularProgress size={24} /> : t('auth_sign_in')}
          </Button>

          <Divider sx={{ my: 2, '&::before, &::after': { borderColor: 'divider' } }}>
            <Typography variant="caption" color="text.secondary">
              {t('auth_or')}
            </Typography>
          </Divider>

          <Button
            fullWidth
            variant="outlined"
            sx={{ mt: 1, mb: 2 }}
            startIcon={<VisibilityRounded />}
            onClick={() => loginAsGuest()}
          >
            {t('auth_continue_as_guest')}
          </Button>

          <Grid container>
            <Grid item xs>
              <Link component={RouterLink} to="/forgot-password" variant="body2">
                {t('auth_forgot_password')}
              </Link>
            </Grid>
            <Grid item>
              <Link component={RouterLink} to="/register" variant="body2">
                {t('auth_dont_have_account')}
              </Link>
            </Grid>
          </Grid>
        </Box>
        </Box>
      </Container>
    );
};

export default Login;

