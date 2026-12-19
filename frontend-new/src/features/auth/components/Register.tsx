import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  Button,
  TextField,
  Typography,
  Container, Avatar,
  CssBaseline,
  FormControlLabel,
  Checkbox,
  Link,
  Grid,
  Alert,
  CircularProgress,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
} from '@mui/material';
import { PersonAdd } from '@mui/icons-material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { RegisterFormData } from '../types/auth.types';
import { useTranslation } from 'react-i18next';
import { useRTL } from '@/contexts/RTLContext';
import Captcha from './Captcha';
import SampleTextField from '@/components/common/SampleTextField';
import i18n from '@/i18n';
import { detectBrowserLocale, hasExplicitLocale } from '@/utils/locale';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';

const COMMON_COUNTRIES = [
  { code: '+98', label: '+98 (Iran)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+90', label: '+90 (Turkey)' },
  { code: '+964', label: '+964 (Iraq)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+966', label: '+966 (Saudi Arabia)' },
  { code: '+974', label: '+974 (Qatar)' },
  { code: '+965', label: '+965 (Kuwait)' },
  { code: '+973', label: '+973 (Bahrain)' },
  { code: '+968', label: '+968 (Oman)' },
  { code: '+20', label: '+20 (Egypt)' },
  { code: '+962', label: '+962 (Jordan)' },
  { code: '+961', label: '+961 (Lebanon)' },
  { code: '+972', label: '+972 (Israel)' },
];

