import React, { useState, useEffect } from 'react';
import MuiAppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import InputBase from '@mui/material/InputBase';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Avatar from '@mui/material/Avatar';
import Badge from '@mui/material/Badge';
import Divider from '@mui/material/Divider';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useUserStore } from '../../features/users/store/user.store';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import AccountCircleRoundedIcon from '@mui/icons-material/AccountCircleRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { tokens } from '../../styles/tokens';
import { useRTL } from '../../contexts/RTLContext';
import settingsService from '../../features/settings/services/settings.service';
import { normalizeAvatarUrl } from '../../utils/api';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const AppBar: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useRTL();
  const navigate = useNavigate();
  const { user, logout, isGuest } = useAuth();
  const { profile } = useUserStore();
  const [userMenuAnchorEl, setUserMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);

  const userMenuOpen = Boolean(userMenuAnchorEl);

  useEffect(() => {
    const loadLogo = async () => {
      try {
        const data = await settingsService.getSystemLogo();
        if (data?.logo) {
          setLogoUrl(data.logo);
        }
      } catch (err) {
        console.error('Failed to load logo:', err);
      }
    };
    loadLogo();
  }, []);

  const handleUserMenuClick = (event: React.MouseEvent<HTMLElement>) => {
    setUserMenuAnchorEl(event.currentTarget);
  };

  const handleUserMenuClose = () => {
    setUserMenuAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
    handleUserMenuClose();
  };

  const handleSearch = () => {
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  return (
    <MuiAppBar position="fixed" sx={{ backgroundColor: tokens.colors.primary[800] }}>
      <Toolbar sx={{ justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
            <Box component="img" src={logoError || !logoUrl ? '/logo.svg' : `${API_BASE}${logoUrl}`} alt="A1 Platform" sx={{ height: 32, width: 'auto' }} onError={() => setLogoError(true)} />
          </Link>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, justifyContent: 'center', maxWidth: 600 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: tokens.borderRadius.md, px: 1, py: 0.5 }}>
            <ManageSearchRoundedIcon sx={{ color: 'rgba(255,255,255,0.7)', mr: 0.5 }} />
            <InputBase
              placeholder={t('layout_search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              autoComplete="off"
              sx={{ color: 'white', width: 200, '& input::placeholder': { color: 'rgba(255,255,255,0.5)' } }}
            />
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <IconButton color="inherit" component={Link} to="/settings" size="small">
            <SettingsRoundedIcon fontSize="small" />
          </IconButton>
          <IconButton color="inherit" onClick={() => navigate('/inbox')} size="small">
            <Badge color="secondary" badgeContent={0}>
              <InboxRoundedIcon fontSize="small" />
            </Badge>
          </IconButton>
          {!user && (
            <IconButton color="inherit" component={Link} to="/login" size="small">
              <LoginRoundedIcon fontSize="small" />
            </IconButton>
          )}
          {user && (
            <IconButton color="inherit" onClick={handleLogout} size="small">
              <LogoutRoundedIcon fontSize="small" />
            </IconButton>
          )}
          {!isGuest ? (
            <IconButton
              size="large"
              aria-label={t('account_of_current_user') || 'حساب کاربر فعلی'}
              aria-controls="user-menu-appbar"
              aria-haspopup="true"
              onClick={handleUserMenuClick}
              color="inherit"
            >
              <Avatar src={normalizeAvatarUrl(profile?.avatar || user?.avatar, profile?.id || user?.id)} sx={{ width: 32, height: 32 }}>
                {profile?.firstName?.[0] || user?.firstName?.[0] || user?.email?.[0]}
              </Avatar>
            </IconButton>
          ) : (
            <IconButton
              size="large"
              aria-label={t('guest') || 'مهمان'}
              color="inherit"
              disabled
            >
              <Avatar src={normalizeAvatarUrl(profile?.avatar || user?.avatar, profile?.id || user?.id)} sx={{ width: 32, height: 32 }}>
                {profile?.firstName?.[0] || user?.firstName?.[0] || user?.email?.[0]}
              </Avatar>
            </IconButton>
          )}
          {!isGuest && (
            <Menu
              id="user-menu-appbar"
              anchorEl={userMenuAnchorEl}
              anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
              keepMounted
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              open={userMenuOpen}
              onClose={handleUserMenuClose}
            >
              <MenuItem component={Link} to="/profile" onClick={handleUserMenuClose}>
                {!isRTL ? <AccountCircleRoundedIcon fontSize="small" sx={{ mr: 1 }} /> : null}
                {t('layout_profile')}
                {isRTL ? <AccountCircleRoundedIcon fontSize="small" sx={{ ml: 1 }} /> : null}
              </MenuItem>
              <MenuItem component={Link} to="/settings" onClick={handleUserMenuClose}>
                {!isRTL ? <SettingsRoundedIcon fontSize="small" sx={{ mr: 1 }} /> : null}
                {t('layout_settings')}
                {isRTL ? <SettingsRoundedIcon fontSize="small" sx={{ ml: 1 }} /> : null}
              </MenuItem>
              <Divider />
              <MenuItem onClick={handleLogout}>
                {!isRTL ? <LogoutRoundedIcon fontSize="small" sx={{ mr: 1 }} /> : null}
                {t('layout_logout')}
                {isRTL ? <LogoutRoundedIcon fontSize="small" sx={{ ml: 1 }} /> : null}
              </MenuItem>
            </Menu>
          )}
        </Box>
      </Toolbar>
    </MuiAppBar>
  );
};

export default AppBar;
