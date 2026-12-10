import React from 'react';
import { Box,
  FormHelperText, Typography, TextField } from '@mui/material';
import DatePicker from 'react-multi-date-picker';
import DateObject from 'react-date-object';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import gregorian from 'react-date-object/calendars/gregorian';
import gregorian_en from 'react-date-object/locales/gregorian_en';
import { getCurrentLanguage } from '../../../constants/projectDomainTranslations';
import { toYmd } from '../../../utils/date';

export interface DateInputL10nProps {
  value?: string | null;
  size?: 'small' | 'medium';
  onChange?: (value: string) => void;
  label?: string;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  inputProps?: any;
  showHint?: boolean;
  showTopLabel?: boolean;
  sx?: any;
}

const DateInputL10n: React.FC<DateInputL10nProps> = ({
  value,
  size = 'small',
  onChange,
  label,
  disabled = false,
  error = false,
  helperText,
  inputProps,
  showHint = true,
  showTopLabel = true,
  sx,
}) => {
  const locale = getCurrentLanguage();
  const isFa = String(locale || '').toLowerCase().startsWith('fa');

  const handleChange = (val: string) => {
    onChange && onChange(val || '');
  };

  const createPickerValue = () => {
    if (!value) return null;
    try {
      const [y, m, d] = value.split('-').map((x) => parseInt(x, 10));
      if (!y || !m || !d) return null;
      const base = new DateObject({ calendar: gregorian, locale: gregorian_en, year: y, month: m, day: d });
      if (isFa) {
        return base.convert(persian).setLocale(persian_fa);
      }
      return base;
    } catch {
      return null;
    }
  };

  const pickerValue = createPickerValue();

  const handlePickerChange = (val: any) => {
    try {
      let formatted = '';
      if (isFa) {
        const g = val?.convert(gregorian)?.setLocale(gregorian_en);
        formatted = g?.format('YYYY-MM-DD') || '';
      } else {
        const g = val?.setLocale(gregorian_en);
        formatted = g?.format('YYYY-MM-DD') || '';
      }
      handleChange(formatted);
    } catch {
      handleChange('');
    }
  };

  const calendar = isFa ? persian : gregorian;
  const localeObj = isFa ? persian_fa : gregorian_en;
  const format = isFa ? 'YYYY/MM/DD' : 'YYYY-MM-DD';

  const renderCustomInput = (
    inputValue: string,
    openCalendar: () => void,
    handleValueChange: (e: React.ChangeEvent) => void
  ) => {
    return (
      <TextField
        {...inputProps}
        label={label}
        value={inputValue || value || ''}
        disabled={disabled}
        error={error}
        helperText={error ? helperText : undefined}
        size="small"
        fullWidth
        onClick={openCalendar}
        onChange={(e) => {
          handleValueChange(e);
        }}
      />
    );
  };

  return (
    <Box sx={sx}>
      <DatePicker
        value={pickerValue}
        onChange={handlePickerChange}
        calendar={calendar}
        locale={localeObj}
        format={format}
        disabled={disabled}
        render={renderCustomInput}
        portal
        zIndex={9999}
      />
      {showHint && value && !error && isFa && (
        <FormHelperText sx={{ mt: 0.5, textAlign: 'right', direction: 'rtl' }}>
          {toYmd(value)}
        </FormHelperText>
      )}
      {error && helperText && (
        <FormHelperText error sx={{ mt: 0.5 }}>
          {helperText}
        </FormHelperText>
      )}
    </Box>
  );
};

export default DateInputL10n;

