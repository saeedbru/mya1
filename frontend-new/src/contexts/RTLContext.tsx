import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';
import { useTheme, ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';

interface RTLContextValue {
  isRTL: boolean;
  direction: 'ltr' | 'rtl';
  toggleDirection: () => void;
}

const RTLContext = createContext<RTLContextValue>({
  isRTL: true,
  direction: 'rtl',
  toggleDirection: () => {},
});

// eslint-disable-next-line react-refresh/only-export-components -- context hook consumed app-wide; moving it would require changing many import paths
export const useRTL = (): RTLContextValue => {
  const context = useContext(RTLContext);
  if (!context) {
    throw new Error('useRTL must be used within an RTLProvider');
  }
  return context;
};

interface RTLProviderProps {
  children: React.ReactNode;
}

const RTLProvider: React.FC<RTLProviderProps> = ({ children }) => {
  const { i18n } = useTranslation();
  const [isRTL, setIsRTL] = useState(() => String(i18n.language || 'fa').toLowerCase() === 'fa');
  const direction = isRTL ? 'rtl' : 'ltr';
  const parentTheme = useTheme();

  const toggleDirection = useCallback(() => {
    setIsRTL((prev) => !prev);
  }, []);

  useEffect(() => {
    const applyRtl = (lng: string) => {
      const loc = String(lng || i18n.language || 'fa').toLowerCase();
      setIsRTL(loc === 'fa');
    };
    applyRtl(i18n.language || 'en');
    const onChange = (lng: string) => applyRtl(lng);
    i18n.on('languageChanged', onChange);
    return () => {
      i18n.off('languageChanged', onChange);
    };
  }, [i18n]);

  const rtlTheme = useMemo(() => {
    return {
      ...parentTheme,
      direction,
    };
  }, [parentTheme, direction]);

  return (
    <RTLContext.Provider value={{ isRTL, direction, toggleDirection }}>
      <MuiThemeProvider theme={rtlTheme}>
        {children}
      </MuiThemeProvider>
    </RTLContext.Provider>
  );
};

export default RTLProvider;
