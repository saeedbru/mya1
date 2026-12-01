import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Container,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  Alert,
  CircularProgress,
  LinearProgress,
  Divider,
  Stack,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  useTheme,
  alpha,
  InputAdornment
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import planService from '../services/plan.service';
import { PlanLimits, UserPlan } from '../types/user.types';
import { toDisplayDate } from '@/utils/date';
import { useUserStore } from '../store/user.store';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';

const PRICE_PER_EXTRA_GB = 50000;

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return `0 ${i18n.t('bytes')}`;
  const k = 1024;
  const sizes = [i18n.t('bytes'), i18n.t('kilobytes'), i18n.t('megabytes'), i18n.t('gigabytes')];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const formatNumber = (num: number | 'unlimited'): string => {
  if (num === 'unlimited') return i18n.t('unlimited');
  const locale = i18n.language === 'fa' ? 'fa-IR' : 'en-US';
  return num.toLocaleString(locale);
};

const PlansPage = () => {
  const theme = useTheme();
  const planColors = useMemo(() => ({
    basic: { primary: theme.palette.success.main, bg: alpha(theme.palette.success.main, 0.08), border: alpha(theme.palette.success.main, 0.3) },
    professional: { primary: theme.palette.primary.main, bg: alpha(theme.palette.primary.main, 0.08), border: alpha(theme.palette.primary.main, 0.3) },
    unlimited: { primary: theme.palette.secondary.main, bg: alpha(theme.palette.secondary.main, 0.08), border: alpha(theme.palette.secondary.main, 0.3) }
  }), [theme]);
  const { t } = useTranslation();
  const [plans, setPlans] = useState<PlanLimits[]>([]);
  const [userPlan, setUserPlan] = useState<UserPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { settings, setPlan } = useUserStore();

  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [selectedPlanType, setSelectedPlanType] = useState<PlanLimits | null>(null);
  const [extraStorageGB, setExtraStorageGB] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const [plansData, userPlanData] = await Promise.all([
        planService.getAllPlans(),
        planService.getMyPlan()
      ]);
      setPlans(Array.isArray(plansData) ? plansData : []);
      setUserPlan(userPlanData);
      setPlan(userPlanData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در بارگذاری پلان‌ها';
      console.error('Failed to load plans:', err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [setPlan]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // DEBUG: log state to console
  useEffect(() => {
    console.log('[PlansPage DEBUG] userPlan:', userPlan);
    console.log('[PlansPage DEBUG] plans:', plans);
    console.log('[PlansPage DEBUG] loading:', loading);
  }, [userPlan, plans, loading]);

  const getPlanType = (plan: PlanLimits): 'basic' | 'professional' | 'unlimited' => {
    const name = plan.name.toLowerCase();
    if (name.includes('unlimited')) return 'unlimited';
    if (name.includes('professional')) return 'professional';
    return 'basic';
  };

  const PLAN_RANK: Record<'basic' | 'professional' | 'unlimited', number> = {
    basic: 0,
    professional: 1,
    unlimited: 2
  };

  const visiblePlans = useMemo(() => {
    if (!userPlan) return plans;
    const currentRank = PLAN_RANK[userPlan.planType];
    return plans.filter((plan) => PLAN_RANK[getPlanType(plan)] >= currentRank);
  }, [plans, userPlan]);

  const handleOpenUpgradeModal = (plan: PlanLimits) => {
    const planType = getPlanType(plan);
    if (userPlan?.planType === planType) return;
    setSelectedPlanType(plan);
    setExtraStorageGB(0);
    setError(null);
    setSuccess(null);
    setUpgradeModalOpen(true);
  };

  const handleCloseUpgradeModal = () => {
    setSelectedPlanType(null);
    setExtraStorageGB(0);
    setUpgradeModalOpen(false);
  };

  const handleConfirmUpgrade = async () => {
    if (!selectedPlanType) return;
    const planType = getPlanType(selectedPlanType);
    setUpgrading(planType);
    setError(null);
    setSuccess(null);
    try {
      const result = await planService.upgradePlan(planType, extraStorageGB);
      if (result.success) {
        setSuccess(result.message || t('upgrade_success'));
        handleCloseUpgradeModal();
        await loadData();
      } else {
        setError(result.message);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : t('upgrade_failed');
      setError(message);
    } finally {
      setUpgrading(null);
    }
  };

  const usagePercentage = (used: number, limit: number | 'unlimited'): number => {
    if (limit === 'unlimited') return 0;
    if (limit === 0) return used > 0 ? 100 : 0;
    return Math.min(100, Math.round((used / limit) * 100));
  };

  const storageLimitBytes = useMemo(() => {
    if (!userPlan) return 0;
    const limits = userPlan.limits;
    const storageMB = typeof limits.storageMB === 'number' ? limits.storageMB : 0;
    return storageMB * 1024 * 1024 + userPlan.extraStorageGB * 1024 * 1024 * 1024;
  }, [userPlan]);

  const selectedPlanTotal = useMemo(() => {
    if (!selectedPlanType) return 0;
    return selectedPlanType.pricePerMonth + extraStorageGB * PRICE_PER_EXTRA_GB;
  }, [selectedPlanType, extraStorageGB]);

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: { xs: 6, sm: 8 }, px: { xs: 1, sm: 2, md: 3 } }}>
        <Box display="flex" flexDirection="column" justifyContent="center" alignItems="center" minHeight="50vh" gap={2}>
          <CircularProgress size={48} />
          <Typography variant="body2" color="text.secondary">
            {t('plans_loading')}
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, sm: 6 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ textAlign: 'center', mb: { xs: 4, sm: 5 } }}>
        <Typography variant="h3" component="h1" fontWeight={700} gutterBottom sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' } }}>
          {t('plans_title')}
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" maxWidth="md" mx="auto">
          {t('plans_subtitle')}
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: { xs: 3, sm: 4 } }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: { xs: 3, sm: 4 } }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {userPlan && (
        <Box
          sx={{
            mb: { xs: 4, sm: 5 },
            p: { xs: 2, sm: 3 },
            borderRadius: 3,
            bgcolor: 'background.paper',
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: `0 2px 12px ${alpha(theme.palette.primary.main, 0.06)}`
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems="center" justifyContent="space-between" mb={2.5}>
            <Box>
              <Typography variant="h6" fontWeight={600}>
                {t('current_plan_label')} {t(`plan_${userPlan.planType}`)} {userPlan.stars}
              </Typography>
              {userPlan.planExpiresAt && (
                <Typography variant="body2" color="text.secondary" mt={0.5}>
                  {t('expires_label')} {toDisplayDate(userPlan.planExpiresAt, settings?.dateFormat)}
                </Typography>
              )}
            </Box>
            <Chip
              label={userPlan.planType === 'unlimited' ? t('unlimited') : t('active')}
              color={userPlan.planType === 'unlimited' ? 'secondary' : 'primary'}
              size="medium"
              sx={{ fontWeight: 600 }}
            />
          </Stack>

          <Grid container spacing={2.5}>
            {(['projects', 'activities', 'resources'] as const).map((key) => {
              const used = userPlan.usage[key];
              const limit = userPlan.limits[
                key === 'projects' ? 'maxProjects' : key === 'activities' ? 'maxActivities' : 'maxResources'
              ];
              const label = key === 'projects' ? t('projects_label') : key === 'activities' ? t('activities_label') : t('resources_label');
              const percentage = usagePercentage(used, limit as number | 'unlimited');
              return (
                <Grid item xs={12} sm={4} key={key}>
                  <Box>
                    <Stack direction="row" justifyContent="space-between" mb={0.5}>
                      <Typography variant="body2" color="text.secondary">
                        {label}
                      </Typography>
                      <Typography variant="body2" fontWeight={600}>
                        {used.toLocaleString(i18n.language === 'fa' ? 'fa-IR' : 'en-US')} / {formatNumber(limit)}
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={percentage}
                      sx={{
                        height: 8,
                        borderRadius: 4,
                        bgcolor: alpha(theme.palette.primary.main, 0.1),
                        '& .MuiLinearProgress-bar': {
                          borderRadius: 4,
                          bgcolor: percentage > 85 ? theme.palette.error.main : theme.palette.primary.main,
                        }
                      }}
                    />
                  </Box>
                </Grid>
              );
            })}
            <Grid item xs={12} sm={12}>
              <Box>
                <Stack direction="row" justifyContent="space-between" mb={0.5}>
                  <Typography variant="body2" color="text.secondary">
                    {t('storage_label')}
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatBytes(userPlan.usage.storageBytes)} / {formatBytes(storageLimitBytes)}
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={storageLimitBytes > 0 ? Math.min(100, (userPlan.usage.storageBytes / storageLimitBytes) * 100) : 0}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    bgcolor: alpha(theme.palette.primary.main, 0.1),
                    '& .MuiLinearProgress-bar': {
                      borderRadius: 4,
                    }
                  }}
                />
              </Box>
            </Grid>
          </Grid>
        </Box>
      )}

      <Grid container spacing={3.5} mb={{ xs: 4, sm: 5 }}>
        {visiblePlans.map((plan) => {
          const planType = getPlanType(plan);
          const isCurrentPlan = userPlan?.planType === planType;
          const colors = planColors[planType];
          const isRecommended = planType === 'professional';
          const maxProjects = plan.maxProjects;
          const maxActivities = plan.maxActivities;
          const maxResources = plan.maxResources;
          const price = plan.pricePerMonth;

          return (
            <Grid item xs={12} sm={6} md={4} key={planType}>
              <Card
                  sx={{
                    height: '100%',
                    position: 'relative',
                    border: isCurrentPlan ? `2px solid ${colors.primary}` : `1px solid ${theme.palette.divider}`,
                    borderRadius: 3,
                    transition: 'all 0.3s ease',
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      boxShadow: `0 12px 40px ${alpha(colors.primary, 0.15)}`
                    },
                    bgcolor: isCurrentPlan ? colors.bg : 'background.paper'
                  }}
                >
                  {isCurrentPlan && (
                    <Chip
                      label={t('current_plan_chip')}
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: { xs: 8, sm: 10, md: 12 },
                        right: { xs: 8, sm: 10, md: 12 },
                        bgcolor: colors.primary,
                        color: '#fff',
                        fontWeight: 600
                      }}
                    />
                  )}
                  {isRecommended && !isCurrentPlan && (
                    <Chip
                      icon={<StarRoundedIcon sx={{ fontSize: 14, color: '#fff' }} />}
                      label={t('recommended')}
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: { xs: 8, sm: 10, md: 12 },
                        right: { xs: 8, sm: 10, md: 12 },
                        bgcolor: theme.palette.warning.main,
                        color: '#fff',
                        fontWeight: 600
                      }}
                    />
                  )}

                  <CardContent sx={{ p: { xs: 2, sm: 3, md: 4 }, textAlign: 'center' }}>
                  <Typography variant="h5" component="h2" fontWeight={700} mb={0.5}>
                    {t(`plan_${planType}`)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" mb={3} minHeight={40}>
                    {t(`plan_${planType}_description`)}
                  </Typography>

                  <Box sx={{ mb: 3 }}>
                    <Typography variant="h3" component="div" fontWeight={800} color={colors.primary} sx={{ fontSize: { xs: '2rem', md: '2.5rem' } }}>
                      {price === 0 ? t('free') : `${formatNumber(price)}`}
                    </Typography>
                    {price > 0 && (
                      <Typography variant="caption" color="text.secondary">
                        {t('thousand_tomans_per_month')}
                      </Typography>
                    )}
                  </Box>

                  <Divider sx={{ mb: 3 }} />

                   <Stack spacing={{ xs: 1, sm: 1.5 }} mb={{ xs: 3, sm: 4 }} textAlign="start">
                     {[
                       { label: t('feature_storage'), value: planType === 'unlimited' && userPlan ? formatBytes(storageLimitBytes) : plan.storageMB === 2048 ? t('unlimited') : `${plan.storageMB} ${i18n.t('megabytes')}` },
                       { label: t('feature_projects'), value: formatNumber(maxProjects) },
                       { label: t('feature_activities'), value: formatNumber(maxActivities) },
                       { label: t('feature_resources'), value: formatNumber(maxResources) },
                     ].map((feature) => (
                      <Stack key={feature.label} direction="row" alignItems="center" spacing={1}>
                        <CheckCircleOutlineIcon sx={{ fontSize: 18, color: colors.primary, flexShrink: 0 }} />
                        <Typography variant="body2" color="text.secondary">
                          {feature.label}: <Box component="span" fontWeight={600} color="text.primary">{feature.value}</Box>
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>

                  <Box>
                    <Button
                      variant="contained"
                      fullWidth
                      onClick={() => handleOpenUpgradeModal(plan)}
                      disabled={upgrading !== null}
                      sx={{
                        bgcolor: colors.primary,
                        '&:hover': { bgcolor: colors.primary, filter: 'brightness(1.1)' },
                        py: { xs: 1, sm: 1.25 },
                        fontWeight: 600,
                        fontSize: { xs: '0.9rem', sm: '0.95rem' },
                        minHeight: 40
                      }}
                    >
                      {upgrading === planType ? t('processing') : isCurrentPlan ? t('current_plan_chip') : t('upgrade_to_this_plan')}
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {selectedPlanType && (
        <Dialog open={upgradeModalOpen} onClose={handleCloseUpgradeModal} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {t('upgrade_confirm_title')}
          </DialogTitle>
          <DialogContent dividers sx={{ pt: 2 }}>
            <Stack spacing={2.5}>
              <DialogContentText>
                {t('upgrade_confirm_message', { plan: selectedPlanType.name })}
              </DialogContentText>

              <Divider />

              <Stack spacing={1}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" color="text.secondary">
                    {t('upgrade_confirm_plan_price')}
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {selectedPlanType.pricePerMonth === 0
                      ? t('free')
                      : `${selectedPlanType.pricePerMonth.toLocaleString()} ${t('upgrade_confirm_thousand_tomans')}`}
                  </Typography>
                </Stack>

                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      {t('upgrade_confirm_extra_storage')}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {t('upgrade_extra_storage_hint', { price: PRICE_PER_EXTRA_GB.toLocaleString() })}
                    </Typography>
                  </Box>
                  <TextField
                    type="number"
                    size="small"
                    value={extraStorageGB}
                    onChange={(e) => setExtraStorageGB(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    inputProps={{ min: 0, max: 100 }}
                    sx={{ width: { xs: '100%', sm: 90 } }}
                    InputLabelProps={{ shrink: true }}
                    InputProps={{
                      endAdornment: <InputAdornment position="end">GB</InputAdornment>,
                    }}
                  />
                </Stack>

                {extraStorageGB > 0 && (
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">
                      {t('upgrade_confirm_extra_storage')} ({extraStorageGB} GB)
                    </Typography>
                    <Typography variant="body2" fontWeight={600} color="primary.main">
                      {(extraStorageGB * PRICE_PER_EXTRA_GB).toLocaleString()} {t('upgrade_confirm_thousand_tomans')}
                    </Typography>
                  </Stack>
                )}

                <Divider />

                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="subtitle2" fontWeight={700}>
                    {t('upgrade_confirm_total')}
                  </Typography>
                  <Typography variant="subtitle2" fontWeight={700} color="primary.main">
                    {selectedPlanTotal === 0
                      ? t('free')
                      : `${selectedPlanTotal.toLocaleString()} ${t('upgrade_confirm_thousand_tomans')}`}
                  </Typography>
                </Stack>
              </Stack>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: { xs: 1.5, sm: 2 } }}>
            <Button onClick={handleCloseUpgradeModal} disabled={upgrading !== null} sx={{ minHeight: 40 }}>
              {t('upgrade_cancel')}
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmUpgrade}
              disabled={upgrading !== null}
              sx={{ minHeight: 40, px: { xs: 2, sm: 3 } }}
            >
              {upgrading === getPlanType(selectedPlanType) ? t('processing') : t('upgrade_confirm')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Container>
  );
};

export default PlansPage;
