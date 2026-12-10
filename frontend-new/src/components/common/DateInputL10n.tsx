import React from 'react';
import { Box,
  FormHelperText, Typography, TextField } from '@mui/material';
import DatePicker from 'react-multi-date-picker';
import DateObject from 'react-date-object';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import gregorian from 'react-date-object/calendars/gregorian';
import gregorian_en from 'react-date-object/locales/gregorian_en';
import { getCurrentLanguage } from '../../constants/projectDomainTranslations';
import { toYmd } from '../../utils/date';

export interface DateInputL10nProps {
  value?: string | null;
  onChange: (date: string | null) => void;
  label?: string;
  locale?: string;
  _locale?: string;
  size?: 'small' | 'medium';
  showTopLabel?: boolean;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  disabled?: boolean;
  error?: boolean;
  helperText?: string;
  sx?: any;
}

const DateInputL10n: React.FC<DateInputL10nProps> = ({
  value,
  onChange,
  label = 'تاریخ',
  _locale,
  size = 'small',
  inputProps,
  disabled = false,
  error = false,
  helperText,
  sx,
}) => {
  const currentLocale = getCurrentLanguage();
  const isFa = String(currentLocale || '').toLowerCase().startsWith('fa');

  const handleChange = (val: string) => {
    onChange(val || null);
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
        size="small"
        fullWidth
        sx={{ '& input': { textAlign: isFa ? 'right !important' : 'left !important' } }}
        label={label}
        value={inputValue || value || ''}
        disabled={disabled}
        error={error}
        helperText={error ? helperText : undefined}
        onClick={openCalendar}
        onChange={(e) => {
          handleValueChange(e);
        }}
        InputLabelProps={{ shrink: true }}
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
      {error && helperText && (
        <FormHelperText error sx={{ mt: 0.5 }}>
          {helperText}
        </FormHelperText>
      )}
    </Box>
  );
};

export default DateInputL10n;


