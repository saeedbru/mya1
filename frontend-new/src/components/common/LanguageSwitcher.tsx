import React from 'react';
import {
  IconButton,
  Menu,
  MenuItem, ListItemText,
  Tooltip,
} from '@mui/material';
import TranslateIcon from '@mui/icons-material/Translate';
import { useTranslation } from 'react-i18next';

const LanguageSwitcher: React.FC = () => {
  const { i18n, t } = useTranslation();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);

  const currentLang = String(i18n.language || 'en').toLowerCase().startsWith('fa') ? 'fa' : 'en';

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLanguageChange = (lang: string) => {
    i18n.changeLanguage(lang);
    handleClose();
  };

  return (
    <>
      <Tooltip title={t('settings_language') || 'Language'}>
        <IconButton color="inherit" onClick={handleClick}>
          <TranslateIcon />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
      >
        <MenuItem onClick={() => handleLanguageChange('en')} selected={currentLang === 'en'}>
          <ListItemText>{t('english_language')}</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleLanguageChange('fa')} selected={currentLang === 'fa'}>
          <ListItemText>{t('persian_language_name') || 'Persian'}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
};

export default LanguageSwitcher;

