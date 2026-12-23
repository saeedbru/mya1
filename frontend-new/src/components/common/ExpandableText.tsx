import React, { useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import type { TypographyProps } from '@mui/material';
import { useTranslation } from 'react-i18next';

interface ExpandableTextProps {
  text?: string | null;
  variant?: TypographyProps['variant'];
  color?: string;
  sx?: TypographyProps['sx'];
}

const ExpandableText: React.FC<ExpandableTextProps> = ({ text, variant = 'body2', color, sx }) => {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const value = typeof text === 'string' ? text.trim() : '';
  const isRtl = typeof i18n.dir === 'function' ? i18n.dir() === 'rtl' : String(i18n.language || '').toLowerCase().startsWith('fa');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (expanded) {
      setOverflowing(true);
      return;
    }
    const hasOverflow = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
    setOverflowing(hasOverflow);
  }, [value, expanded]);

  if (!value) return null;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 0.5,
        minWidth: 0,
        width: '100%',
        direction: isRtl ? 'rtl' : 'ltr',
      }}
    >
      <Typography
        ref={ref}
        variant={variant}
        color={color}
        sx={{
          minWidth: 0,
          flex: '1 1 auto',
          textAlign: 'start',
          overflowWrap: 'anywhere',
          ...(expanded
            ? { whiteSpace: 'pre-wrap', overflow: 'visible' }
            : {
                whiteSpace: 'normal',
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 1,
                WebkitBoxOrient: 'vertical',
              }),
          ...(sx as object),
        }}
      >
        {value}
      </Typography>
      {overflowing && (
        <Button
          size="small"
          variant="text"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          sx={{
            p: 0,
            minWidth: 'auto',
            lineHeight: 1.6,
            flexShrink: 0,
            textTransform: 'none',
            whiteSpace: 'nowrap',
            alignSelf: 'flex-start',
          }}
        >
          {expanded ? (t('show_less') || 'Show less') : (t('show_more') || 'Show more')}
        </Button>
      )}
    </Box>
  );
};

export default ExpandableText;
