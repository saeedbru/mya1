import React, { useState, useEffect, useRef } from 'react';
import { Box } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';

interface ResponsiveCoverImageProps {
  src: string;
  alt?: string;
  widthPercent?: number;
  sx?: SxProps<Theme>;
  imgStyle?: React.CSSProperties;
  children?: React.ReactNode;
  loading?: 'lazy' | 'eager';
  aspectRatio?: number;
  fixedHeight?: number;
}

const ResponsiveCoverImage: React.FC<ResponsiveCoverImageProps> = ({
  src,
  alt = 'پوشش',
  widthPercent = 80,
  sx = {},
  imgStyle,
  children,
  loading,
  aspectRatio: forcedAspectRatio,
  fixedHeight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [naturalDimensions, setNaturalDimensions] = useState<{ width: number; height: number } | null>(null);
  const [frameWidth, setFrameWidth] = useState<number>(0);

  useEffect(() => {
    const measureFrame = () => {
      if (!containerRef.current) return;
      const parent = containerRef.current.parentElement;
      if (!parent) return;
      setFrameWidth(parent.getBoundingClientRect().width);
    };

    measureFrame();

    const observer = new ResizeObserver(measureFrame);
    if (containerRef.current?.parentElement) {
      observer.observe(containerRef.current.parentElement);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!src) return;

    const img = new Image();
    img.onload = () => {
      setNaturalDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      setNaturalDimensions({ width: 1, height: 1 });
    };
    img.src = src;
  }, [src]);

  const displayStyle = React.useMemo(() => {
    if (!naturalDimensions || frameWidth === 0) return null;

    const aspectRatio = forcedAspectRatio ?? naturalDimensions.width / naturalDimensions.height;

    if (fixedHeight) {
      const maxWidth = frameWidth ? frameWidth * (widthPercent / 100) : Infinity;
      let width = fixedHeight * aspectRatio;
      if (width > maxWidth) {
        width = maxWidth;
      }
      return { width, height: fixedHeight };
    }

    const maxWidth = frameWidth * (widthPercent / 100);
    const maxHeight = frameWidth * 0.5;

    let width, height;
    if (aspectRatio > maxWidth / maxHeight) {
      width = maxWidth;
      height = width / aspectRatio;
    } else {
      height = maxHeight;
      width = height * aspectRatio;
    }

    return { width, height };
  }, [naturalDimensions, frameWidth, widthPercent, forcedAspectRatio, fixedHeight]);

  return (
    <Box
      ref={containerRef}
      sx={{
        width: displayStyle ? `${displayStyle.width}px` : `${widthPercent}%`,
        height: displayStyle ? `${displayStyle.height}px` : 200,
        mx: 'auto',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 1,
        bgcolor: 'grey.200',
        ...sx,
      }}
    >
      <img
        src={src}
        alt={alt}
        loading={loading}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          objectPosition: 'center',
          display: 'block',
          ...imgStyle,
        }}
      />
      {children && (
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: 'auto',
          }}
        >
          {children}
        </Box>
      )}
    </Box>
  );
};

export default ResponsiveCoverImage;