const OTHER_COUNTRIES = [
  { code: '+93', label: '+93 (Afghanistan)' },
  { code: '+355', label: '+355 (Albania)' },
  { code: '+213', label: '+213 (Algeria)' },
  { code: '+684', label: '+684 (American Samoa)' },
  { code: '+376', label: '+376 (Andorra)' },
  { code: '+244', label: '+244 (Angola)' },
  { code: '+1264', label: '+1264 (Anguilla)' },
  { code: '+672', label: '+672 (Antarctica)' },
  { code: '+54', label: '+54 (Argentina)' },
  { code: '+374', label: '+374 (Armenia)' },
  { code: '+297', label: '+297 (Aruba)' },
  { code: '+61', label: '+61 (Australia)' },
  { code: '+43', label: '+43 (Austria)' },
  { code: '+994', label: '+994 (Azerbaijan)' },
  { code: '+1242', label: '+1242 (Bahamas)' },
  { code: '+880', label: '+880 (Bangladesh)' },
  { code: '+1246', label: '+1246 (Barbados)' },
  { code: '+375', label: '+375 (Belarus)' },
  { code: '+32', label: '+32 (Belgium)' },
  { code: '+501', label: '+501 (Belize)' },
  { code: '+229', label: '+229 (Benin)' },
  { code: '+1441', label: '+1441 (Bermuda)' },
  { code: '+975', label: '+975 (Bhutan)' },
  { code: '+591', label: '+591 (Bolivia)' },
  { code: '+387', label: '+387 (Bosnia and Herzegovina)' },
  { code: '+267', label: '+267 (Botswana)' },
  { code: '+55', label: '+55 (Brazil)' },
  { code: '+246', label: '+246 (British Indian Ocean Territory)' },
  { code: '+673', label: '+673 (Brunei)' },
  { code: '+359', label: '+359 (Bulgaria)' },
  { code: '+226', label: '+226 (Burkina Faso)' },
  { code: '+257', label: '+257 (Burundi)' },
  { code: '+855', label: '+855 (Cambodia)' },
  { code: '+237', label: '+237 (Cameroon)' },
  { code: '+238', label: '+238 (Cape Verde)' },
  { code: '+1345', label: '+1345 (Cayman Islands)' },
  { code: '+236', label: '+236 (Central African Republic)' },
  { code: '+235', label: '+235 (Chad)' },
  { code: '+56', label: '+56 (Chile)' },
  { code: '+86', label: '+86 (China)' },
  { code: '+57', label: '+57 (Colombia)' },
  { code: '+269', label: '+269 (Comoros)' },
  { code: '+242', label: '+242 (Congo)' },
  { code: '+243', label: '+243 (DR Congo)' },
  { code: '+682', label: '+682 (Cook Islands)' },
  { code: '+506', label: '+506 (Costa Rica)' },
  { code: '+385', label: '+385 (Croatia)' },
  { code: '+53', label: '+53 (Cuba)' },
  { code: '+357', label: '+357 (Cyprus)' },
  { code: '+420', label: '+420 (Czech Republic)' },
  { code: '+45', label: '+45 (Denmark)' },
  { code: '+253', label: '+253 (Djibouti)' },
  { code: '+1767', label: '+1767 (Dominica)' },
  { code: '+1809', label: '+1809 (Dominican Republic)' },
  { code: '+593', label: '+593 (Ecuador)' },
  { code: '+503', label: '+503 (El Salvador)' },
  { code: '+240', label: '+240 (Equatorial Guinea)' },
  { code: '+291', label: '+291 (Eritrea)' },
  { code: '+372', label: '+372 (Estonia)' },
  { code: '+251', label: '+251 (Ethiopia)' },
  { code: '+500', label: '+500 (Falkland Islands)' },
  { code: '+298', label: '+298 (Faroe Islands)' },
  { code: '+679', label: '+679 (Fiji)' },
  { code: '+358', label: '+358 (Finland)' },
  { code: '+33', label: '+33 (France)' },
  { code: '+594', label: '+594 (French Guiana)' },
  { code: '+689', label: '+689 (French Polynesia)' },
  { code: '+262', label: '+262 (Réunion)' },
  { code: '+241', label: '+241 (Gabon)' },
  { code: '+220', label: '+220 (Gambia)' },
  { code: '+995', label: '+995 (Georgia)' },
  { code: '+49', label: '+49 (Germany)' },
  { code: '+233', label: '+233 (Ghana)' },
  { code: '+350', label: '+350 (Gibraltar)' },
  { code: '+30', label: '+30 (Greece)' },
  { code: '+299', label: '+299 (Greenland)' },
  { code: '+1473', label: '+1473 (Grenada)' },
  { code: '+590', label: '+590 (Guadeloupe)' },
  { code: '+1671', label: '+1671 (Guam)' },
  { code: '+502', label: '+502 (Guatemala)' },
  { code: '+224', label: '+224 (Guinea)' },
  { code: '+245', label: '+245 (Guinea-Bissau)' },
  { code: '+592', label: '+592 (Guyana)' },
  { code: '+509', label: '+509 (Haiti)' },
  { code: '+504', label: '+504 (Honduras)' },
  { code: '+852', label: '+852 (Hong Kong)' },
  { code: '+36', label: '+36 (Hungary)' },
  { code: '+354', label: '+354 (Iceland)' },
  { code: '+91', label: '+91 (India)' },
  { code: '+62', label: '+62 (Indonesia)' },
  { code: '+353', label: '+353 (Ireland)' },
  { code: '+39', label: '+39 (Italy)' },
  { code: '+1876', label: '+1876 (Jamaica)' },
  { code: '+81', label: '+81 (Japan)' },
  { code: '+7', label: '+7 (Kazakhstan)' },
  { code: '+254', label: '+254 (Kenya)' },
  { code: '+686', label: '+686 (Kiribati)' },
  { code: '+996', label: '+996 (Kyrgyzstan)' },
  { code: '+856', label: '+856 (Laos)' },
  { code: '+371', label: '+371 (Latvia)' },
  { code: '+266', label: '+266 (Lesotho)' },
  { code: '+231', label: '+231 (Liberia)' },
  { code: '+218', label: '+218 (Libya)' },
  { code: '+423', label: '+423 (Liechtenstein)' },
  { code: '+370', label: '+370 (Lithuania)' },
  { code: '+352', label: '+352 (Luxembourg)' },
  { code: '+261', label: '+261 (Madagascar)' },
  { code: '+265', label: '+265 (Malawi)' },
  { code: '+60', label: '+60 (Malaysia)' },
  { code: '+960', label: '+960 (Maldives)' },
  { code: '+223', label: '+223 (Mali)' },
  { code: '+356', label: '+356 (Malta)' },
  { code: '+692', label: '+692 (Marshall Islands)' },
  { code: '+596', label: '+596 (Martinique)' },
  { code: '+222', label: '+222 (Mauritania)' },
  { code: '+230', label: '+230 (Mauritius)' },
  { code: '+52', label: '+52 (Mexico)' },
  { code: '+377', label: '+377 (Monaco)' },
  { code: '+976', label: '+976 (Mongolia)' },
  { code: '+382', label: '+382 (Montenegro)' },
  { code: '+1664', label: '+1664 (Montserrat)' },
  { code: '+212', label: '+212 (Morocco)' },
  { code: '+258', label: '+258 (Mozambique)' },
  { code: '+95', label: '+95 (Myanmar)' },
  { code: '+264', label: '+264 (Namibia)' },
  { code: '+674', label: '+674 (Nauru)' },
  { code: '+977', label: '+977 (Nepal)' },
  { code: '+31', label: '+31 (Netherlands)' },
  { code: '+687', label: '+687 (New Caledonia)' },
  { code: '+64', label: '+64 (New Zealand)' },
  { code: '+505', label: '+505 (Nicaragua)' },
  { code: '+227', label: '+227 (Niger)' },
  { code: '+234', label: '+234 (Nigeria)' },
  { code: '+683', label: '+683 (Niue)' },
  { code: '+850', label: '+850 (North Korea)' },
  { code: '+389', label: '+389 (North Macedonia)' },
  { code: '+1670', label: '+1670 (Northern Mariana Islands)' },
  { code: '+47', label: '+47 (Norway)' },
  { code: '+92', label: '+92 (Pakistan)' },
  { code: '+680', label: '+680 (Palau)' },
  { code: '+970', label: '+970 (Palestine)' },
  { code: '+507', label: '+507 (Panama)' },
  { code: '+675', label: '+675 (Papua New Guinea)' },
  { code: '+595', label: '+595 (Paraguay)' },
  { code: '+51', label: '+51 (Peru)' },
  { code: '+63', label: '+63 (Philippines)' },
  { code: '+48', label: '+48 (Poland)' },
  { code: '+351', label: '+351 (Portugal)' },
  { code: '+1787', label: '+1787 (Puerto Rico)' },
  { code: '+40', label: '+40 (Romania)' },
  { code: '+250', label: '+250 (Rwanda)' },
  { code: '+290', label: '+290 (Saint Helena)' },
  { code: '+1869', label: '+1869 (Saint Kitts and Nevis)' },
  { code: '+1758', label: '+1758 (Saint Lucia)' },
  { code: '+508', label: '+508 (Saint Pierre and Miquelon)' },
  { code: '+1784', label: '+1784 (Saint Vincent and the Grenadines)' },
  { code: '+685', label: '+685 (Samoa)' },
  { code: '+378', label: '+378 (San Marino)' },
  { code: '+239', label: '+239 (São Tomé and Príncipe)' },
  { code: '+221', label: '+221 (Senegal)' },
  { code: '+381', label: '+381 (Serbia)' },
  { code: '+248', label: '+248 (Seychelles)' },
  { code: '+232', label: '+232 (Sierra Leone)' },
  { code: '+65', label: '+65 (Singapore)' },
  { code: '+421', label: '+421 (Slovakia)' },
  { code: '+386', label: '+386 (Slovenia)' },
  { code: '+677', label: '+677 (Solomon Islands)' },
  { code: '+252', label: '+252 (Somalia)' },
  { code: '+27', label: '+27 (South Africa)' },
  { code: '+82', label: '+82 (South Korea)' },
  { code: '+211', label: '+211 (South Sudan)' },
  { code: '+34', label: '+34 (Spain)' },
  { code: '+94', label: '+94 (Sri Lanka)' },
  { code: '+249', label: '+249 (Sudan)' },
  { code: '+597', label: '+597 (Suriname)' },
  { code: '+268', label: '+268 (Eswatini)' },
  { code: '+46', label: '+46 (Sweden)' },
  { code: '+41', label: '+41 (Switzerland)' },
  { code: '+963', label: '+963 (Syria)' },
  { code: '+886', label: '+886 (Taiwan)' },
  { code: '+992', label: '+992 (Tajikistan)' },
  { code: '+255', label: '+255 (Tanzania)' },
  { code: '+66', label: '+66 (Thailand)' },
  { code: '+228', label: '+228 (Togo)' },
  { code: '+690', label: '+690 (Tokelau)' },
  { code: '+676', label: '+676 (Tonga)' },
  { code: '+216', label: '+216 (Tunisia)' },
  { code: '+993', label: '+993 (Turkmenistan)' },
  { code: '+1649', label: '+1649 (Turks and Caicos Islands)' },
  { code: '+688', label: '+688 (Tuvalu)' },
  { code: '+256', label: '+256 (Uganda)' },
  { code: '+380', label: '+380 (Ukraine)' },
  { code: '+598', label: '+598 (Uruguay)' },
  { code: '+998', label: '+998 (Uzbekistan)' },
  { code: '+678', label: '+678 (Vanuatu)' },
  { code: '+58', label: '+58 (Venezuela)' },
  { code: '+84', label: '+84 (Vietnam)' },
  { code: '+1284', label: '+1284 (British Virgin Islands)' },
  { code: '+1340', label: '+1340 (US Virgin Islands)' },
  { code: '+681', label: '+681 (Wallis and Futuna)' },
  { code: '+967', label: '+967 (Yemen)' },
  { code: '+260', label: '+260 (Zambia)' },
  { code: '+263', label: '+263 (Zimbabwe)' },
];

