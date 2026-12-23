import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  Toolbar,
  Container,
  Typography,
  Button,
  IconButton,
  Box,
  Menu,
  MenuItem,
  alpha,
  useTheme,
} from '@mui/material';
import {
  MenuRounded as MenuRoundedIcon,
  CloseRounded as CloseRoundedIcon,
  LoginRounded as LoginRoundedIcon,
  AppRegistration as RegisterIcon,
  ExitToApp as GoToAppIcon,
  VisibilityRounded as VisibilityRoundedIcon,
  Brightness4Rounded as DarkModeIcon,
  Brightness7Rounded as LightModeIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useRTL } from '../../contexts/RTLContext';
import { useThemeMode } from '../../contexts/ThemeModeContext';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { useSiteLogo } from '../../hooks/useSiteLogo';

const PublicAppBar: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useRTL();
  const { isDark, setMode } = useThemeMode();
  const navigate = useNavigate();
  const theme = useTheme();
  const { isAuthenticated, isGuest } = useAuth();
  const { logoSrc, setLogoError } = useSiteLogo();
  const [scrollPosition, setScrollPosition] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrollPosition(window.scrollY);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleUserMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleUserMenuClose = () => {
    setAnchorEl(null);
  };

  const publicMenuItems = isAuthenticated
    ? [
        { label: t('layout_go_to_app'), icon: <GoToAppIcon fontSize="small" />, action: () => navigate('/inbox') },
      ]
    : isGuest
    ? [
        { label: t('auth_continue_as_guest'), icon: <VisibilityRoundedIcon fontSize="small" />, action: () => navigate('/home') },
        { label: t('login'), icon: <LoginRoundedIcon fontSize="small" />, action: () => navigate('/login') },
        { label: t('register'), icon: <RegisterIcon fontSize="small" />, action: () => navigate('/register') },
      ]
    : [
        { label: t('login'), icon: <LoginRoundedIcon fontSize="small" />, action: () => navigate('/login') },
        { label: t('register'), icon: <RegisterIcon fontSize="small" />, action: () => navigate('/register') },
      ];

  return (
    <AppBar
      position="fixed"
      elevation={scrollPosition > 50 ? 4 : 0}
      sx={{
        background: scrollPosition > 50 ? alpha(theme.palette.background.paper, 0.9) : 'transparent',
        color: scrollPosition > 50 ? 'text.primary' : 'white',
        transition: 'all 0.3s ease',
        backdropFilter: scrollPosition > 50 ? 'blur(10px)' : 'none',
      }}
    >
      <Container maxWidth="lg">
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <IconButton
              sx={{ display: { xs: 'flex', md: 'none' }, color: 'inherit' }}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <CloseRoundedIcon /> : <MenuRoundedIcon />}
            </IconButton>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 'bold',
                cursor: 'pointer',
                color: scrollPosition > 50 ? 'primary.main' : 'white',
                display: 'flex',
                alignItems: 'center',
                gap: 1,
              }}
              onClick={() => navigate('/')}
            >
              <Box component="img" src={logoSrc} alt="A1 Platform" sx={{ width: 24, height: 24 }} onError={() => setLogoError(true)} />
              A1 Platform
            </Typography>
          </Box>

          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 2, alignItems: 'center' }}>
            {isAuthenticated ? (
              <Button
                color="inherit"
                startIcon={<GoToAppIcon />}
                onClick={() => navigate('/inbox')}
                sx={{
                  bgcolor: scrollPosition > 50 ? 'primary.dark' : 'rgba(255,255,255,0.2)',
                  color: scrollPosition > 50 ? 'white' : 'white',
                  '&:hover': {
                    bgcolor: scrollPosition > 50 ? 'primary.dark' : 'rgba(255,255,255,0.3)',
                  },
                }}
              >
                {t('layout_go_to_app')}
              </Button>
            ) : isGuest ? (
              <Button
                color="inherit"
                startIcon={<VisibilityRoundedIcon />}
                onClick={() => navigate('/explore')}
                sx={{
                  bgcolor: scrollPosition > 50 ? 'primary.dark' : 'rgba(255,255,255,0.2)',
                  color: scrollPosition > 50 ? 'white' : 'white',
                  '&:hover': {
                    bgcolor: scrollPosition > 50 ? 'primary.dark' : 'rgba(255,255,255,0.3)',
                  },
                }}
              >
                {t('auth_continue_as_guest')}
              </Button>
            ) : (
              <>
                <Button color="inherit" onClick={() => navigate('/login')} startIcon={<LoginRoundedIcon />}>
                  {t('login')}
                </Button>
                <Button
                  variant="contained"
                  onClick={() => navigate('/register')}
                  startIcon={<RegisterIcon />}
                  sx={{
                    bgcolor: scrollPosition > 50 ? 'primary.dark' : 'white',
                    color: scrollPosition > 50 ? 'white' : 'primary.dark',
                    '&:hover': {
                      bgcolor: scrollPosition > 50 ? 'primary.dark' : 'grey.100',
                    },
                  }}
                >
                  {t('landing_get_started')}
                </Button>
              </>
            )}
          </Box>

          <Box sx={{ display: { xs: 'none', md: 'flex' } }}>
            <LanguageSwitcher />
            <IconButton size="small" color="inherit" onClick={() => setMode(isDark ? 'light' : 'dark')} sx={{ ml: 1 }}>
              {isDark ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
            <IconButton
              size="small"
              onClick={handleUserMenuClick}
              sx={{ color: 'inherit' }}
            >
              <Typography variant="body2" sx={{ mr: 1 }}>
                {isAuthenticated ? t('layout_menu') : t('layout_menu')}
              </Typography>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleUserMenuClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              {publicMenuItems.map((item, index) => (
                <MenuItem
                  key={index}
                  onClick={() => {
                    item.action();
                    handleUserMenuClose();
                  }}
                  sx={{ minWidth: 180 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexDirection: isRTL ? 'row-reverse' : 'row' }}>
                    {item.icon}
                  </Box>
                  {item.label}
                </MenuItem>
              ))}
            </Menu>
          </Box>
        </Toolbar>
      </Container>

      {/* Mobile MenuRounded */}
      {mobileMenuOpen && (
        <Box
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            bgcolor: 'background.paper',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
            <LanguageSwitcher />
            <IconButton size="small" color="inherit" onClick={() => setMode(isDark ? 'light' : 'dark')}>
              {isDark ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
          </Box>
          {isAuthenticated ? (
            <Button
              variant="contained"
              size="large"
              onClick={() => {
                navigate('/inbox');
                setMobileMenuOpen(false);
              }}
              startIcon={<GoToAppIcon />}
            >
              {t('layout_go_to_app')}
            </Button>
          ) : isGuest ? (
            <>
              <Button
                variant="contained"
                size="large"
                onClick={() => {
                  navigate('/explore');
                  setMobileMenuOpen(false);
                }}
                startIcon={<VisibilityRoundedIcon />}
              >
                {t('auth_continue_as_guest')}
              </Button>
              <Button
                variant="text"
                size="large"
                onClick={() => {
                  navigate('/login');
                  setMobileMenuOpen(false);
                }}
                startIcon={<LoginRoundedIcon />}
              >
                {t('login')}
              </Button>
              <Button
                variant="outlined"
                size="large"
                onClick={() => {
                  navigate('/register');
                  setMobileMenuOpen(false);
                }}
                startIcon={<RegisterIcon />}
              >
                {t('landing_get_started')}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="text"
                size="large"
                onClick={() => {
                  navigate('/login');
                  setMobileMenuOpen(false);
                }}
                startIcon={<LoginRoundedIcon />}
              >
                {t('login')}
              </Button>
              <Button
                variant="contained"
                size="large"
                onClick={() => {
                  navigate('/register');
                  setMobileMenuOpen(false);
                }}
                startIcon={<RegisterIcon />}
              >
                {t('landing_get_started')}
              </Button>
            </>
          )}
          <IconButton
            sx={{ position: 'absolute', top: 20, right: 20 }}
            onClick={() => setMobileMenuOpen(false)}
          >
            <CloseRoundedIcon />
          </IconButton>
        </Box>
      )}
    </AppBar>
  );
};

export default PublicAppBar;
