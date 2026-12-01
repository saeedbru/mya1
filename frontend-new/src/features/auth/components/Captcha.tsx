import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  CircularProgress,
  TextField
} from '@mui/material';
import { Refresh } from '@mui/icons-material';
import authService from '../services/auth.service';

interface CaptchaProps {
  onChange?: (id: string, code: string) => void;
  error?: string;
}

const Captcha: React.FC<CaptchaProps> = ({ onChange, error }) => {
  const [id, setId] = useState('');
  const [svg, setSvg] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const { t } = useTranslation();
  const idRef = useRef(id);
  const loadedRef = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Use ref to avoid stale closure and prevent unnecessary reloads
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => { idRef.current = id; }, [id]);

  const loadCaptcha = useCallback(async () => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    setLoading(true);
    setFetchError(null);
    try {
      const data = await authService.getCaptcha();
      setId(data.id);
      setSvg(data.svg);
      setInputValue('');
      onChangeRef.current?.(data.id, '');
    } catch (err: any) {
      console.error('Failed to load CAPTCHA', err);
      setSvg('');
      setId('');
      const errorMessage = err?.message || 'Failed to load CAPTCHA';
      const isRateLimited = err?.response?.status === 429 || errorMessage.includes('429');

      if (isRateLimited) {
        setFetchError('CAPTCHA rate limited. Auto-retry in 5s...');
        retryTimeoutRef.current = setTimeout(() => {
          loadedRef.current = false;
          loadCaptcha();
        }, 5000);
      } else {
        setFetchError('Could not load CAPTCHA');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
      loadedRef.current = false;
    };
  }, [loadCaptcha]);

  const handleRefresh = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    loadedRef.current = false;
    loadCaptcha();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    onChange?.(idRef.current, val);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          p: 1,
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: 'background.paper',
          width: '100%',
          maxWidth: 280,
          overflow: 'hidden'
        }}
      >
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 60,
            minWidth: 180,
            '& img': { maxWidth: '100%', height: 'auto' },
            '& svg': { maxWidth: '100%', height: 'auto', display: 'block' }
          }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        {loading && (
          <CircularProgress size={20} sx={{ position: 'absolute' }} />
        )}
        <Button
          size="small"
          variant="text"
          onClick={handleRefresh}
          disabled={loading}
          sx={{ minWidth: 'auto', p: 0.5 }}
          title={t('refresh_captcha')}
        >
          <Refresh fontSize="small" />
        </Button>
      </Box>
      {(fetchError || error) && (
        <TextField
          size="small"
          label={t('enter_captcha')}
          value={inputValue}
          onChange={handleInputChange}
          error
          helperText={fetchError || error}
          inputProps={{ maxLength: 6, autoComplete: 'off' }}
          sx={{ maxWidth: 280 }}
        />
      )}
      {!fetchError && !error && (
        <TextField
          size="small"
          label={t('enter_captcha')}
          value={inputValue}
          onChange={handleInputChange}
          inputProps={{ maxLength: 6, autoComplete: 'off' }}
          sx={{ maxWidth: 280 }}
        />
      )}
    </Box>
  );
};

export default Captcha;
