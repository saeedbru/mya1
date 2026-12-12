import React, { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';

export interface RevealProps {
  children: React.ReactNode;
  /** استاجر تأخیر (میلی‌ثانیه) بین آیتم‌های هم‌ردیف */
  delay?: number;
  sx?: SxProps<Theme>;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * نمایش تدریجی هنگام اسکرول؛ یک‌بار اجرا می‌شود و اگر کاربر
 * کاهش حرکت را فعال کرده باشد، محتوا بدون انیمیشن نشان داده می‌شود.
 */
const Reveal: React.FC<RevealProps> = ({ children, delay = 0, sx }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    setReducedMotion(motionQuery.matches);
    if (motionQuery.matches) {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const shown = visible || reducedMotion;

  return (
    <Box
      ref={ref}
      sx={[
        {
          height: '100%',
          opacity: shown ? 1 : 0,
          transform: shown || reducedMotion ? 'none' : 'translateY(24px)',
          transition: reducedMotion
            ? 'none'
            : `opacity 0.6s ease ${delay}ms, transform 0.6s ease ${delay}ms`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
};

export default Reveal;
