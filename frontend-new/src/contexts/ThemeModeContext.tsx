import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react';
import { ThemeProvider as MuiThemeProvider, useTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { lightTheme, getTheme, ThemeMode } from '../styles/theme';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  theme: ReturnType<typeof useTheme>;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'auto',
  setMode: () => {},
  theme: lightTheme,
  isDark: false,
});

// eslint-disable-next-line react-refresh/only-export-components -- context hook consumed app-wide; moving it would require changing many import paths
export const useThemeMode = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeMode must be used within a ThemeModeProvider');
  }
  return context;
};

interface ThemeModeProviderProps {
  children: React.ReactNode;
  defaultMode?: ThemeMode;
}

const THEME_STORAGE_KEY = 'a1-theme-mode';

const ThemeModeProvider: React.FC<ThemeModeProviderProps> = ({ children, defaultMode = 'auto' }) => {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'auto') {
      return stored;
    }
    return defaultMode;
  });

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    localStorage.setItem(THEME_STORAGE_KEY, newMode);
  }, []);

  const theme = useMemo(() => getTheme(mode), [mode]);

  const isDark = theme.palette.mode === 'dark';

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (mode === 'auto') {
        setModeState('auto');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [mode]);

  const value = useMemo(() => ({
    mode,
    setMode,
    theme,
    isDark,
  }), [mode, setMode, theme, isDark]);

  return (
    <ThemeContext.Provider value={value}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
};

export default ThemeModeProvider;
