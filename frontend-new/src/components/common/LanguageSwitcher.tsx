import React from 'react';
import { IconButton, Tooltip } from '@mui/material';
import TranslateIcon from '@mui/icons-material/Translate';
import { useTranslation } from 'react-i18next';

const LanguageSwitcher: React.FC = () => {
  const { i18n, t } = useTranslation();

  const currentLang = String(i18n.language || 'en').toLowerCase().startsWith('fa') ? 'fa' : 'en';

  const handleClick = () => {
    void i18n.changeLanguage(currentLang === 'fa' ? 'en' : 'fa');
  };

  return (
    <Tooltip title={currentLang === 'fa' ? t('english_language') : t('persian_language_name') || 'Persian'}>
      <IconButton color="inherit" onClick={handleClick} aria-label={currentLang === 'fa' ? 'Switch to English' : 'تغییر به فارسی'}>
        <TranslateIcon />
      </IconButton>
    </Tooltip>
  );
};

export default LanguageSwitcher;

