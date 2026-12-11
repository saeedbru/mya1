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
import OtpVerifyDialog from './OtpVerifyDialog';
import authService from '../services/auth.service';
import SampleTextField from '@/components/common/SampleTextField';
import i18n from '@/i18n';
import LanguageSwitcher from '@/components/common/LanguageSwitcher';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { register: registerUser, login, isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const { direction } = useRTL();
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [_userType, _setUserType] = useState<'individual' | 'legal'>('individual');
  const [captchaError, setCaptchaError] = useState<string>('');
const [otpDialogOpen, setOtpDialogOpen] = useState(false);
const [registeredEmail, setRegisteredEmail] = useState<string>('');
const [registeredPhone, setRegisteredPhone] = useState<string>('');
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
    firstName: yup.string().transform((value) => typeof value === 'string' && value.trim() === '' ? undefined : value?.trim()).when('type', { is: 'individual', then: (schema) => schema.optional().min(2, t('auth_name_min')).notRequired(), otherwise: (schema) => schema.optional() }),
    lastName: yup.string().transform((value) => typeof value === 'string' && value.trim() === '' ? undefined : value?.trim()).when('type', { is: 'individual', then: (schema) => schema.optional().min(2, t('auth_name_min')).notRequired(), otherwise: (schema) => schema.optional() }),
    companyName: yup.string().when('type', { is: 'legal', then: (schema) => schema.required(t('auth_company_required')).min(2, t('auth_name_min')), otherwise: (schema) => schema.optional() }),
    agreeToTerms: yup.boolean().oneOf([true], t('auth_terms_required')),
    captchaId: import.meta.env.DEV ? yup.string().optional() : yup.string().required(t('auth_captcha_required')),
    captchaCode: import.meta.env.DEV ? yup.string().optional() : yup.string().required(t('auth_captcha_required')),
  }).test('email-or-iranian-phone', function (values) {
    const hasIranianPhone = countryCode === '+98' && Boolean(values?.phone?.trim());
    if (values?.email?.trim() || hasIranianPhone) return true;
    return this.createError({ path: 'email', message: t('auth_email_or_iran_phone_required') });
  }), [countryCode, t]);

  React.useEffect(() => {
    void i18n.changeLanguage(countryCode === '+98' ? 'fa' : 'en');
  }, [countryCode]);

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
  const watchedPassword = watch('password');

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
      await registerUser({
        email: data.email,
        phone: fullPhone,
        password: data.password,
        type: data.type,
        locale: String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en',
        firstName: data.firstName,
        lastName: data.lastName,
        companyName: data.companyName,
        confirmPassword: data.confirmPassword,
        agreeToTerms: data.agreeToTerms,
        captchaId: data.captchaId,
        captchaCode: data.captchaCode,
      });
      setRegisteredEmail(data.email || '');
      setRegisteredPhone(fullPhone || '');
      setOtpDialogOpen(true);
    } catch (err: any) {
      const message = err.message || 'Registration failed. Please try again.';
      setError(message);
      if (err?.response?.data?.error === 'INVALID_CAPTCHA') {
        setCaptchaError(message);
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

        {(registeredEmail || registeredPhone) && !otpDialogOpen && (
          <Alert severity="info" sx={{ mt: 2, width: '100%' }} action={<Button color="inherit" size="small" onClick={() => setOtpDialogOpen(true)}>{t('auth_continue_verification')}</Button>}>
            {t('auth_contact_awaiting_verification', { contact: registeredEmail || registeredPhone })}
          </Alert>
        )}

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
                label={t('auth_user_type') || 'User Type'}
                InputLabelProps={{ shrink: true, style: { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                {...register('type')}
                error={!!errors.type}
                helperText={errors.type?.message}
                sx={{ '& .MuiInputBase-input': { textAlign: direction === 'rtl' ? 'right' : 'left' } }}
                defaultValue="individual"
                dir={direction}
              >
                <MenuItem value="individual">{t('auth_user_type_individual') || 'Individual'}</MenuItem>
                <MenuItem value="legal">{t('auth_user_type_legal') || 'Legal Entity'}</MenuItem>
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
                  label={t('auth_company_name') || 'Company Name'}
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
                    onChange={(e) => { const nextCode = e.target.value; setCountryCode(nextCode); void i18n.changeLanguage(nextCode === '+98' ? 'fa' : 'en'); }}
                  >
                    <MenuItem value="+98">+98 (IR)</MenuItem>
                    <MenuItem value="+1">+1 (US)</MenuItem>
                    <MenuItem value="+44">+44 (UK)</MenuItem>
                    <MenuItem value="+90">+90 (TR)</MenuItem>
                    <MenuItem value="+964">+964 (IQ)</MenuItem>
                    <MenuItem value="+93">+93 (AF)</MenuItem>
                    <MenuItem value="+355">+355 (AL)</MenuItem>
                    <MenuItem value="+213">+213 (DZ)</MenuItem>
                    <MenuItem value="+684">+684 (AS)</MenuItem>
                    <MenuItem value="+376">+376 (AD)</MenuItem>
                    <MenuItem value="+244">+244 (AO)</MenuItem>
                    <MenuItem value="+1264">+1264 (AI)</MenuItem>
                    <MenuItem value="+672">+672 (AQ)</MenuItem>
                    <MenuItem value="+54">+54 (AR)</MenuItem>
                    <MenuItem value="+374">+374 (AM)</MenuItem>
                    <MenuItem value="+297">+297 (AW)</MenuItem>
                    <MenuItem value="+61">+61 (AU)</MenuItem>
                    <MenuItem value="+43">+43 (AT)</MenuItem>
                    <MenuItem value="+994">+994 (AZ)</MenuItem>
                    <MenuItem value="+1242">+1242 (BS)</MenuItem>
                    <MenuItem value="+973">+973 (BH)</MenuItem>
                    <MenuItem value="+880">+880 (BD)</MenuItem>
                    <MenuItem value="+1246">+1246 (BB)</MenuItem>
                    <MenuItem value="+375">+375 (BY)</MenuItem>
                    <MenuItem value="+32">+32 (BE)</MenuItem>
                    <MenuItem value="+501">+501 (BZ)</MenuItem>
                    <MenuItem value="+229">+229 (BJ)</MenuItem>
                    <MenuItem value="+1441">+1441 (BM)</MenuItem>
                    <MenuItem value="+975">+975 (BT)</MenuItem>
                    <MenuItem value="+591">+591 (BO)</MenuItem>
                    <MenuItem value="+387">+387 (BA)</MenuItem>
                    <MenuItem value="+267">+267 (BW)</MenuItem>
                    <MenuItem value="+55">+55 (BR)</MenuItem>
                    <MenuItem value="+246">+246 (IO)</MenuItem>
                    <MenuItem value="+673">+673 (BN)</MenuItem>
                    <MenuItem value="+359">+359 (BG)</MenuItem>
                    <MenuItem value="+226">+226 (BF)</MenuItem>
                    <MenuItem value="+257">+257 (BI)</MenuItem>
                    <MenuItem value="+855">+855 (KH)</MenuItem>
                    <MenuItem value="+237">+237 (CM)</MenuItem>
                    <MenuItem value="+238">+238 (CV)</MenuItem>
                    <MenuItem value="+1345">+1345 (KY)</MenuItem>
                    <MenuItem value="+236">+236 (CF)</MenuItem>
                    <MenuItem value="+235">+235 (TD)</MenuItem>
                    <MenuItem value="+56">+56 (CL)</MenuItem>
                    <MenuItem value="+86">+86 (CN)</MenuItem>
                    <MenuItem value="+57">+57 (CO)</MenuItem>
                    <MenuItem value="+269">+269 (KM)</MenuItem>
                    <MenuItem value="+242">+242 (CG)</MenuItem>
                    <MenuItem value="+243">+243 (CD)</MenuItem>
                    <MenuItem value="+682">+682 (CK)</MenuItem>
                    <MenuItem value="+506">+506 (CR)</MenuItem>
                    <MenuItem value="+385">+385 (HR)</MenuItem>
                    <MenuItem value="+53">+53 (CU)</MenuItem>
                    <MenuItem value="+357">+357 (CY)</MenuItem>
                    <MenuItem value="+420">+420 (CZ)</MenuItem>
                    <MenuItem value="+45">+45 (DK)</MenuItem>
                    <MenuItem value="+253">+253 (DJ)</MenuItem>
                    <MenuItem value="+1767">+1767 (DM)</MenuItem>
                    <MenuItem value="+1809">+1809 (DO)</MenuItem>
                    <MenuItem value="+593">+593 (EC)</MenuItem>
                    <MenuItem value="+20">+20 (EG)</MenuItem>
                    <MenuItem value="+503">+503 (SV)</MenuItem>
                    <MenuItem value="+240">+240 (GQ)</MenuItem>
                    <MenuItem value="+291">+291 (ER)</MenuItem>
                    <MenuItem value="+372">+372 (EE)</MenuItem>
                    <MenuItem value="+251">+251 (ET)</MenuItem>
                    <MenuItem value="+500">+500 (FK)</MenuItem>
                    <MenuItem value="+298">+298 (FO)</MenuItem>
                    <MenuItem value="+679">+679 (FJ)</MenuItem>
                    <MenuItem value="+358">+358 (FI)</MenuItem>
                    <MenuItem value="+33">+33 (FR)</MenuItem>
                    <MenuItem value="+594">+594 (GF)</MenuItem>
                    <MenuItem value="+689">+689 (PF)</MenuItem>
                    <MenuItem value="+262">+262 (RE)</MenuItem>
                    <MenuItem value="+241">+241 (GA)</MenuItem>
                    <MenuItem value="+220">+220 (GM)</MenuItem>
                    <MenuItem value="+995">+995 (GE)</MenuItem>
                    <MenuItem value="+49">+49 (DE)</MenuItem>
                    <MenuItem value="+233">+233 (GH)</MenuItem>
                    <MenuItem value="+350">+350 (GI)</MenuItem>
                    <MenuItem value="+30">+30 (GR)</MenuItem>
                    <MenuItem value="+299">+299 (GL)</MenuItem>
                    <MenuItem value="+1473">+1473 (GD)</MenuItem>
                    <MenuItem value="+590">+590 (GP)</MenuItem>
                    <MenuItem value="+1671">+1671 (GU)</MenuItem>
                    <MenuItem value="+502">+502 (GT)</MenuItem>
                    <MenuItem value="+224">+224 (GN)</MenuItem>
                    <MenuItem value="+245">+245 (GW)</MenuItem>
                    <MenuItem value="+592">+592 (GY)</MenuItem>
                    <MenuItem value="+509">+509 (HT)</MenuItem>
                    <MenuItem value="+504">+504 (HN)</MenuItem>
                    <MenuItem value="+852">+852 (HK)</MenuItem>
                    <MenuItem value="+36">+36 (HU)</MenuItem>
                    <MenuItem value="+354">+354 (IS)</MenuItem>
                    <MenuItem value="+91">+91 (IN)</MenuItem>
                    <MenuItem value="+62">+62 (ID)</MenuItem>
                    <MenuItem value="+98">+98 (IR)</MenuItem>
                    <MenuItem value="+964">+964 (IQ)</MenuItem>
                    <MenuItem value="+353">+353 (IE)</MenuItem>
                    <MenuItem value="+972">+972 (IL)</MenuItem>
                    <MenuItem value="+39">+39 (IT)</MenuItem>
                    <MenuItem value="+1876">+1876 (JM)</MenuItem>
                    <MenuItem value="+81">+81 (JP)</MenuItem>
                    <MenuItem value="+962">+962 (JO)</MenuItem>
                    <MenuItem value="+7">+7 (KZ)</MenuItem>
                    <MenuItem value="+254">+254 (KE)</MenuItem>
                    <MenuItem value="+686">+686 (KI)</MenuItem>
                    <MenuItem value="+965">+965 (KW)</MenuItem>
                    <MenuItem value="+996">+996 (KG)</MenuItem>
                    <MenuItem value="+856">+856 (LA)</MenuItem>
                    <MenuItem value="+371">+371 (LV)</MenuItem>
                    <MenuItem value="+961">+961 (LB)</MenuItem>
                    <MenuItem value="+266">+266 (LS)</MenuItem>
                    <MenuItem value="+231">+231 (LR)</MenuItem>
                    <MenuItem value="+218">+218 (LY)</MenuItem>
                    <MenuItem value="+423">+423 (LI)</MenuItem>
                    <MenuItem value="+370">+370 (LT)</MenuItem>
                    <MenuItem value="+352">+352 (LU)</MenuItem>
                    <MenuItem value="+261">+261 (MG)</MenuItem>
                    <MenuItem value="+265">+265 (MW)</MenuItem>
                    <MenuItem value="+60">+60 (MY)</MenuItem>
                    <MenuItem value="+960">+960 (MV)</MenuItem>
                    <MenuItem value="+223">+223 (ML)</MenuItem>
                    <MenuItem value="+356">+356 (MT)</MenuItem>
                    <MenuItem value="+692">+692 (MH)</MenuItem>
                    <MenuItem value="+596">+596 (MQ)</MenuItem>
                    <MenuItem value="+222">+222 (MR)</MenuItem>
                    <MenuItem value="+230">+230 (MU)</MenuItem>
                    <MenuItem value="+262">+262 (YT)</MenuItem>
                    <MenuItem value="+52">+52 (MX)</MenuItem>
                    <MenuItem value="+377">+377 (MC)</MenuItem>
                    <MenuItem value="+976">+976 (MN)</MenuItem>
                    <MenuItem value="+382">+382 (ME)</MenuItem>
                    <MenuItem value="+1664">+1664 (MS)</MenuItem>
                    <MenuItem value="+212">+212 (MA)</MenuItem>
                    <MenuItem value="+258">+258 (MZ)</MenuItem>
                    <MenuItem value="+95">+95 (MM)</MenuItem>
                    <MenuItem value="+264">+264 (NA)</MenuItem>
                    <MenuItem value="+674">+674 (NR)</MenuItem>
                    <MenuItem value="+977">+977 (NP)</MenuItem>
                    <MenuItem value="+31">+31 (NL)</MenuItem>
                    <MenuItem value="+687">+687 (NC)</MenuItem>
                    <MenuItem value="+64">+64 (NZ)</MenuItem>
                    <MenuItem value="+505">+505 (NI)</MenuItem>
                    <MenuItem value="+227">+227 (NE)</MenuItem>
                    <MenuItem value="+234">+234 (NG)</MenuItem>
                    <MenuItem value="+683">+683 (NU)</MenuItem>
                    <MenuItem value="+850">+850 (KP)</MenuItem>
                    <MenuItem value="+389">+389 (MK)</MenuItem>
                    <MenuItem value="+1670">+1670 (MP)</MenuItem>
                    <MenuItem value="+47">+47 (NO)</MenuItem>
                    <MenuItem value="+968">+968 (OM)</MenuItem>
                    <MenuItem value="+92">+92 (PK)</MenuItem>
                    <MenuItem value="+680">+680 (PW)</MenuItem>
                    <MenuItem value="+970">+970 (PS)</MenuItem>
                    <MenuItem value="+507">+507 (PA)</MenuItem>
                    <MenuItem value="+675">+675 (PG)</MenuItem>
                    <MenuItem value="+595">+595 (PY)</MenuItem>
                    <MenuItem value="+51">+51 (PE)</MenuItem>
                    <MenuItem value="+63">+63 (PH)</MenuItem>
                    <MenuItem value="+48">+48 (PL)</MenuItem>
                    <MenuItem value="+351">+351 (PT)</MenuItem>
                    <MenuItem value="+1787">+1787 (PR)</MenuItem>
                    <MenuItem value="+974">+974 (QA)</MenuItem>
                    <MenuItem value="+40">+40 (RO)</MenuItem>
                    <MenuItem value="+7">+7 (RU)</MenuItem>
                    <MenuItem value="+250">+250 (RW)</MenuItem>
                    <MenuItem value="+290">+290 (SH)</MenuItem>
                    <MenuItem value="+1869">+1869 (KN)</MenuItem>
                    <MenuItem value="+1758">+1758 (LC)</MenuItem>
                    <MenuItem value="+590">+590 (BL)</MenuItem>
                    <MenuItem value="+590">+590 (MF)</MenuItem>
                    <MenuItem value="+508">+508 (PM)</MenuItem>
                    <MenuItem value="+1784">+1784 (VC)</MenuItem>
                    <MenuItem value="+685">+685 (WS)</MenuItem>
                    <MenuItem value="+378">+378 (SM)</MenuItem>
                    <MenuItem value="+239">+239 (ST)</MenuItem>
                    <MenuItem value="+966">+966 (SA)</MenuItem>
                    <MenuItem value="+221">+221 (SN)</MenuItem>
                    <MenuItem value="+381">+381 (RS)</MenuItem>
                    <MenuItem value="+248">+248 (SC)</MenuItem>
                    <MenuItem value="+232">+232 (SL)</MenuItem>
                    <MenuItem value="+65">+65 (SG)</MenuItem>
                    <MenuItem value="+421">+421 (SK)</MenuItem>
                    <MenuItem value="+386">+386 (SI)</MenuItem>
                    <MenuItem value="+677">+677 (SB)</MenuItem>
                    <MenuItem value="+252">+252 (SO)</MenuItem>
                    <MenuItem value="+27">+27 (ZA)</MenuItem>
                    <MenuItem value="+82">+82 (KR)</MenuItem>
                    <MenuItem value="+211">+211 (SS)</MenuItem>
                    <MenuItem value="+34">+34 (ES)</MenuItem>
                    <MenuItem value="+94">+94 (LK)</MenuItem>
                    <MenuItem value="+249">+249 (SD)</MenuItem>
                    <MenuItem value="+597">+597 (SR)</MenuItem>
                    <MenuItem value="+268">+268 (SZ)</MenuItem>
                    <MenuItem value="+46">+46 (SE)</MenuItem>
                    <MenuItem value="+41">+41 (CH)</MenuItem>
                    <MenuItem value="+963">+963 (SY)</MenuItem>
                    <MenuItem value="+886">+886 (TW)</MenuItem>
                    <MenuItem value="+992">+992 (TJ)</MenuItem>
                    <MenuItem value="+255">+255 (TZ)</MenuItem>
                    <MenuItem value="+66">+66 (TH)</MenuItem>
                    <MenuItem value="+228">+228 (TG)</MenuItem>
                    <MenuItem value="+690">+690 (TK)</MenuItem>
                    <MenuItem value="+676">+676 (TO)</MenuItem>
                    <MenuItem value="+216">+216 (TN)</MenuItem>
                    <MenuItem value="+90">+90 (TR)</MenuItem>
                    <MenuItem value="+993">+993 (TM)</MenuItem>
                    <MenuItem value="+1649">+1649 (TC)</MenuItem>
                    <MenuItem value="+688">+688 (TV)</MenuItem>
                    <MenuItem value="+256">+256 (UG)</MenuItem>
                    <MenuItem value="+380">+380 (UA)</MenuItem>
                    <MenuItem value="+971">+971 (AE)</MenuItem>
                    <MenuItem value="+44">+44 (GB)</MenuItem>
                    <MenuItem value="+1">+1 (US)</MenuItem>
                    <MenuItem value="+598">+598 (UY)</MenuItem>
                    <MenuItem value="+998">+998 (UZ)</MenuItem>
                    <MenuItem value="+678">+678 (VU)</MenuItem>
                    <MenuItem value="+58">+58 (VE)</MenuItem>
                    <MenuItem value="+84">+84 (VN)</MenuItem>
                    <MenuItem value="+1284">+1284 (VG)</MenuItem>
                    <MenuItem value="+1340">+1340 (VI)</MenuItem>
                    <MenuItem value="+681">+681 (WF)</MenuItem>
                    <MenuItem value="+967">+967 (YE)</MenuItem>
                    <MenuItem value="+260">+260 (ZM)</MenuItem>
                    <MenuItem value="+263">+263 (ZW)</MenuItem>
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
                {t('auth_password_hint') || 'At least 8 characters with uppercase, lowercase, and number'}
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
                label={t('auth_agree_terms')}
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
<OtpVerifyDialog
        open={otpDialogOpen}
        onClose={() => setOtpDialogOpen(false)}
        email={registeredEmail || undefined}
        onVerified={async () => {
          const identifier = registeredEmail || registeredPhone;
          if (identifier && watchedPassword) {
            await login(identifier, watchedPassword);
          }
        }}
        phone={registeredPhone || undefined}
        onInitialSend={(method) => authService.requestOTP({ email: method === 'email' ? registeredEmail || undefined : undefined, phone: method === 'phone' ? registeredPhone || undefined : undefined, locale: String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en', initial: true })}
        onResend={(method) => authService.requestOTP({ email: method === 'email' ? registeredEmail || undefined : undefined, phone: method === 'phone' ? registeredPhone || undefined : undefined, locale: String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en' })}
        onRequestEmail={registeredPhone ? (email) => authService.requestPendingEmail({ phone: registeredPhone, email, locale: String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en' }).then(() => setRegisteredEmail(email)) : undefined}
        onChangeEmail={registeredEmail ? (newEmail) => authService.changePendingEmail({ email: registeredEmail, newEmail, password: watchedPassword || '', locale: String(i18n.language || 'fa').toLowerCase().startsWith('fa') ? 'fa' : 'en' }).then(() => setRegisteredEmail(newEmail)) : undefined}
      />
    </Container>
  );
};

export default Register;

