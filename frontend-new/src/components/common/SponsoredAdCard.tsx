import React, { useEffect, useRef } from 'react';
import { Box, Card, CardContent, CardActions, Chip, Typography, Button } from '@mui/material';
import { useTranslation } from 'react-i18next';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { apiFetch } from '@/utils/api';
import { resolveAdLink } from '@/utils/adLink';
import ResponsiveCoverImage from './ResponsiveCoverImage';
import { tokens } from '../../styles/tokens';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export interface SponsoredAdItem {
  id?: string | number;
  title?: string;
  description?: string;
  image_url?: string;
  imageUrl?: string;
  link_url?: string;
  link?: string;
  filename?: string;
  url?: string;
  src?: string;
}

interface SponsoredAdCardProps {
  ad: SponsoredAdItem;
  placement: string;
  variant?: 'featured' | 'infeed';
}

const resolveImageSrc = (ad: SponsoredAdItem): string | undefined => {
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

const isFilenameTitle = (value?: string) => {
  if (!value) return false;
  return /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(value.trim());
};

const SponsoredAdCard: React.FC<SponsoredAdCardProps> = ({ ad, placement, variant = 'infeed' }) => {
  const { t } = useTranslation();
  const viewTracked = useRef(false);
  const adId = ad.id != null ? String(ad.id) : undefined;
  const link = resolveAdLink(ad);
  const imageSrc = resolveImageSrc(ad);
  const rawTitle = (ad.title || '').trim();
  const title = rawTitle && !isFilenameTitle(rawTitle) ? rawTitle : t('ad_sponsored_content');

  useEffect(() => {
    if (!adId || viewTracked.current) return;
    viewTracked.current = true;
    apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/views`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placement }) }).catch(() => undefined);
  }, [adId, placement]);

  const handleClick = async () => {
    if (adId) {
      apiFetch(`${API_BASE}/ads/${encodeURIComponent(adId)}/clicks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ placement }) }).catch(() => undefined);
    }
    if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    } else if (imageSrc) {
      window.open(imageSrc, '_blank', 'noopener,noreferrer');
    }
  };

  const label = variant === 'featured' ? t('ad_featured_label') : t('ad_sponsored_label');
  const hasAction = Boolean(link || imageSrc);

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        cursor: hasAction ? 'pointer' : 'default',
        borderColor: 'warning.light',
        transition: tokens.transitions.base,
        '&:hover': { boxShadow: tokens.shadows.md, transform: { xs: 'none', sm: 'translateY(-2px)' } },
      }}
      onClick={() => void handleClick()}
      aria-label={`${label}: ${title}`}
      data-ad-placement={placement}
    >
      {imageSrc && (
        <ResponsiveCoverImage src={imageSrc} alt={ad.title || t('ad_sponsored_content')} widthPercent={100} fixedHeight={180} />
      )}
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Chip label={label} size="small" color="warning" variant="outlined" />
          <Typography variant="caption" color="text.secondary">{t('ad_label')}</Typography>
        </Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap>
          {title}
        </Typography>
        {ad.description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }} noWrap>
            {ad.description}
          </Typography>
        )}
      </CardContent>
      <CardActions sx={{ px: 2, py: 1.25, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'action.hover', justifyContent: 'flex-end' }}>
        <Button size="small" endIcon={<OpenInNewRoundedIcon fontSize="small" />} onClick={(e) => { e.stopPropagation(); void handleClick(); }} disabled={!hasAction}>
          {t('ad_cta_default')}
        </Button>
      </CardActions>
    </Card>
  );
};

export default SponsoredAdCard;
