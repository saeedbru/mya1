import React, { useEffect, useState, useRef } from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import CampaignIcon from '@mui/icons-material/Campaign';
import { apiFetch } from '@/utils/api';
import { resolveAdLink } from '@/utils/adLink';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

interface AdItem {
  id?: string | number;
  image_url?: string;
  imageUrl?: string;
  url?: string;
  src?: string;
  filename?: string;
  link_url?: string;
  link?: string;
  start_date?: string;
  end_date?: string;
}

interface AdSlotProps {
  images?: AdItem[];
  height?: number | string | Record<string, number | string>;
  intervalMs?: number;
  onClick?: (ad: AdItem) => void;
  fit?: 'cover' | 'contain';
}

const AdSlot: React.FC<AdSlotProps> = ({
  images,
  height = 180,
  intervalMs = 8000,
  onClick,
  fit = 'cover',
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [list, setList] = useState<AdItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const viewTracked = useRef(new Set<string>());
  const isDark = theme.palette.mode === 'dark';

  useEffect(() => {
    if (Array.isArray(images) && images.length > 0) {
      setList(images);
      setLoading(false);
      return;
    }

    const fetchAds = async () => {
      try {
        const response = await apiFetch(`${API_BASE}/ads/active?t=${Date.now()}&placement=global`);
        if (!response.ok) throw new Error('Failed to fetch ads');
        const data = await response.json();
        const now = new Date();

        const activeAds = Array.isArray(data)
          ? (data as AdItem[]).filter((ad) => {
              if (ad.start_date) {
                const startDate = new Date(ad.start_date);
                if (startDate > now) return false;
              }
              if (ad.end_date) {
                const endDate = new Date(ad.end_date);
                if (endDate <= now) return false;
              }
              return true;
            })
          : [];

        setList(activeAds);
      } catch (err) {
        console.error('Error fetching ads:', err);
        setList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchAds();
  }, [images]);

  useEffect(() => {
    if (!list.length) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % list.length), intervalMs);
    return () => clearInterval(id);
  }, [list, intervalMs]);

  useEffect(() => {
    if (!list.length || loading) return;

    const currentAd = list[idx];
    const adId = currentAd?.id != null ? String(currentAd.id) : undefined;
    if (adId && !viewTracked.current.has(adId)) {
      viewTracked.current.add(adId);

      apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/views`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placement: 'global' }),
      }).catch((err) => console.error('Error tracking view:', err));
    }
  }, [idx, list, loading]);

  const handleClick = async (ad: AdItem | undefined) => {
    if (!ad) return;
    if (ad.id != null) {
      try {
        await apiFetch(`${API_BASE}/ads/${encodeURIComponent(String(ad.id))}/clicks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ placement: 'global' }),
        });
      } catch (err) {
        console.error('Error tracking click:', err);
      }
    }

    const link = resolveAdLink(ad);
    if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    }

    if (onClick) {
      onClick(ad);
    }
  };

  const imagePlaceholderBg = isDark ? '#1a2328' : theme.palette.background.paper;
  const loadingColor = isDark ? '#9fb3c6' : theme.palette.text.secondary;

  if (loading) {
    return (
      <Box
        sx={{
          width: '100%',
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: loadingColor,
          fontSize: 12,
        }}
      >
        <CircularProgress size={20} sx={{ mr: 1 }} />
        Loading ads...
      </Box>
    );
  }

  if (!list || !list.length) {
    return (
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          minHeight: height,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: 1.5,
          px: 2,
          color: 'text.disabled',
          fontSize: 12,
          textAlign: 'center',
          gap: 0.5,
        }}
      >
        <CampaignIcon sx={{ fontSize: 28, opacity: 0.5 }} />
        <Typography variant="caption" sx={{ opacity: 0.8 }}>
          {t('ad_sponsored_content')}
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.6, fontSize: '0.7rem' }}>
          {t('ad_expired_or_unavailable')}
        </Typography>
        <Typography
          sx={{
            position: 'absolute',
            bottom: 8,
            insetInlineEnd: 8,
            fontSize: '0.65rem',
            lineHeight: 1.4,
            color: 'text.secondary',
            opacity: 0.75,
            pointerEvents: 'none',
            maxWidth: '70%',
            textAlign: 'end',
          }}
        >
          {t('ad_place_your_ad_cta')}
        </Typography>
      </Box>
    );
  }

  const currentAd = list[idx];
  const resolveImageSrc = (ad: AdItem | undefined): string | undefined => {
    const rawImageUrl = ad?.image_url || ad?.imageUrl || ad?.url || ad?.src;
    const rawFilename = ad?.filename;

    if (typeof rawImageUrl === 'string' && rawImageUrl.trim() !== '' && !rawImageUrl.includes('..')) {
      const trimmed = rawImageUrl.trim();
      if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return trimmed;
      }
      if (!trimmed.includes('/')) {
        return `${API_BASE}/uploads/ads/${trimmed}`;
      }
      return `${API_BASE}/${trimmed.replace(/^\//, '')}`;
    }

    if (typeof rawFilename === 'string' && rawFilename.trim() !== '' && !rawFilename.includes('..')) {
      return `${API_BASE}/uploads/ads/${rawFilename.trim()}`;
    }

    return undefined;
  };

  const currentLink = resolveAdLink(currentAd);

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height,
        cursor: currentLink ? 'pointer' : 'default',
        overflow: 'hidden',
      }}
      onClick={() => handleClick(currentAd)}
    >
      {resolveImageSrc(currentAd) ? (
        <Box
          component="img"
          src={resolveImageSrc(currentAd)}
          sx={{
            width: '100%',
            height: '100%',
            objectFit: fit === 'contain' ? 'contain' : 'cover',
            objectPosition: 'center',
            backgroundColor: imagePlaceholderBg,
            display: 'block',
          }}
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'text.disabled',
            fontSize: 12,
            backgroundColor: imagePlaceholderBg,
          }}
        >
          {t('ad_expired_or_unavailable')}
        </Box>
      )}
      <Typography
        sx={{
          position: 'absolute',
          bottom: 8,
          insetInlineEnd: 8,
          fontSize: '0.65rem',
          lineHeight: 1.4,
          color: '#fff',
          bgcolor: 'rgba(0,0,0,0.45)',
          px: 0.75,
          py: 0.25,
          borderRadius: 0.5,
          pointerEvents: 'none',
          maxWidth: '70%',
          textAlign: 'end',
          zIndex: 1,
        }}
      >
        {t('ad_place_your_ad_cta')}
      </Typography>
    </Box>
  );
};

export default AdSlot;
