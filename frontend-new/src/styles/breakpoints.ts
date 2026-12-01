import { useMediaQuery } from '@mui/material';

export const breakpoints = {
  xs: '0px',
  sm: '600px',
  md: '900px',
  lg: '1200px',
  xl: '1536px',
} as const;

export const useIsMobile = () => useMediaQuery('(max-width:600px)');
export const useIsTablet = () => useMediaQuery('(max-width:900px)');
export const useIsDesktop = () => useMediaQuery('(min-width:900px)');
