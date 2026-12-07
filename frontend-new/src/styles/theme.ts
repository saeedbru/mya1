import { createTheme, ThemeOptions } from '@mui/material/styles';
import { tokens } from './tokens';

const baseThemeOptions: ThemeOptions = {
  typography: {
    fontFamily: tokens.typography.fontFamily,
    h1: {
      fontSize: tokens.typography.fontSize['4xl'],
      fontWeight: tokens.typography.fontWeight.bold,
      lineHeight: tokens.typography.lineHeight.tight,
    },
    h2: {
      fontSize: tokens.typography.fontSize['3xl'],
      fontWeight: tokens.typography.fontWeight.bold,
      lineHeight: tokens.typography.lineHeight.tight,
    },
    h3: {
      fontSize: tokens.typography.fontSize['2xl'],
      fontWeight: tokens.typography.fontWeight.semibold,
      lineHeight: tokens.typography.lineHeight.tight,
    },
    h4: {
      fontSize: tokens.typography.fontSize.xl,
      fontWeight: tokens.typography.fontWeight.semibold,
      lineHeight: tokens.typography.lineHeight.tight,
    },
    h5: {
      fontSize: tokens.typography.fontSize.lg,
      fontWeight: tokens.typography.fontWeight.medium,
      lineHeight: tokens.typography.lineHeight.normal,
    },
    h6: {
      fontSize: tokens.typography.fontSize.base,
      fontWeight: tokens.typography.fontWeight.medium,
      lineHeight: tokens.typography.lineHeight.normal,
    },
    body1: {
      fontSize: tokens.typography.fontSize.base,
      lineHeight: tokens.typography.lineHeight.normal,
    },
    body2: {
      fontSize: tokens.typography.fontSize.sm,
      lineHeight: tokens.typography.lineHeight.normal,
    },
    button: {
      textTransform: 'none',
      fontWeight: tokens.typography.fontWeight.medium,
    },
  },
  shape: {
    borderRadius: parseInt(tokens.borderRadius.md),
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: tokens.borderRadius.md,
          textTransform: 'none',
          fontWeight: tokens.typography.fontWeight.medium,
          padding: `${tokens.spacing[1]} ${tokens.spacing[3]}`,
          gap: tokens.spacing[1],
        },
        contained: {
          boxShadow: tokens.shadows.sm,
          '&:hover': {
            boxShadow: tokens.shadows.md,
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: tokens.borderRadius.lg,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: tokens.borderRadius.sm,
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: tokens.shadows.sm,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: `1px solid ${tokens.colors.border.light}`,
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: tokens.borderRadius.md,
          margin: `${tokens.spacing[0.5]} ${tokens.spacing[1]}`,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: tokens.borderRadius.lg,
          boxShadow: tokens.shadows['2xl'],
          backgroundImage: 'none',
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: `linear-gradient(135deg, ${tokens.colors.primary[500]}10 0%, ${tokens.colors.primary[500]}05 100%)`,
          borderBottom: `1px solid ${tokens.colors.border.light}`,
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '16px',
          paddingTop: '20px',
          '@media (min-width: 600px)': {
            padding: '24px',
            paddingTop: '28px',
          },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          padding: '8px 16px 16px',
          paddingTop: 0,
          gap: '12px',
          '@media (min-width: 600px)': {
            padding: '8px 24px 24px',
          },
        },
      },
    },
    MuiFormControl: {
      defaultProps: {
        variant: 'outlined',
      },
    },
    MuiTextField: {
      defaultProps: {
        autoComplete: 'off',
      },
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: tokens.borderRadius.md,
          },
        },
      },
    },
  },
};

export const lightTheme = createTheme({
  ...baseThemeOptions,
  palette: {
    mode: 'light',
    primary: {
      main: tokens.colors.primary[500],
      light: tokens.colors.primary[300],
      dark: tokens.colors.primary[700],
      contrastText: '#ffffff',
    },
    secondary: {
      main: tokens.colors.secondary[500],
      light: tokens.colors.secondary[300],
      dark: tokens.colors.secondary[700],
      contrastText: '#ffffff',
    },
    success: {
      main: tokens.colors.success[500],
      light: tokens.colors.success[300],
      dark: tokens.colors.success[700],
    },
    warning: {
      main: tokens.colors.warning[500],
      light: tokens.colors.warning[300],
      dark: tokens.colors.warning[700],
    },
    error: {
      main: tokens.colors.error[500],
      light: tokens.colors.error[300],
      dark: tokens.colors.error[700],
    },
    info: {
      main: '#2196f3',
      light: '#64b5f6',
      dark: '#1976d2',
    },
    background: {
      default: tokens.colors.background.default,
      paper: tokens.colors.background.paper,
    },
    text: {
      primary: tokens.colors.text.primary,
      secondary: tokens.colors.text.secondary,
      disabled: tokens.colors.text.disabled,
    },
    grey: tokens.colors.grey,
    divider: tokens.colors.border.light,
    action: {
      hover: 'rgba(0, 0, 0, 0.04)',
      selected: 'rgba(0, 0, 0, 0.08)',
      disabledBackground: 'rgba(0, 0, 0, 0.12)',
    },
  },
  shadows: [
    tokens.shadows.none,
    tokens.shadows.xs,
    tokens.shadows.sm,
    tokens.shadows.md,
    tokens.shadows.lg,
    tokens.shadows.xl,
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
    tokens.shadows['2xl'],
  ],
});

export const darkTheme = createTheme({
  ...baseThemeOptions,
  palette: {
    mode: 'dark',
    primary: {
      main: tokens.colors.primary[300],
      light: tokens.colors.primary[400],
      dark: tokens.colors.primary[600],
      contrastText: '#000000',
    },
    secondary: {
      main: tokens.colors.secondary[300],
      light: tokens.colors.secondary[400],
      dark: tokens.colors.secondary[600],
      contrastText: '#000000',
    },
    success: {
      main: tokens.colors.success[400],
      light: tokens.colors.success[500],
      dark: tokens.colors.success[300],
    },
    warning: {
      main: tokens.colors.warning[400],
      light: tokens.colors.warning[500],
      dark: tokens.colors.warning[300],
    },
    error: {
      main: tokens.colors.error[400],
      light: tokens.colors.error[500],
      dark: tokens.colors.error[300],
    },
    info: {
      main: '#42a5f5',
      light: '#64b5f6',
      dark: '#1976d2',
    },
    background: {
      default: tokens.colors.background.dark,
      paper: tokens.colors.background.darkPaper,
    },
    text: {
      primary: tokens.colors.text.darkPrimary,
      secondary: tokens.colors.text.darkSecondary,
      disabled: tokens.colors.text.darkDisabled,
    },
    grey: tokens.colors.grey,
    divider: tokens.colors.border.dark,
    action: {
      hover: 'rgba(255, 255, 255, 0.08)',
      selected: 'rgba(255, 255, 255, 0.16)',
      disabledBackground: 'rgba(255, 255, 255, 0.12)',
    },
  },
  shadows: [
    tokens.shadows.none,
    tokens.shadows.dark.xs,
    tokens.shadows.dark.sm,
    tokens.shadows.dark.md,
    tokens.shadows.dark.lg,
    tokens.shadows.dark.xl,
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
    tokens.shadows.dark['2xl'],
  ],
});

export type ThemeMode = 'light' | 'dark' | 'auto';

export const getTheme = (mode: ThemeMode) => {
  if (mode === 'auto') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? darkTheme : lightTheme;
  }
  return mode === 'dark' ? darkTheme : lightTheme;
};

export type Theme = typeof lightTheme;
