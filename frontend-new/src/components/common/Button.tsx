import React from 'react';
import MuiButton, { ButtonProps as MuiButtonProps } from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { tokens } from '../../styles/tokens';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  children?: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
}

const variantMap: Record<string, MuiButtonProps['variant']> = {
  primary: 'contained',
  secondary: 'contained',
  outline: 'outlined',
  ghost: 'text',
  danger: 'contained',
};

const colorMap: Record<string, MuiButtonProps['color']> = {
  primary: 'primary',
  secondary: 'secondary',
  outline: 'primary',
  ghost: 'primary',
  danger: 'error',
};

const sizeMap: Record<string, MuiButtonProps['size']> = {
  sm: 'small',
  md: 'medium',
  lg: 'large',
};

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  children,
  disabled,
  onClick,
  type,
  ...props
}) => {
  const muiVariant = variantMap[variant];
  return (
    <MuiButton
      variant={muiVariant}
      color={colorMap[variant]}
      size={sizeMap[size]}
      disabled={disabled || loading}
      fullWidth={fullWidth}
      onClick={onClick}
      type={type}
      startIcon={loading ? <CircularProgress size={16} color="inherit" /> : icon}
      sx={{
        borderRadius: tokens.borderRadius.md,
        textTransform: 'none',
        fontWeight: tokens.typography.fontWeight.medium,
        padding: size === 'sm' ? `${tokens.spacing[0.5]} ${tokens.spacing[2]}` : size === 'lg' ? `${tokens.spacing[1.5]} ${tokens.spacing[4]}` : `${tokens.spacing[1]} ${tokens.spacing[3]}`,
        boxShadow: muiVariant === 'contained' ? tokens.shadows.sm : 'none',
        '&:hover': {
          boxShadow: muiVariant === 'contained' ? tokens.shadows.md : 'none',
        },
      }}
      {...props}
    >
      {children}
    </MuiButton>
  );
};

export default Button;
