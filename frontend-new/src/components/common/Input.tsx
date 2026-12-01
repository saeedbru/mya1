import React from 'react';
import TextField from '@mui/material/TextField';
import { tokens } from '../../styles/tokens';

export interface InputProps {
  label?: string;
  error?: string;
  helperText?: string;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
  fullWidth?: boolean;
}

const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  startAdornment,
  endAdornment,
  fullWidth = false,
  ...props
}) => {
  return (
    <TextField
      label={label}
      error={Boolean(error)}
      helperText={error || helperText}
      fullWidth={fullWidth}
      autoComplete="off"
      inputProps={{ autoComplete: 'off', autoFill: 'off' }}
      InputLabelProps={{ shrink: false }}
      InputProps={{
        startAdornment,
        endAdornment,
      }}
      sx={{
        '& .MuiOutlinedInput-root': {
          borderRadius: tokens.borderRadius.md,
        },
      }}
      {...props}
    />
  );
};

export default Input;
