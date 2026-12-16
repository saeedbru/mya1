import React, { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import StandardDialog from './StandardDialog';
import { useAuth } from '../../features/auth/context/AuthContext';
import { detectBrowserLocale } from '../../utils/locale';

const POPUP_SEEN_KEY = 'locale-popup-seen';

const markPopupSeen = () => {
  try {
    localStorage.setItem(POPUP_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
};

const LanguageSuggestionDialog: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();
  const [open, setOpen] = useState(false);
  const suggestedLocale = detectBrowserLocale();

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    try {
      if (localStorage.getItem('locale') || localStorage.getItem(POPUP_SEEN_KEY)) return;
    } catch {
      return;
    }
    setOpen(true);
  }, [isAuthenticated, isLoading]);

  const handleSelect = (locale: 'fa' | 'en') => {
    try {
      localStorage.setItem('locale', locale);
      localStorage.setItem('locale-explicit', 'true');
    } catch {
      // ignore storage errors
    }
    markPopupSeen();
    void i18n.changeLanguage(locale);
    setOpen(false);
  };

  const handleClose = () => {
    markPopupSeen();
    setOpen(false);
  };

  return (
    <StandardDialog
      open={open}
      onClose={handleClose}
      title={t('language_first_visit_title')}
      size="xs"
    >
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {t('language_first_visit_description')}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Button
          fullWidth
          variant={suggestedLocale === 'fa' ? 'contained' : 'outlined'}
          sx={{ minHeight: 44 }}
          onClick={() => handleSelect('fa')}
        >
          {t('persian_language_name')}
        </Button>
        <Button
          fullWidth
          variant={suggestedLocale === 'en' ? 'contained' : 'outlined'}
          sx={{ minHeight: 44 }}
          onClick={() => handleSelect('en')}
        >
          {t('english_language')}
        </Button>
      </Box>
    </StandardDialog>
  );
};

export default LanguageSuggestionDialog;
