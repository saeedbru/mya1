import React, { useEffect, useState, useCallback } from 'react';
import { Box, alpha } from '@mui/material';
import { apiFetch } from '@/utils/api';
import { tokens } from '../../styles/tokens';

const FALLBACK_GRADIENT = `linear-gradient(135deg, ${tokens.colors.primary[800]} 0%, ${tokens.colors.primary[900]} 100%)`;

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

interface Slide {
  id: string;
  filename: string;
  url: string;
  title?: string;
  description?: string;
  position: number;
  isActive: boolean;
}

interface SlideshowBackgroundProps {
  fullScreen?: boolean;
  height?: number | string;
}

const SlideshowBackground: React.FC<SlideshowBackgroundProps> = ({ fullScreen = false, height }) => {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const resolveSrc = (slide: Slide): string | undefined => {
    const rawUrl = (slide as any)?.url || (slide as any)?.image_url || (slide as any)?.imageUrl;
    const rawFilename = (slide as any)?.filename;

    if (typeof rawUrl === 'string' && rawUrl.trim() !== '' && !rawUrl.includes('..')) {
      const trimmed = rawUrl.trim();
      if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        return trimmed;
      }
      if (!trimmed.includes('/')) {
        return `${API_BASE}/uploads/slideshows/${trimmed}`;
      }
      return `${API_BASE}/${trimmed.replace(/^\//, '')}`;
    }

    if (typeof rawFilename === 'string' && rawFilename.trim() !== '' && !rawFilename.includes('..')) {
      return `${API_BASE}/uploads/slideshows/${rawFilename.trim()}`;
    }

    return undefined;
  };

  const fetchSlides = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiFetch(`${API_BASE}/slideshow/active?t=${Date.now()}`);
      if (!response.ok) throw new Error('Failed to fetch slides');
      const data = await response.json();
      const normalized = Array.isArray(data)
        ? data
        : Array.isArray((data as any)?.data)
          ? (data as any).data
          : [];
      setSlides(normalized);
      setIdx(0);
    } catch (err) {
      console.error('Slideshow fetch failed:', err);
      setSlides([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSlides();
  }, [fetchSlides]);

  useEffect(() => {
    if (!slides.length) return;
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % slides.length);
    }, 6000);
    return () => clearInterval(id);
  }, [slides]);

  if (loading) {
    return (
      <Box
        sx={{
          ...(fullScreen
            ? {
                position: 'fixed',
                inset: 0,
                zIndex: 0,
                backgroundColor: 'background.default',
              }
            : {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                minHeight: height || 320,
                background: FALLBACK_GRADIENT,
              }),
        }}
      />
    );
  }

  if (!slides.length) {
    return (
      <Box
        sx={{
          ...(fullScreen
            ? {
                position: 'fixed',
                inset: 0,
                zIndex: 0,
                backgroundColor: 'background.default',
              }
            : {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                minHeight: height || 320,
                background: FALLBACK_GRADIENT,
              }),
        }}
      />
    );
  }

  const current = slides[idx];
  const src = resolveSrc(current);

  return (
    <Box
      sx={{
        position: fullScreen ? 'fixed' : 'absolute',
        inset: fullScreen ? 0 : undefined,
        ...(fullScreen ? { zIndex: 0 } : { top: 0, left: 0, right: 0, bottom: 0 }),
        overflow: 'hidden',
        background: FALLBACK_GRADIENT,
        ...(fullScreen
          ? {
              '&::before': {
                content: '""',
                position: 'absolute',
                inset: 0,
                zIndex: 1,
                backgroundColor: (theme) => alpha(theme.palette.background.default || '#000', 0.55),
              },
            }
          : {}),
      }}
    >
      {src && (
        <Box
          component="img"
          src={src}
          alt={current?.title || 'slideshow'}
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            transition: 'opacity 1s ease-in-out',
            opacity: 1,
          }}
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      )}
    </Box>
  );
};

export default SlideshowBackground;
