import React, { useState, useEffect, useRef } from 'react';
import { useThemeMode } from '@/contexts/ThemeModeContext';
import {
  Box,
  Container,
  Paper,
  Typography,
  Tabs,
  Tab,
  Switch,
  FormControlLabel,
  Divider,
  CircularProgress,
  Alert,
  Button,
  Grid,
  TextField,
  MenuItem,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Security as SecurityIcon,
  AccountCircleRounded as AccountIcon,
  DeleteRounded as DeleteRoundedIcon,
  AdminPanelSettings as AdminPanelSettingsIcon,
  CloudUploadRounded as CloudUploadRoundedIcon,
  Upload as UploadIcon,
} from '@mui/icons-material';
import userService from '../services/user.service';
import { useUserStore } from '../store/user.store';
import ErrorBoundary from '../../home/components/ErrorBoundary';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import settingsService from '../../settings/services/settings.service';
import { setSiteLogoCache } from '@/hooks/useSiteLogo';
import adminService, {  } from '../../admin/services/admin.service';
import AdsManager from '../../admin/components/AdsManager';
import SlideshowManager from '../../admin/components/SlideshowManager';
import { API_BASE_URL, apiFetch } from '@/utils/api';
import { projectDomains } from '@/constants/projectDomains';
import { isPushSupported, subscribeToPushNotifications, unsubscribeFromPushNotifications, getCurrentPushSubscription } from '@/utils/push';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`settings-tabpanel-${index}`}
      aria-labelledby={`settings-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ py: { xs: 2, sm: 3 } }}>{children}</Box>}
    </div>
  );
}

const Settings: React.FC = () => {
  const { settings, setSettings } = useUserStore();
  const { setMode } = useThemeMode();
  const { user, logout, isGuest } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const [tabValue, setTabValue] = useState(() => {
    const saved = sessionStorage.getItem('settings-active-tab');
    return saved ? Number(saved) : 0;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');

  const [localSettings, setLocalSettings] = useState(settings ?? undefined);
  const [savedSettings, setSavedSettings] = useState(settings ?? undefined);
  const [targetingDomains, setTargetingDomains] = useState<string[]>([]);
  const [targetingRoles, setTargetingRoles] = useState<string>('');
  const [targetingLoading, setTargetingLoading] = useState(false);
  const [targetingSaving, setTargetingSaving] = useState(false);
  const [targetingMsg, setTargetingMsg] = useState('');
  const [languageChanged, setLanguageChanged] = useState(false);

  const [_usersCount, setUsersCount] = useState(0);
  const [adsCount, setAdsCount] = useState(0);
  const [slideshowsCount, setSlideshowsCount] = useState(0);
  const [adsDialogOpen, setAdsDialogOpen] = useState(false);
  const [slideshowDialogOpen, setSlideshowDialogOpen] = useState(false);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoLoading, setLogoLoading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const [currentLogo, setCurrentLogo] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [disableConfirmOpen, setDisableConfirmOpen] = useState(false);
  const [disableLoading, setDisableLoading] = useState(false);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    loadSettings();
    if (isAdmin) {
      loadAdminCounts();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    const checkPushStatus = async () => {
      const supported = isPushSupported();
      setPushSupported(supported);
      if (supported) {
        const subscription = await getCurrentPushSubscription();
        setPushSubscribed(!!subscription);
      }
    };
    checkPushStatus();
  }, []);

  useEffect(() => {
    sessionStorage.setItem('settings-active-tab', String(tabValue));
  }, [tabValue]);

  const isEqual = (a: any, b: any): boolean => {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a !== typeof b) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!isEqual(a[i], b[i])) return false;
      }
      return true;
    }
    if (typeof a === 'object') {
      const keysA = Object.keys(a);
      const keysB = Object.keys(b);
      if (keysA.length !== keysB.length) return false;
      for (const key of keysA) {
        if (!Object.prototype.hasOwnProperty.call(b, key) || !isEqual(a[key], b[key])) {
          return false;
        }
      }
      return true;
    }
    return false;
  };

  useEffect(() => {
    let mounted = true;
    const loadTargetingProfile = async () => {
      setTargetingLoading(true);
      try {
        const res = await apiFetch(`${API_BASE_URL}/api/v1/ads/targeting-profile`);
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        setTargetingDomains(Array.isArray(data?.domains) ? data.domains : []);
        setTargetingRoles(Array.isArray(data?.roles) ? data.roles.join(', ') : '');
      } catch {
        // ignore
      } finally {
        if (mounted) setTargetingLoading(false);
      }
    };
    void loadTargetingProfile();
    return () => { mounted = false; };
  }, []);

  const handleSaveTargetingProfile = async () => {
    setTargetingSaving(true);
    setTargetingMsg('');
    try {
      const roles = targetingRoles.split(',').map((v) => v.trim()).filter(Boolean);
      const res = await apiFetch(`${API_BASE_URL}/api/v1/ads/targeting-profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domains: targetingDomains, roles }),
      });
      if (!res.ok) throw new Error('save failed');
      setTargetingMsg(t('ad_targeting_profile_saved') || 'Saved');
    } catch {
      setTargetingMsg(t('ad_targeting_profile_save_failed') || 'Save failed');
    } finally {
      setTargetingSaving(false);
    }
  };

  const isDirty = !isEqual(localSettings, savedSettings);

  const handleGeneralChange = (field: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = (event.target as HTMLInputElement).checked !== undefined
      ? (event.target as HTMLInputElement).checked
      : event.target.value;

    setLocalSettings((prev: any) => {
      if (field === 'theme') {
        setMode(value as 'light' | 'dark' | 'auto');
        return { ...(prev || {}), theme: value };
      }
      if (field === 'language') {
        setLanguageChanged(true);
        i18n.changeLanguage(value as string);
        return { ...(prev || {}), language: value };
      }

      if (field === 'loginNotifications') {
        return {
          ...(prev || {}),
          security: {
            ...(prev?.security || {}),
            loginNotifications: value,
          },
        };
      }

      return { ...(prev || {}), [field]: value };
    });
  };

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const data = await userService.getSettings();
      const settingsData = data && typeof data === 'object' && !Array.isArray(data) ? data : null;
      if (settingsData) {
        const normalizedSettings = {
          ...settingsData,
          privacy: {
            profileVisibility: 'public',
            showEmail: true,
            showPhone: true,
            showLocation: false,
            allowMessages: 'everyone',
            showOnlineStatus: true,
            ...(settingsData.privacy || {}),
          },
        };
        setSettings(normalizedSettings);
        setLocalSettings(normalizedSettings);
        setSavedSettings(normalizedSettings);
        setLanguageChanged(false);
      } else {
        throw new Error('Invalid settings response');
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404 || status === 401 || status === 403) {
        const defaultSettings: any = {
          language: 'en',
          timezone: 'UTC',
          dateFormat: 'MM/dd/yyyy',
          timeFormat: '24h',
          theme: 'auto',
          notifications: {
            email: {
              projectUpdates: true,
              activityReminders: true,
              mentions: true,
              comments: true,
              systemAlerts: true,
            },
            push: {
              projectUpdates: true,
              activityReminders: true,
              mentions: true,
              comments: true,
              systemAlerts: true,
            },
      sms: {
        projectUpdates: true,
        activityReminders: true,
        mentions: false,
        comments: false,
        systemAlerts: true,
      },
          },
          privacy: {
            profileVisibility: 'public',
            showEmail: true,
            showPhone: true,
            showLocation: false,
            allowMessages: 'everyone',
            showOnlineStatus: true,
          },
          security: {
            twoFactorEnabled: false,
            loginNotifications: true,
            sessionTimeout: 30,
            activeSessions: [],
          },
        };
        setSettings(defaultSettings);
        setLocalSettings(defaultSettings);
        setSavedSettings(defaultSettings);
        setLanguageChanged(false);
      } else {
        setError(err.message || 'Failed to load settings');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handlePushSubscribe = async () => {
    setPushLoading(true);
    setPushError(null);
    try {
      await subscribeToPushNotifications();
      setPushSubscribed(true);
    } catch (err: any) {
      setPushError(err.message || 'push_subscribe_failed');
    } finally {
      setPushLoading(false);
    }
  };

  const handlePushUnsubscribe = async () => {
    setPushLoading(true);
    setPushError(null);
    try {
      await unsubscribeFromPushNotifications();
      setPushSubscribed(false);
    } catch (err: any) {
      setPushError(err.message || 'push_unsubscribe_failed');
    } finally {
      setPushLoading(false);
    }
  };

  const handleDisableAccount = async () => {
    setDisableLoading(true);
    setError('');
    try {
      await userService.disableAccount();
      setDisableConfirmOpen(false);
      setTimeout(() => {
        logout();
        navigate('/login');
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to disable account');
    } finally {
      setDisableLoading(false);
    }
  };

  const loadAdminCounts = async () => {
    try {
      const [usersData, adsData, slideshowData] = await Promise.all([
        adminService.getUsers(),
        adminService.getAds(),
        adminService.getSlideshow(),
      ]);
      setUsersCount(usersData.pagination.total);
      setAdsCount(Array.isArray(adsData) ? adsData.length : 0);
      setSlideshowsCount(Array.isArray(slideshowData) ? slideshowData.length : 0);
    } catch (err) {
      console.error('Failed to load admin counts:', err);
    }
  };

  const _loadLogo = async () => {
    try {
      const data = await settingsService.getSystemLogo();
      if (data?.logo) {
        setCurrentLogo(data.logo);
      }
    } catch (err) {
      console.error('Failed to load logo:', err);
    }
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoError(null);
    setLogoSuccess(null);
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleLogoUpload = async () => {
    if (!logoFile) return;
    setLogoLoading(true);
    setLogoError(null);
    setLogoSuccess(null);
    try {
      const result = await settingsService.uploadLogo(logoFile);
      setCurrentLogo(result.logo);
      setSiteLogoCache(result.logo ?? null);
      setLogoSuccess('Logo updated successfully');
      setLogoFile(null);
      setLogoPreview(null);
      if (logoInputRef.current) {
        logoInputRef.current.value = '';
      }
      setTimeout(() => setLogoSuccess(null), 3000);
    } catch (err: any) {
      setLogoError(err.message || 'Failed to upload logo');
    } finally {
      setLogoLoading(false);
    }
  };

  const handleRemoveLogo = async () => {
    setLogoLoading(true);
    setLogoError(null);
    setLogoSuccess(null);
    try {
      await settingsService.deleteSystemLogo();
      setCurrentLogo(null);
      setSiteLogoCache(null);
      setLogoSuccess('Logo removed successfully');
      setTimeout(() => setLogoSuccess(null), 3000);
    } catch (err: any) {
      setLogoError(err.message || 'Failed to remove logo');
    } finally {
      setLogoLoading(false);
    }
  };

  const handleSave = async () => {
    setError('');
    setSuccess(false);
    setIsLoading(true);

    try {
      const updated = await userService.updateSettings(localSettings);
      setSettings(updated);
      setSavedSettings(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404) {
        setSettings(localSettings as any);
        setSavedSettings(localSettings as any);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(err.message || 'Failed to update settings');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setLocalSettings(savedSettings);
    setError('');
  };

  const handleNotificationChange = (category: 'email' | 'push' | 'inApp', field: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSettings((prev: any) => ({
      ...(prev || {}),
      notifications: {
        ...(prev?.notifications || {}),
        [category]: {
          ...((prev?.notifications?.[category]) || {}),
          [field]: event.target.checked,
        },
      },
    }));
  };

  const handlePrivacyChange = (field: string) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSettings((prev: any) => ({
      ...(prev || {}),
      privacy: {
        ...(prev?.privacy || {}),
        [field]: event.target.checked,
      },
    }));
  };

  const handleProfileVisibilityChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSettings((prev: any) => ({
      ...(prev || {}),
      privacy: {
        ...(prev?.privacy || {}),
        profileVisibility: event.target.checked ? 'public' : 'private',
      },
    }));
  };

  if (isLoading && !settings) {
    return (
      <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: { xs: 6, sm: 8 } }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  return (
    <ErrorBoundary>
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3, md: 4 } }}>
        <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }} gutterBottom>
          {t('settings')}
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {t('settings_saved_successfully')}
          </Alert>
        )}

        <Paper>
          <Box sx={{ borderBottom: 1, borderColor: 'divider', overflowX: 'auto' }}>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => setTabValue(newValue)}
              aria-label="t('settings_tabs')"
              variant="scrollable"
              allowScrollButtonsMobile
            >
              {!isGuest && <Tab icon={<NotificationsIcon />} label={t('settings_tab_notifications')} />}
              {!isGuest && <Tab icon={<SecurityIcon />} label={t('settings_tab_security')} />}
              <Tab icon={<AccountIcon />} label={t('settings_tab_account')} />
              {isAdmin && (
                <Tab icon={<AdminPanelSettingsIcon />} label={t('admin_dashboard')} />
              )}
            </Tabs>
          </Box>

          <Divider />

          {/* Notifications Tab */}
          {!isGuest && (
            <TabPanel value={tabValue} index={0}>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: { xs: 3, md: 4 } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6" gutterBottom>
                  {t('settings_email_notifications')}
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.email?.projectUpdates)}
                        onChange={handleNotificationChange('email', 'projectUpdates')}
                      />
                    }
                    label={t('settings_project_updates')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.email?.activityReminders)}
                        onChange={handleNotificationChange('email', 'activityReminders')}
                      />
                    }
                    label={t('settings_activity_reminders')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.email?.mentions)}
                        onChange={handleNotificationChange('email', 'mentions')}
                      />
                    }
                    label={t('settings_mentions')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.email?.comments)}
                        onChange={handleNotificationChange('email', 'comments')}
                      />
                    }
                    label={t('settings_comments')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.email?.systemAlerts)}
                        onChange={handleNotificationChange('email', 'systemAlerts')}
                      />
                    }
                    label={t('settings_system_alerts')}
                  />
                </Box>
              </Box>

              <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />
              <Divider sx={{ display: { xs: 'block', md: 'none' } }} />

              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6" gutterBottom>
                  {t('settings_push_notifications')}
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, pb: 1 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={pushSubscribed}
                          onChange={() => (pushSubscribed ? handlePushUnsubscribe() : handlePushSubscribe())}
                          disabled={pushLoading || !pushSupported}
                        />
                      }
                      label={pushSubscribed ? t('push_enabled_status') : t('push_disabled_status')}
                    />
                    {!pushSupported && (
                      <Typography variant="body2" color="error" sx={{ ml: 1 }}>
                        {t('push_not_supported')}
                      </Typography>
                    )}
                  </Box>
                  {pushError && (
                    <Alert severity="error" sx={{ mb: 1 }}>
                      {t(pushError)}
                    </Alert>
                  )}
                  <Divider />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.push?.projectUpdates)}
                        onChange={handleNotificationChange('push', 'projectUpdates')}
                      />
                    }
                    label={t('settings_project_updates')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.push?.activityReminders)}
                        onChange={handleNotificationChange('push', 'activityReminders')}
                      />
                    }
                    label={t('settings_activity_reminders')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.push?.mentions)}
                        onChange={handleNotificationChange('push', 'mentions')}
                      />
                    }
                    label={t('settings_mentions')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.push?.comments)}
                        onChange={handleNotificationChange('push', 'comments')}
                      />
                    }
                    label={t('settings_comments')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.push?.systemAlerts)}
                        onChange={handleNotificationChange('push', 'systemAlerts')}
                      />
                    }
                    label={t('settings_system_alerts')}
                  />
                </Box>
              </Box>

              <Divider orientation="vertical" flexItem />

              <Box sx={{ flex: 1 }}>
                <Typography variant="h6" gutterBottom>
                  {t('settings_in_app_notifications')}
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.inApp?.projectUpdates)}
                        onChange={handleNotificationChange('inApp', 'projectUpdates')}
                      />
                    }
                    label={t('settings_project_updates')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.inApp?.activityReminders)}
                        onChange={handleNotificationChange('inApp', 'activityReminders')}
                      />
                    }
                    label={t('settings_activity_reminders')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.inApp?.mentions)}
                        onChange={handleNotificationChange('inApp', 'mentions')}
                      />
                    }
                    label={t('settings_mentions')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.inApp?.comments)}
                        onChange={handleNotificationChange('inApp', 'comments')}
                      />
                    }
                    label={t('settings_comments')}
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={Boolean(localSettings?.notifications?.inApp?.systemAlerts)}
                        onChange={handleNotificationChange('inApp', 'systemAlerts')}
                      />
                    }
                    label={t('settings_system_alerts')}
                  />
                </Box>
              </Box>
