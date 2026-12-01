import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Button,
  TextField,
  Typography,
  Container,
  Paper,
  Avatar,
  CssBaseline,
  Alert,
  CircularProgress,
  Grid,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Divider,
} from '@mui/material';
import { Security } from '@mui/icons-material';
import authService from '../services/auth.service';
import { MFAVerifyData } from '../types/auth.types';
import { useTranslation } from 'react-i18next';
import SampleTextField from '@/components/common/SampleTextField';

const mfaVerifySchema = yup.object().shape({
  token: yup.string().length(6, 'Token must be 6 digits').required('Token is required'),
});

const MFASetup: React.FC = () => {
  const [qrCode, setQrCode] = useState<string>('');
  const [secret, setSecret] = useState<string>('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const { t } = useTranslation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MFAVerifyData>({
    resolver: yupResolver(mfaVerifySchema),
  });

  useEffect(() => {
    setupMFA();
  }, []);

  const setupMFA = async () => {
    setIsLoading(true);
    try {
      const data = await authService.setupMFA();
      setQrCode(data.qr_code);
      setSecret(data.secret);
      setBackupCodes(data.backup_codes);
    } catch (err: any) {
      setError(err.message || 'Failed to setup MFA');
    } finally {
      setIsLoading(false);
    }
  };

  const onVerify = async (data: MFAVerifyData) => {
    setError('');
    setIsVerifying(true);

    try {
      await authService.enableMFA(data);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to verify token');
    } finally {
      setIsVerifying(false);
    }
  };

  if (isLoading) {
    return (
      <Container component="main" maxWidth="md">
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (success) {
    return (
      <Container component="main" maxWidth="md">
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
            <Security />
          </Avatar>
          <Typography component="h1" variant="h5">
            {t('auth_mfa_enabled_successfully')}
          </Typography>
          <Alert severity="success" sx={{ mt: 2, width: '100%', maxWidth: 600 }}>
            {t('auth_two_factor_enabled')}
          </Alert>
          <Card sx={{ mt: 3, width: '100%', maxWidth: 600 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                {t('auth_backup_codes')}
              </Typography>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t('auth_save_backup_codes')}
              </Typography>
              <Divider sx={{ my: 2 }} />
              <List>
                {backupCodes.map((code, index) => (
                  <ListItem key={index}>
                    <ListItemText primary={code} />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
          <Button
            variant="contained"
            sx={{ mt: 3 }}
            onClick={() => window.location.href = '/home'}
          >
            {t('auth_continue_to_home')}
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container component="main" maxWidth="md">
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
          <Security />
        </Avatar>
        <Typography component="h1" variant="h5">
          {t('auth_setup_two_factor')}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mt: 2, width: '100%', maxWidth: 600 }}>
            {error}
          </Alert>
        )}

        <Grid container spacing={2} sx={{ mt: 3, maxWidth: 800 }}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                {t('auth_step_1_scan')}
              </Typography>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t('auth_use_authenticator_app')}
              </Typography>
              {qrCode && (
                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
                  <img src={qrCode} alt="QR Code" style={{ maxWidth: '200px' }} />
                </Box>
              )}
              <Typography variant="body2" sx={{ mt: 2 }}>
                <strong>{t('auth_secret_key')}</strong> {secret}
              </Typography>
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                {t('auth_step_2_verify')}
              </Typography>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {t('auth_enter_6_digit_code')}
              </Typography>
              <Box component="form" onSubmit={handleSubmit(onVerify)} sx={{ mt: 2 }}>
                <SampleTextField
                  fullWidth
                  label={t('auth_authentication_code')}
                  sample="123456"
                  {...register('token')}
                  error={!!errors.token}
                  helperText={errors.token?.message}
                  inputProps={{ maxLength: 6 }}
                />
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  sx={{ mt: 2 }}
                  disabled={isVerifying}
                >
                  {isVerifying ? <CircularProgress size={24} /> : t('auth_verify_and_enable')}
                </Button>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default MFASetup;
