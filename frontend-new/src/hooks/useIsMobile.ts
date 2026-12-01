import { useMediaQuery } from '@mui/material';

export const useIsMobile = () => useMediaQuery('(max-width:600px)');
export const useIsTablet = () => useMediaQuery('(max-width:900px)');
export const useIsDesktop = () => useMediaQuery('(min-width:900px)');
