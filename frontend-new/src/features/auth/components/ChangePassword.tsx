import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, TextField, Button, Typography, Paper } from '@mui/material';
import authService from '../services/auth.service';

const ChangePassword: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!currentPassword) { setError(t('currentPasswordRequired') || 'Current password required'); return; }
    if (!newPassword || newPassword.length < 6) { setError(t('passwordTooShort') || 'Password must be at least 6 characters'); return; }
    if (newPassword !== confirm) { setError(t('passwordMismatch') || 'Passwords do not match'); return; }
    setSaving(true);
    setError('');
    try {
      await authService.changePassword(currentPassword, newPassword);
      localStorage.removeItem('forcePasswordReset');
      navigate('/home');
    } catch (e: any) {
      setError(e?.message || t('saveFailed') || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
      <Paper sx={{ p: 4, width: 400 }}>
        <Typography variant="h6" mb={2}>{t('changePassword') || 'Change Password'}</Typography>
        <TextField fullWidth type="password" label={t('currentPassword') || 'Current password (one-time)'} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} sx={{ mb: 2 }} />
        <TextField fullWidth type="password" label={t('newPassword') || 'New password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} sx={{ mb: 2 }} />
        <TextField fullWidth type="password" label={t('confirmPassword') || 'Confirm password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} sx={{ mb: 2 }} />
        {error && <Typography color="error" mb={2}>{error}</Typography>}
        <Button fullWidth variant="contained" onClick={submit} disabled={saving}>{t('save') || 'Save'}</Button>
      </Paper>
    </Box>
  );
};

export default ChangePassword;
