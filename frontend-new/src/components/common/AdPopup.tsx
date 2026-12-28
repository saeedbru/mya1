import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, IconButton, Stack, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { apiFetch } from '@/utils/api';
import { resolveAdLink } from '@/utils/adLink';
import { useUserStore } from '@/features/users/store/user.store';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const DAY_MS = 24 * 60 * 60 * 1000;
const SHOW_INTERVAL_DAYS = 7;
const HIDE_DAYS = 30;

type AdItem = {
  id?: string | number;
  title?: string;
  description?: string;
  image_url?: string;
  imageUrl?: string;
  link_url?: string;
  link?: string;
  url?: string;
  src?: string;
  filename?: string;
  start_date?: string;
  end_date?: string;
};

const resolveImageSrc = (ad: AdItem): string | undefined => {
  const rawImageUrl = ad.image_url || ad.imageUrl || ad.url || ad.src;
  const rawFilename = ad.filename;
  if (typeof rawImageUrl === 'string' && rawImageUrl.trim() !== '' && !rawImageUrl.includes('..')) {
    const trimmed = rawImageUrl.trim();
    if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    if (!trimmed.includes('/')) return `${API_BASE}/uploads/ads/${trimmed}`;
    return `${API_BASE}/${trimmed.replace(/^\//, '')}`;
  }
  if (typeof rawFilename === 'string' && rawFilename.trim() !== '' && !rawFilename.includes('..')) {
    return `${API_BASE}/uploads/ads/${rawFilename.trim()}`;
  }
  return undefined;
};

const storageKey = (suffix: string) => `a1_ad_popup_${suffix}`;

const AdPopup: React.FC = () => {
  const { t, i18n } = useTranslation();
  const plan = useUserStore((s) => s.plan);
  const location = useLocation();
  const [ads, setAds] = useState<AdItem[]>([]);
  const [visible, setVisible] = useState(false);
  const viewTracked = useRef(false);

  const safePath = location.pathname === '/' || location.pathname.startsWith('/dashboard');

  useEffect(() => {
    if (!safePath) return;
    let mounted = true;
    const load = async () => {
      try {
        const params = new URLSearchParams({ t: String(Date.now()), placement: 'popup' });
        if (plan?.planType) params.set('plan', plan.planType);
        if (i18n.language) params.set('locale', i18n.language);
        let ctxResolved = false;
        try {
          const ctxRes = await apiFetch(`${API_BASE}/api/v1/ads/targeting-context`);
          if (ctxRes.ok) {
            const ctx = await ctxRes.json();
            if (Array.isArray(ctx?.domains)) params.set('domain', ctx.domains.join(','));
            if (Array.isArray(ctx?.roles)) params.set('role', ctx.roles.join(','));
            if (!plan?.planType && ctx?.planType) params.set('plan', String(ctx.planType));
            ctxResolved = true;
          }
        } catch {
          // targeting context is optional
        }
        if (!ctxResolved) { params.set('domain', ''); params.set('role', ''); }
        const res = await apiFetch(`${API_BASE}/ads/active?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        const now = new Date();
        const list = Array.isArray(data)
          ? data.filter((ad: AdItem) => {
              if (ad.start_date && new Date(ad.start_date) > now) return false;
              if (ad.end_date && new Date(ad.end_date) <= now) return false;
              return true;
            })
          : [];
        if (mounted) setAds(list);
      } catch {
        // ignore - ads are non-critical
      }
    };
    void load();
    return () => { mounted = false; };
  }, [safePath, plan?.planType, i18n.language]);

  const ad = useMemo(() => {
    if (!ads.length) return null;
    const dayIndex = Math.floor(Date.now() / DAY_MS);
    return ads[dayIndex % ads.length];
  }, [ads]);

  const adId = ad?.id != null ? String(ad.id) : 'none';

  useEffect(() => {
    if (!ad || !safePath) return;
    const paidPlan = plan?.planType === 'professional' || plan?.planType === 'unlimited';
    if (paidPlan) return;
    const hideUntil = Number(localStorage.getItem(storageKey('hide_until')) || '0');
    if (hideUntil > Date.now()) return;
    const lastShown = Number(localStorage.getItem(storageKey('last_shown')) || '0');
    if (Date.now() - lastShown < SHOW_INTERVAL_DAYS * DAY_MS) return;
    const dismissedSession = sessionStorage.getItem(storageKey('dismissed_session'));
    if (dismissedSession === '1') return;
    const timer = window.setTimeout(() => setVisible(true), 2500);
    return () => window.clearTimeout(timer);
  }, [ad, plan?.planType, safePath]);

  useEffect(() => {
    if (!visible || !ad || viewTracked.current) return;
    viewTracked.current = true;
    localStorage.setItem(storageKey('last_shown'), String(Date.now()));
    localStorage.setItem(storageKey('last_campaign'), adId);
    apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/views`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placement: 'popup' }) }).catch(() => undefined);
  }, [visible, ad, adId]);

  if (!visible || !ad) return null;

  const link = resolveAdLink(ad, API_BASE);
  const imageSrc = resolveImageSrc(ad);
  const rawTitle = (ad.title || '').trim();
  const title = rawTitle && !/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(rawTitle) ? rawTitle : t('ad_sponsored_content');

  const handleClick = async () => {
    apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/clicks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placement: 'popup' }) }).catch(() => undefined);
    // Prefer the resolved link; fall back to image source if no link
    const target = link || imageSrc;
    if (target) window.open(target, '_blank', 'noopener,noreferrer');
  };

  const handleDismiss = () => {
    sessionStorage.setItem(storageKey('dismissed_session'), '1');
    apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'dismiss', placement: 'popup' }) }).catch(() => undefined);
    setVisible(false);
  };

  const handleHide = () => {
    localStorage.setItem(storageKey('hide_until'), String(Date.now() + HIDE_DAYS * DAY_MS));
    apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'hide', placement: 'popup' }) }).catch(() => undefined);
    setVisible(false);
  };

  return (
    <Dialog open={visible} onClose={handleDismiss} maxWidth="xs" fullWidth aria-label={t('ad_sponsored_label')}>
      <Box sx={{ position: 'relative', bgcolor: 'background.paper', p: 2, borderRadius: 2 }}>
        <IconButton onClick={handleDismiss} aria-label={t('ad_dismiss')} sx={{ position: 'absolute', top: 8, insetInlineEnd: 8, zIndex: 1 }}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
        {imageSrc && (
          <Box
            component="img"
            src={imageSrc}
            alt={title}
            onClick={() => { if (link) void handleClick(); }}
            sx={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 1, mb: 2, cursor: link ? 'pointer' : 'default' }}
          />
        )}
        <DialogContent sx={{ p: 1, cursor: link ? 'pointer' : 'default' }}>
          <Stack direction="column" spacing={1} alignItems="flex-start">
            <Chip label={t('ad_sponsored_label')} size="small" color="warning" variant="outlined" sx={{ mb: 1 }} />
            <Typography variant="h6" fontWeight={700} lineHeight={1.3} sx={{ mb: 1 }}>
              {title}
            </Typography>
            {ad.description && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {ad.description}
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1, justifyContent: 'flex-end' }}>
          <Button color="inherit" onClick={handleHide}>{t('ad_hide')}</Button>
          <Box sx={{ display: 'flex', gap: 1, my: 1 }}>
            <Button color="inherit" onClick={handleDismiss}>{t('ad_remind_later')}</Button>
            <Button variant="contained" endIcon={<OpenInNewRoundedIcon fontSize="small" />} onClick={() => void handleClick()}>
              {t('ad_cta_default')}
            </Button>
          </Box>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

export default AdPopup;
