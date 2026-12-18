import React from 'react';
import { useTranslation } from 'react-i18next';
import { Typography } from '@mui/material';
import { toPersianDigits } from '@/utils/date';

interface PhoneDisplayProps {
  phone?: string | null;
  variant?: React.ComponentProps<typeof Typography>['variant'];
  sx?: React.ComponentProps<typeof Typography>['sx'];
  className?: string;
}

/**
 * نمایش شماره تلفن با ارقام فارسی در زبان فارسی و علامت + در سمت چپ (تراز LTR)
 * indépend از جهت صفحه (RTL/LTR).
 */
export function PhoneDisplay({ phone, variant = 'body2', sx, ...rest }: PhoneDisplayProps) {
  const { i18n } = useTranslation();
  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');

  if (!phone) {
    return <Typography component="span" variant={variant} sx={sx} {...rest}>—</Typography>;
  }

  const display = isFa ? toPersianDigits(phone) : phone;

  return (
    <Typography
      component="span"
      variant={variant}
      sx={{ display: 'inline-block', direction: 'ltr', textAlign: 'left', ...sx }}
      {...rest}
    >
      {display}
    </Typography>
  );
}

export default PhoneDisplay;