const ALL_COUNTRIES = [...COMMON_COUNTRIES, ...OTHER_COUNTRIES];

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { register: registerUser, isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const { direction } = useRTL();
const [error, setError] = useState<string>('');
const [isLoading, setIsLoading] = useState(false);
const [_userType, _setUserType] = useState<'individual' | 'legal'>('individual');
const [captchaError, setCaptchaError] = useState<string>('');
const [countryCode, setCountryCode] = useState('+98');
  const registerSchema = useMemo(() => yup.object().shape({
    email: yup.string().trim().transform((value) => value || undefined).email(t('auth_email_invalid')).when('phone', {
      is: (phone: string | undefined) => countryCode === '+98' && Boolean(phone?.trim()),
      then: (schema) => schema.optional(),
      otherwise: (schema) => schema.required(t('auth_email_required')),
    }),
    phone: yup.string().transform((value) => value?.trim() || undefined).optional().test('phone-format', t('auth_phone_invalid'), (value) => {
      if (!value) return true;
      const compact = value.replace(/[\s()-]/g, '');
      if (compact.startsWith('+')) return /^\+[1-9]\d{7,14}$/.test(compact);
      const digits = compact.replace(/\D/g, '');
      if (countryCode === '+98') return /^(0?9)\d{9}$/.test(digits);
      const countryDigits = countryCode.replace(/\D/g, '');
      const internationalDigits = digits.startsWith(countryDigits) ? digits : `${countryDigits}${digits}`;
      return /^\d{8,15}$/.test(internationalDigits) && /^[1-9]/.test(internationalDigits);
    }),
    password: yup.string().min(8, t('auth_password_min')).matches(/[A-Z]/, t('auth_password_upper')).matches(/[a-z]/, t('auth_password_lower')).matches(/[0-9]/, t('auth_password_number')).required(t('auth_password_required')),
    confirmPassword: yup.string().oneOf([yup.ref('password')], t('auth_password_mismatch')).required(t('auth_confirm_password_required')),
    type: yup.string().oneOf(['individual', 'legal']).optional().default('individual'),
    firstName: yup.string().transform((value) => typeof value === 'string' && value.trim() === '' ? undefined : value?.trim()).when('type', { is: 'individual', then: (schema) => schema.optional().min(2, t('auth_name_min')), otherwise: (schema) => schema.optional() }),
    lastName: yup.string().transform((value) => typeof value === 'string' && value.trim() === '' ? undefined : value?.trim()).when('type', { is: 'individual', then: (schema) => schema.optional().min(2, t('auth_name_min')), otherwise: (schema) => schema.optional() }),
    companyName: yup.string().when('type', { is: 'legal', then: (schema) => schema.required(t('auth_company_required')).min(2, t('auth_name_min')), otherwise: (schema) => schema.optional() }),
    agreeToTerms: yup.boolean().oneOf([true], t('auth_terms_required')),
    captchaId: yup.string().required(t('auth_captcha_required')),
    captchaCode: yup.string().required(t('auth_captcha_required')),
  }).test('email-or-phone', function (values) {
    const email = values?.email?.trim();
    const phone = values?.phone?.trim();
    if (email) return true;
    if (phone && countryCode === '+98') return true;
    if (phone) return this.createError({ path: 'email', message: t('auth_email_required_for_non_iranian_phone') });
    return this.createError({ path: 'email', message: t('auth_email_or_iran_phone_required') });
  }), [countryCode, t]);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/inbox');
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<RegisterFormData>({
    resolver: yupResolver(registerSchema) as any,
    defaultValues: {
      type: 'individual',
      email: '',
      phone: '',
    },
  });

  const watchedType = watch('type');

  const handleCaptchaChange = (id: string, code: string) => {
    setValue('captchaId', id);
    setValue('captchaCode', code);
    setCaptchaError('');
  };

  const normalizeEnteredPhone = (value?: string) => {
    if (!value?.trim()) return undefined;
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (trimmed.startsWith('+')) return `+${digits}`;

    const countryDigits = countryCode.replace(/\D/g, '');
    let nationalNumber = digits;
    if (countryCode === '+98' && nationalNumber.startsWith('0')) {
      nationalNumber = nationalNumber.slice(1);
    }
    if (nationalNumber.startsWith(countryDigits)) return `+${nationalNumber}`;
    return `${countryCode}${nationalNumber}`;
  };

  const onSubmit = async (data: RegisterFormData) => {
    setError('');
    setIsLoading(true);
    setCaptchaError('');

    try {
      const fullPhone = normalizeEnteredPhone(data.phone);
      const result = await registerUser({
        email: data.email,
        phone: fullPhone,
        password: data.password,
        type: data.type,
        locale: hasExplicitLocale() ? (String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en') : undefined,
        detectedLocale: detectBrowserLocale(),
        firstName: data.firstName,
        lastName: data.lastName,
        companyName: data.companyName,
        confirmPassword: data.confirmPassword,
        agreeToTerms: data.agreeToTerms,
        captchaId: data.captchaId,
        captchaCode: data.captchaCode,
      });
      navigate(`/verify-otp?email=${encodeURIComponent(data.email || '')}&phone=${encodeURIComponent(fullPhone || '')}`, {
        state: {
          delivery: result?.delivery,
          smsDeliveryFailed: result?.smsDeliveryFailed,
          emailDeliveryFailed: result?.emailDeliveryFailed,
        },
      });
    } catch (err: any) {
      const message = err.message || t('auth_registration_failed');
      setError(message);
      if (err?.response?.data?.error === 'INVALID_CAPTCHA') {
        setCaptchaError(message);
      } else if (err?.response?.data?.error === 'OTP_RESEND_TOO_SOON') {
        setError(err.response.data.message || t('auth_otp_resend_too_soon'));
      }
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <Container component="main" maxWidth="xs">
      <CssBaseline />
      <Box
        sx={{
          marginTop: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Box sx={{ alignSelf: 'flex-end', mr: 1 }}><LanguageSwitcher /></Box>
        <Avatar sx={{ m: 1, bgcolor: 'secondary.main' }}>
          <PersonAdd />
        </Avatar>
        <Typography component="h1" variant="h5">
          {t('auth_sign_up')}
        </Typography>

        {error && !captchaError && (
          <Alert severity="error" sx={{ mt: 2, width: '100%' }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ mt: 1, direction }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                select
                fullWidth
                id="type"
                label={t('auth_user_type')}
                InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                {...register('type')}
                error={!!errors.type}
                helperText={errors.type?.message}
                sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                defaultValue="individual"
                dir={direction}
              >
                <MenuItem value="individual">{t('auth_user_type_individual')}</MenuItem>
                <MenuItem value="legal">{t('auth_user_type_legal')}</MenuItem>
              </TextField>
            </Grid>
            {watchedType === 'individual' && (
              <>
                <Grid item xs={12} sm={6}>
                  <TextField
                    autoComplete="given-name"
                    fullWidth
                    id="firstName"
                    label={t('auth_first_name')}
                    InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                    autoFocus
                    {...register('firstName')}
                    error={!!errors.firstName}
                    helperText={errors.firstName?.message}
                    sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    id="lastName"
                    label={t('auth_last_name')}
                    InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                    autoComplete="family-name"
                    {...register('lastName')}
                    error={!!errors.lastName}
                    helperText={errors.lastName?.message}
                    sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                  />
                </Grid>
              </>
            )}
            {watchedType === 'legal' && (
              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  id="companyName"
                  label={t('auth_company_name')}
                  InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                  autoComplete="organization"
                  {...register('companyName')}
                  error={!!errors.companyName}
                  helperText={errors.companyName?.message}
                  sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                />
              </Grid>
            )}
            <Grid item xs={12}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block', textAlign: direction === 'rtl' ? 'right' : 'left' }}>
                {countryCode === '+98' && Boolean(watch('phone')?.trim()) ? t('auth_iran_sms_verification_hint') : t('auth_email_verification_hint')}
              </Typography>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                <FormControl sx={{ minWidth: 160 }}>
                  <InputLabel id="country-code-label" shrink>{t('country_code')}</InputLabel>
                  <Select
                    labelId="country-code-label"
                    id="country-code"
                    value={countryCode}
                    label={t('country_code')}
                    onChange={(e) => { const nextCode = e.target.value; setCountryCode(nextCode); }}
                  >
                    {ALL_COUNTRIES.map((c) => (
                      <MenuItem key={c.code} value={c.code}>
                        {c.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <SampleTextField
                  fullWidth
                  id="phone"
                  label={t('auth_phone_number_optional')}
                  InputLabelProps={{ shrink: true }}
                  autoComplete="tel"
                  sample="912***1111"
                  {...register('phone')}
                  error={!!errors.phone}
                  helperText={errors.phone?.message}
                  inputProps={{ dir: 'ltr', style: { direction: 'ltr', textAlign: 'left' } }}
                />
              </Box>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                id="email"
                label={`${t('auth_email_address')}${countryCode === '+98' && Boolean(watch('phone')?.trim()) ? '' : ' *'}`}
                InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                autoComplete="email"
                {...register('email')}
                error={!!errors.email}
                helperText={errors.email?.message}
                sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                required
                fullWidth
                label={t('auth_password')}
                InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                type="password"
                id="password"
                autoComplete="new-password"
                {...register('password')}
                error={!!errors.password}
                helperText={errors.password?.message}
                sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', textAlign: direction === 'rtl' ? 'right' : 'left' }}>
                {t('auth_password_hint')}
              </Typography>
            </Grid>
            <Grid item xs={12}>
              <TextField
                required
                fullWidth
                label={t('auth_confirm_password')}
                InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                type="password"
                id="confirmPassword"
                autoComplete="new-password"
                {...register('confirmPassword')}
                error={!!errors.confirmPassword}
                helperText={errors.confirmPassword?.message}
                sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Checkbox
                    {...register('agreeToTerms')}
                    color="primary"
                  />
                }
                label={
                  <Typography component="span" variant="body2">
                    {t('auth_agree_terms_prefix')}
                    <Link
                      component={RouterLink}
                      to="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      underline="hover"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {t('auth_agree_terms_link')}
                    </Link>
                    {t('auth_agree_terms_suffix')}
                  </Typography>
                }
              />
              {errors.agreeToTerms && (
                <Typography variant="caption" color="error">
                  {errors.agreeToTerms.message}
                </Typography>
              )}
            </Grid>
            <Grid item xs={12} sx={{ display: 'flex', justifyContent: 'center' }}>
              <Captcha
                onChange={handleCaptchaChange}
                error={captchaError || errors.captchaCode?.message}
              />
            </Grid>
            <input type="hidden" {...register('captchaId')} />
            <input type="hidden" {...register('captchaCode')} />
            {errors.captchaId && !captchaError && (
              <Typography variant="caption" color="error" sx={{ display: 'block', textAlign: 'center' }}>
                {errors.captchaId.message}
              </Typography>
            )}
            {errors.captchaCode && !captchaError && (
              <Typography variant="caption" color="error" sx={{ display: 'block', textAlign: 'center' }}>
                {errors.captchaCode.message}
              </Typography>
            )}
          </Grid>
          <Button
            type="submit"
            fullWidth
            variant="contained"
            sx={{ mt: 3, mb: 2 }}
            disabled={isLoading}
          >
            {isLoading ? <CircularProgress size={24} /> : t('auth_sign_up')}
          </Button>
          <Grid container justifyContent="flex-end">
            <Grid item>
              <Link component={RouterLink} to="/login" variant="body2">
                {t('auth_already_have_account')}
              </Link>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </Container>
  );
};

export default Register;

