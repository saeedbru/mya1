import { createTheme } from "@mui/material/styles";

const primaryMain = "#3a99f8";
const primaryDark = "#1976d2";
const surface = "#232b33";
const border = "#2f3b45";
const textPrimary = "#e0e0e0";
const textSecondary = "#9db2c7";

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: primaryMain,
      dark: primaryDark,
    },
    secondary: {
      main: "#a5c8f7",
      dark: "#7fb3f5",
    },
    background: {
      default: "#1b232a",
      paper: "#1f2830",
    },
    text: {
      primary: textPrimary,
      secondary: textSecondary,
    },
    divider: border,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          borderRadius: 8,
          fontWeight: 600,
        },
        contained: {
          color: "#fff",
          backgroundImage: `linear-gradient(135deg, ${primaryMain} 0%, ${primaryDark} 100%)`,
          boxShadow: "0 4px 10px rgba(0,0,0,0.25)",
          "&:hover": {
            filter: "brightness(1.05)",
            boxShadow: "0 6px 14px rgba(0,0,0,0.35)",
          },
          "&.Mui-disabled": {
            backgroundImage: "none",
            backgroundColor: "#2a3946",
            color: "#8aa2b8",
          },
        },
        outlined: {
          border: "1px solid transparent",
          backgroundImage: `linear-gradient(${surface}, ${surface}), linear-gradient(135deg, ${primaryMain} 0%, ${primaryDark} 100%)`,
          backgroundOrigin: "border-box",
          backgroundClip: "padding-box, border-box",
          color: textPrimary,
          "&:hover": {
            filter: "brightness(1.05)",
            backgroundImage: `linear-gradient(${surface}, ${surface}), linear-gradient(135deg, ${primaryMain} 0%, ${primaryDark} 100%)`,
          },
          "&.Mui-disabled": {
            backgroundImage: `linear-gradient(${surface}, ${surface}), linear-gradient(135deg, #2a3946 0%, #1f2f45 100%)`,
            color: "#8aa2b8",
          },
        },
        text: {
          backgroundImage: `linear-gradient(135deg, ${primaryMain} 0%, ${primaryDark} 100%)`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          WebkitTextFillColor: "transparent",
          color: "transparent",
          "&:hover": {
            opacity: 0.9,
            backgroundImage: `linear-gradient(135deg, ${primaryMain} 0%, ${primaryDark} 100%)`,
            backgroundColor: "transparent",
          },
          "&.Mui-disabled": {
            backgroundImage: "none",
            WebkitTextFillColor: "#8aa2b8",
            color: "#8aa2b8",
          },
        },
      },
    },
    MuiCheckbox: {
      defaultProps: {
        color: "primary",
      },
      styleOverrides: {
        root: {
          color: textSecondary,
          "&.Mui-checked": {
            color: primaryMain,
          },
          "&:hover": {
            backgroundColor: "rgba(58,153,248,0.08)",
          },
        },
      },
    },
    MuiRadio: {
      defaultProps: {
        color: "primary",
      },
      styleOverrides: {
        root: {
          color: textSecondary,
          "&.Mui-checked": {
            color: primaryMain,
          },
          "&:hover": {
            backgroundColor: "rgba(58,153,248,0.08)",
          },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          "&.Mui-checked": {
            color: primaryMain,
            "& + .MuiSwitch-track": {
              backgroundColor: primaryMain,
            },
          },
        },
        track: {
          backgroundColor: border,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          "& .MuiInputBase-root": {
            color: textPrimary,
            backgroundColor: surface,
          },
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: border,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: primaryMain,
          },
          "& .MuiFormLabel-root": { color: textSecondary },
          "& .MuiFormLabel-root.Mui-focused": { color: primaryMain },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          color: textPrimary,
          backgroundColor: surface,
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: border,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: primaryMain,
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: textSecondary,
          "&.Mui-focused": { color: primaryMain },
        },
      },
    },
  },
});

export default theme;