</Box>
            </TabPanel>
          )}

          {/* Security Tab */}
          {!isGuest && (
            <TabPanel value={tabValue} index={1}>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: { xs: 3, md: 4 } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="h6" gutterBottom>
                    {t('settings_privacy_settings')}
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={(localSettings?.privacy?.profileVisibility || 'public') === 'public'}
                          onChange={handleProfileVisibilityChange}
                        />
                      }
                      label={t('settings_profile_visibility')}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.privacy?.showEmail}
                          onChange={handlePrivacyChange('showEmail')}
                        />
                      }
                      label={t('settings_show_email_profile')}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.privacy?.showPhone}
                          onChange={handlePrivacyChange('showPhone')}
                        />
                      }
                      label={t('settings_show_phone_profile')}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.privacy?.showLocation}
                          onChange={handlePrivacyChange('showLocation')}
                        />
                      }
                      label={t('settings_show_location_profile')}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.privacy?.showOnlineStatus}
                          onChange={handlePrivacyChange('showOnlineStatus')}
                        />
                      }
                      label={t('settings_show_online_status')}
                    />
                  </Box>
                </Box>

                <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', md: 'block' } }} />
                <Divider sx={{ display: { xs: 'block', md: 'none' } }} />

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="h6" gutterBottom>
                    {t('settings_security_settings')}
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.security?.twoFactorEnabled}
                          disabled
                        />
                      }
                      label={t('settings_two_factor_auth')}
                    />
                    <FormControlLabel
                      control={
                        <Switch
                          checked={localSettings?.security?.loginNotifications}
                          onChange={handleGeneralChange('loginNotifications')}
                        />
                      }
                      label={t('settings_login_notifications')}
                    />
                  </Box>
                </Box>
              </Box>
            </TabPanel>
          )}

          {/* Account Tab */}
          <TabPanel value={tabValue} index={isGuest ? 0 : 2}>
            <Typography variant="h6" gutterBottom>
              {t('settings_general_settings')}
            </Typography>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t('settings_language')}
                  select
                  value={!languageChanged && localSettings?.language === 'fa' ? 'en' : (localSettings?.language || 'en')}
                  onChange={handleGeneralChange('language')}
                >
                  <MenuItem value="en">{t('english')}</MenuItem>
                  <MenuItem value="fa">{t('persian')}</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t('settings_timezone')}
                  select
                  value={localSettings?.timezone || 'UTC'}
                  onChange={handleGeneralChange('timezone')}
                >
                  <MenuItem value="UTC">{t('timezone_utc')}</MenuItem>
                  <MenuItem value="America/New_York">{t('timezone_new_york')}</MenuItem>
                  <MenuItem value="Europe/London">{t('timezone_london')}</MenuItem>
                  <MenuItem value="Asia/Tehran">{t('timezone_tehran')}</MenuItem>
                </TextField>
              </Grid>
              {!isFa && (
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t('settings_date_format')}
                  select
                  value={localSettings?.dateFormat || 'MM/dd/yyyy'}
                  onChange={handleGeneralChange('dateFormat')}
                >
                  <MenuItem value="MM/dd/yyyy">{t('date_format_mm_dd_yyyy')}</MenuItem>
                  <MenuItem value="dd/MM/yyyy">{t('date_format_dd_mm_yyyy')}</MenuItem>
                  <MenuItem value="yyyy-MM-dd">{t('date_format_yyyy_mm_dd')}</MenuItem>
                </TextField>
              </Grid>
              )}
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t('settings_time_format')}
                  select
                  value={localSettings?.timeFormat || '24h'}
                  onChange={handleGeneralChange('timeFormat')}
                >
                  <MenuItem value="12h">{t('time_format_12h')}</MenuItem>
                  <MenuItem value="24h">{t('time_format_24h')}</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label={t('settings_theme')}
                  select
                  value={localSettings?.theme || 'light'}
                  onChange={handleGeneralChange('theme')}
                >
                  <MenuItem value="light">{t('theme_light')}</MenuItem>
                  <MenuItem value="dark">{t('theme_dark')}</MenuItem>
                  <MenuItem value="auto">{t('theme_auto')}</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" gutterBottom>
              {t('ad_targeting_profile_title') || 'Ad targeting preferences'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t('ad_targeting_profile_desc') || 'Select your domains and roles so relevant sponsored suggestions can be matched to you.'}
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  select
                  SelectProps={{ multiple: true, renderValue: (selected) => (selected as string[]).join(', ') || (t('ad_target_all') || 'All') }}
                  label={t('ad_target_domains') || 'Target domains'}
                  value={targetingDomains}
                  onChange={(e) => {
                    const value = e.target.value;
                    setTargetingDomains(Array.isArray(value) ? value : String(value).split(','));
                  }}
                  disabled={targetingLoading}
                >
                  {projectDomains.flatMap((g) => g.options).map((d) => (
                    <MenuItem key={d.value} value={d.value}>
                      {d.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label={t('ad_target_roles') || 'Target roles (comma separated)'}
                  value={targetingRoles}
                  onChange={(e) => setTargetingRoles(e.target.value)}
                  placeholder="owner, manager, designer"
                  helperText={t('ad_target_roles_hint') || 'Empty = all roles. Matches project membership roles.'}
                  disabled={targetingLoading}
                />
              </Grid>
              <Grid item xs={12}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Button variant="outlined" onClick={handleSaveTargetingProfile} disabled={targetingSaving || targetingLoading}>
                    {targetingSaving ? <CircularProgress size={18} /> : (t('save') || 'Save')}
                  </Button>
                  {targetingMsg && <Typography variant="caption" color="text.secondary">{targetingMsg}</Typography>}
                </Box>
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Typography variant="h6" gutterBottom color="error">
              {t('danger_zone')}
            </Typography>
            {(isAdmin || user?.id) && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteRoundedIcon />}
                onClick={() => setDisableConfirmOpen(true)}
              >
                {t('settings_disable_account')}
              </Button>
            )}
            <Dialog open={disableConfirmOpen} onClose={() => setDisableConfirmOpen(false)} maxWidth="xs" fullWidth>
              <DialogTitle>
                {t('settings_disable_account_confirm_title') || 'Confirm Disable Account'}
              </DialogTitle>
              <DialogContent>
                <Typography variant="body2">
                  {t('settings_disable_account_confirm_message') || 'Are you sure you want to disable your account? You will no longer be able to log in.'}
                </Typography>
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setDisableConfirmOpen(false)} disabled={disableLoading}>
                  {t('cancel') || 'Cancel'}
                </Button>
                <Button onClick={handleDisableAccount} color="error" variant="contained" disabled={disableLoading}>
                  {disableLoading ? <CircularProgress size={20} /> : (t('settings_disable_account') || 'Disable Account')}
                </Button>
              </DialogActions>
            </Dialog>
          </TabPanel>

          {/* Admin Tab */}
          {isAdmin && (
            <TabPanel value={tabValue} index={isGuest ? 1 : 3}>
              <Typography variant="h6" gutterBottom>
                {t('admin_dashboard')}
              </Typography>
               <Grid container spacing={3} sx={{ mt: 1 }}>
                  <Grid item xs={12} md={6}>
                   <Card>
                     <CardContent>
                       <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                         <Typography variant="h6" gutterBottom={false}>
                           {t('manage_users')}
                         </Typography>
                       </Box>
                       <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                         {t('manage_users_desc')}
                       </Typography>
                       <Button
                         variant="contained"
                         onClick={() => navigate('/admin/users')}
                         fullWidth
                       >
                         {t('manage_users')}
                       </Button>
                     </CardContent>
                   </Card>
                   </Grid>
                   <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                          <Typography variant="h6" gutterBottom={false}>
                            {t('manage_ads')}
                          </Typography>
                          <Chip label={adsCount} size="small" />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                          {t('manage_ads_desc')}
                        </Typography>
                        <Button
                          variant="contained"
                          onClick={() => setAdsDialogOpen(true)}
                          fullWidth
                        >
                          {t('manage_ads')}
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                    <Grid item xs={12} md={6}>
                     <Card>
                       <CardContent>
                         <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                           <Typography variant="h6" gutterBottom={false}>
                             {t('manage_slideshow')}
                           </Typography>
                           <Chip label={slideshowsCount} size="small" />
                         </Box>
                         <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                           {t('manage_slideshow_desc')}
                         </Typography>
                         <Button
                           variant="contained"
                           onClick={() => setSlideshowDialogOpen(true)}
                           fullWidth
                         >
                           {t('manage_slideshow')}
                         </Button>
                       </CardContent>
                     </Card>
                   </Grid>
                    <Grid item xs={12} md={6}>
                      <Card>
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6" gutterBottom={false}>
                              {t('admin_login_logs') || 'Login Logs'}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {t('admin_login_logs_desc') || 'View and monitor user login sessions and activity'}
                          </Typography>
                          <Button
                            variant="contained"
                            onClick={() => navigate('/admin/login-logs')}
                            fullWidth
                          >
                            {t('admin_login_logs') || 'Login Logs'}
                          </Button>
                          <Button
                            variant="outlined"
                            onClick={() => navigate('/admin/audit-logs')}
                            fullWidth
                            sx={{ mt: 1 }}
                          >
                            {t('admin_audit_logs_title') || 'Audit Logs'}
                          </Button>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Card>
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6" gutterBottom={false}>
                              {t('admin_guest_sessions') || 'Guest Sessions'}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {t('admin_guest_sessions_desc') || 'Monitor anonymous/guest user visits and sessions'}
                          </Typography>
                          <Button
                            variant="contained"
                            onClick={() => navigate('/admin/guest-sessions')}
                            fullWidth
                          >
                            {t('admin_guest_sessions') || 'Guest Sessions'}
                          </Button>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Card>
                         <CardContent>
                           <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                             <Typography variant="h6" gutterBottom={false}>
                               {t('settings_site_logo')}
                             </Typography>
                           </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {t('settings_site_logo_desc')}
                          </Typography>

                          <input
                            ref={logoInputRef}
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={handleLogoSelect}
                          />

                          {(logoPreview || currentLogo) && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                              <Box
                                sx={{
                                  width: { xs: '80%', sm: 120 },
                                  height: { xs: 48, sm: 60 },
                                  border: '2px dashed',
                                  borderColor: 'divider',
                                  borderRadius: 1,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  overflow: 'hidden',
                                  bgcolor: 'background.default',
                                }}
                              >
                                {logoPreview || currentLogo ? (
                                  <img
                                    src={logoPreview || (currentLogo ? `${API_BASE_URL}${currentLogo}` : '')}
                                    alt="Logo preview"
                                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                                  />
                                ) : (
                                  <CloudUploadRoundedIcon sx={{ color: 'text.secondary' }} />
                                )}
                              </Box>
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Button
                                  variant="outlined"
                                  size="small"
                                  startIcon={<UploadIcon />}
                                  onClick={() => logoInputRef.current?.click()}
                                  disabled={logoLoading}
                                >
                                  {t('upload') || 'Upload'}
                                </Button>
                                <Button
                                  variant="text"
                                  size="small"
                                  color="error"
                                  onClick={handleRemoveLogo}
                                  disabled={logoLoading}
                                >
                                  {t('delete') || 'Remove'}
                                </Button>
                              </Box>
                            </Box>
                          )}

                          {logoError && <Alert severity="error" sx={{ mb: 2 }}>{logoError}</Alert>}
                          {logoSuccess && <Alert severity="success" sx={{ mb: 2 }}>{logoSuccess}</Alert>}

                          {!logoPreview && !currentLogo && (
                            <Button
                              variant="contained"
                              onClick={() => logoInputRef.current?.click()}
                              fullWidth
                            >
                              {t('change_logo')}
                            </Button>
                          )}

                          {logoFile && (
                            <Button
                              variant="contained"
                              onClick={handleLogoUpload}
                              disabled={logoLoading}
                              fullWidth
                              startIcon={logoLoading ? <CircularProgress size={16} color="inherit" /> : <UploadIcon />}
                            >
                              {logoLoading ? (t('uploading') || 'Uploading...') : (t('save') || 'Save Logo')}
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Card>
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6" gutterBottom={false}>
                              {t('manage_sms') || 'Manage SMS'}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {t('manage_sms_desc') || 'Configure and test SMS sending'}
                          </Typography>
                          <Button
                            variant="contained"
                            onClick={() => navigate('/admin/sms')}
                            fullWidth
                          >
                            {t('manage_sms') || 'Manage SMS'}
                          </Button>
                        </CardContent>
                      </Card>
                    </Grid>
                    <Grid item xs={12} md={6}>
                      <Card>
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Typography variant="h6" gutterBottom={false}>
                              {t('manage_email') || 'Manage Email'}
                            </Typography>
                          </Box>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            {t('manage_email_desc') || 'Configure and test email sending'}
                          </Typography>
                          <Button
                            variant="contained"
                            onClick={() => navigate('/admin/email')}
                            fullWidth
                          >
                            {t('manage_email') || 'Manage Email'}
                          </Button>
                        </CardContent>
                      </Card>
                    </Grid>
                 </Grid>
            </TabPanel>
          )}
        </Paper>

        {isDirty && (
          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2, flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              onClick={handleCancel}
              disabled={isLoading}
            >
              {t('cancel') || 'Cancel'}
            </Button>
            <Button
              variant="contained"
              onClick={handleSave}
              disabled={isLoading}
            >
              {isLoading ? <CircularProgress size={24} /> : t('save')}
            </Button>
          </Box>
        )}

        <AdsManager open={adsDialogOpen} onClose={() => setAdsDialogOpen(false)} />

        <SlideshowManager open={slideshowDialogOpen} onClose={() => setSlideshowDialogOpen(false)} />
      </Box>
    </Container>
    </ErrorBoundary>
  );
};

export default Settings;




