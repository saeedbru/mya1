import React, { useState, useEffect, useCallback } from 'react';
import { AppBar as MuiAppBar, Toolbar, Box, Badge, IconButton, Tooltip, Avatar, Menu, MenuItem, Divider, Typography, Fab } from '@mui/material';
import ManageSearchRoundedIcon from '@mui/icons-material/ManageSearchRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import LibraryBooksRoundedIcon from '@mui/icons-material/LibraryBooksRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import MenuOpenRoundedIcon from '@mui/icons-material/MenuOpenRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import CameraAltRoundedIcon from '@mui/icons-material/CameraAltRounded';

import AccountCircleRoundedIcon from '@mui/icons-material/AccountCircleRounded';

import { useTranslation } from 'react-i18next';
import { Link, useNavigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useUserStore } from '../../features/users/store/user.store';
import ErrorBoundary from '../../features/home/components/ErrorBoundary';
import AdSlot from '../common/AdSlot';
import AdCornerSlideIn from '../common/AdCornerSlideIn';
import AdPopup from '../common/AdPopup';
import Footer from './Footer';
import ImageUploadDialog from '../common/ImageUploadDialog';
import QuickSearch from '../common/QuickSearch';
import Sidebar from './Sidebar';
import { useRTL } from '../../contexts/RTLContext';
import { tokens } from '../../styles/tokens';
import { formatNumber } from '@/utils/number';
import { useInboxStore } from '../../features/inbox/store/inbox.store';
import inboxService from '../../features/inbox/services/inbox.service';
import { messagingService, ConversationsPage } from '../../features/messaging/services/messaging.service';
import { useMessagingStore } from '../../features/messaging/store/messaging.store';
import websocketService from '../../features/messaging/services/websocket.service';
import { normalizeAvatarUrl } from '../../utils/api';
import { getUserDisplayName } from '../../utils/userDisplayName';
import { useSiteLogo } from '../../hooks/useSiteLogo';

const MainLayout: React.FC = () => {
  const { isRTL } = useRTL();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, isGuest } = useAuth();
  const { profile } = useUserStore();
  const ownProfile = profile?.id && user?.id && String(profile.id) === String(user.id) ? profile : null;
  const currentUserDisplay = ownProfile || user;
  const { unreadCount } = useInboxStore();
  const messagesUnreadCount = useMessagingStore((state) => state.unreadCount);
  const totalUnreadCount = unreadCount + messagesUnreadCount;
  const [showImageUpload, setShowImageUpload] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { logoSrc, setLogoError } = useSiteLogo();
  const [profileAnchor, setProfileAnchor] = useState<null | HTMLElement>(null);

  const fetchUnreadCounts = useCallback(async () => {
    if (isGuest || !user) return;
    const [inboxResult, conversationsResult] = await Promise.allSettled([
      inboxService.getUnreadCount(user.id),
      messagingService.getConversations(),
    ]);

    if (inboxResult.status === 'fulfilled') {
      const data = inboxResult.value as { count?: number; data?: { count?: number } };
      const rawCount = data?.count ?? data?.data?.count;
      if (typeof rawCount === 'number') {
        useInboxStore.getState().setUnreadCount(rawCount);
      }
    }

    if (conversationsResult.status === 'fulfilled') {
      const data = conversationsResult.value as ConversationsPage;
      useMessagingStore.getState().setUnreadCount(Math.max(0, Number(data?.totalUnreadCount) || 0));
    }
  }, [isGuest, user]);

  useEffect(() => {
    fetchUnreadCounts();
  }, [fetchUnreadCounts, location.pathname]);

  useEffect(() => {
    const path = location.pathname;
    let titleKey: string;

    if (path === '/') {
      titleKey = 'home_title';
    } else if (path === '/home' || path === '/feed') {
      titleKey = 'posts_title';
    } else if (path === '/profile') {
      titleKey = 'profile_title';
    } else if (path === '/settings') {
      titleKey = 'settings_title';
    } else if (path.startsWith('/projects') || path === '/projects/create' || path === '/projects/:id' || path === '/projects/:id/edit') {
      titleKey = 'projects_title';
    } else if (path.startsWith('/resources') || path === '/resources/create' || path.startsWith('/resources/:id')) {
      titleKey = 'resources_title';
    } else if (path === '/activities' || path.startsWith('/activities/')) {
      titleKey = 'activities_title';
    } else if (path === '/inbox' || path.startsWith('/messages')) {
      titleKey = 'inbox_title';
    } else if (path === '/search') {
      titleKey = 'search_title';
    } else if (path.startsWith('/documentation') || path === '/help' || path === '/privacy' || path === '/cookies') {
      titleKey = 'documentation_title';
    } else if (path === '/api') {
      titleKey = 'api_reference_title';
    } else if (path === '/ai') {
      titleKey = 'ai_page_title';
    } else if (path === '/admin/users' || path === '/admin/login-logs' || path === '/admin/audit-logs' || path === '/admin/guest-sessions' || path === '/admin/sms' || path === '/admin/email') {
      titleKey = 'dashboard_title';
    } else if (path === '/unauthorized') {
      titleKey = 'unauthorized_title';
    } else {
      titleKey = 'dashboard_title';
    }

    // Use t function if available, otherwise use the key itself
    const translate = typeof t === 'function' ? t(titleKey) : titleKey;
    const translatedTitle = translate || titleKey.replace('_', ' ');
    document.title = `${translatedTitle} | A1 Platform`;
  }, [location.pathname]);

  useEffect(() => {
    if (isGuest || !user) return;
    const handleFocus = () => {
      fetchUnreadCounts();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchUnreadCounts, isGuest, user]);

  useEffect(() => {
    if (isGuest || !user) return;
    const token = localStorage.getItem('access_token');
    if (token) {
      websocketService.connect(token).catch(() => {});
    }
    const handleSocketMessage = (data: { senderId?: string; message?: { sender_id?: string } }) => {
      const senderId = data?.senderId || data?.message?.sender_id;
      if (senderId && String(senderId) === String(user.id)) return;
      fetchUnreadCounts();
    };
    websocketService.on('message-notification', handleSocketMessage);
    websocketService.on('new-message', handleSocketMessage);
    websocketService.on('inbox-notification', handleSocketMessage);
    return () => {
      websocketService.off('message-notification', handleSocketMessage);
      websocketService.off('new-message', handleSocketMessage);
      websocketService.off('inbox-notification', handleSocketMessage);
    };
  }, [fetchUnreadCounts, isGuest, user]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowQuickSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = () => {
    logout();
    setProfileAnchor(null);
    navigate('/login');
  };

  const shortcutHint = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl+K';
  const sidebarWidth = sidebarCollapsed ? 72 : 240;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', overflowX: 'hidden' }}>
      <MuiAppBar position="fixed" sx={{ backgroundColor: tokens.colors.primary[800], zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: { xs: 0.5, sm: 1.5 }, minHeight: { xs: 56, sm: 64 }, px: { xs: 1, sm: 2 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
            <Tooltip title={t('open_drawer')} arrow>
              <IconButton
                color="inherit"
                aria-label={t('open_drawer')}
                edge="start"
                onClick={() => setMobileSidebarOpen(true)}
                sx={{ display: { sm: 'none' } }}
              >
                <MenuRoundedIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title={sidebarCollapsed ? (t('expand_sidebar') || 'Expand sidebar') : (t('collapse_sidebar') || 'Collapse sidebar')} arrow>
              <IconButton
                color="inherit"
                onClick={() => setSidebarCollapsed((v) => !v)}
                sx={{ display: { xs: 'none', sm: 'inline-flex' }, transition: 'transform 0.2s ease', '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' } }}
              >
                {sidebarCollapsed ? <MenuRoundedIcon /> : <MenuOpenRoundedIcon />}
              </IconButton>
            </Tooltip>
            <Link to="/home" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
              <Box component="img" src={logoSrc} alt="A1 Platform" sx={{ height: 30, width: 'auto' }} onError={() => setLogoError(true)} />
            </Link>
          </Box>

          <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', minWidth: 0 }}>
            <Box
              onClick={() => setShowQuickSearch(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter') setShowQuickSearch(true); }}
              sx={{
                display: { xs: 'none', sm: 'flex' },
                alignItems: 'center',
                gap: 1,
                width: '100%',
                maxWidth: { sm: 360, md: 480 },
                px: 1.5,
                py: 0.6,
                borderRadius: 2,
                bgcolor: 'rgba(255,255,255,0.1)',
                cursor: 'pointer',
                border: '1px solid rgba(255,255,255,0.12)',
                transition: 'all 0.2s ease',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.25)' },
              }}
            >
              <ManageSearchRoundedIcon sx={{ color: 'rgba(255,255,255,0.75)', fontSize: 20 }} />
              <Typography sx={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem', flex: 1, textAlign: 'start' }} noWrap>
                {t('layout_search_placeholder')}
              </Typography>
              <Box component="kbd" sx={{ display: { xs: 'none', md: 'inline-flex' }, alignItems: 'center', px: 0.75, py: 0.1, borderRadius: 1, border: '1px solid rgba(255,255,255,0.25)', color: 'rgba(255,255,255,0.7)', fontSize: '0.7rem', fontFamily: 'inherit' }}>
                {shortcutHint}
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0 }}>
            <Tooltip title={t('layout_search_placeholder')} arrow>
              <IconButton color="inherit" onClick={() => setShowQuickSearch(true)} aria-label={t('layout_search_placeholder')} sx={{ display: { sm: 'none' }, minWidth: 44, minHeight: 44 }}>
                <ManageSearchRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            {!isGuest && (
              <Tooltip title={t('layout_inbox')} arrow>
                <IconButton color="inherit" onClick={() => navigate('/inbox')} size="small">
                  <Badge color="error" badgeContent={formatNumber(totalUnreadCount)} max={99} invisible={totalUnreadCount <= 0}>
                    <InboxRoundedIcon fontSize="small" />
                  </Badge>
                </IconButton>
              </Tooltip>
            )}

            <Tooltip title={t('aiAssistant') || 'دستیار هوش مصنوعی'} arrow>
              <IconButton color="inherit" component={Link} to="/ai" size="small">
                <AutoAwesomeRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('layout_posts') || 'پست‌ها'} arrow>
              <IconButton color="inherit" component={Link} to="/posts" size="small">
                <LibraryBooksRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <Box sx={{ width: 1, height: 22, bgcolor: 'rgba(255,255,255,0.2)', mx: 0.5, display: { xs: 'none', sm: 'block' } }} />

            <Tooltip title={t('layout_settings')} arrow>
              <IconButton color="inherit" component={Link} to="/settings" size="small">
                <SettingsRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            {user ? (
              <>
                <Tooltip title={t('layout_profile')} arrow>
                  <IconButton onClick={(e) => setProfileAnchor(e.currentTarget)} size="small" sx={{ ml: 0.25 }}>
                    <Avatar
                      src={normalizeAvatarUrl(currentUserDisplay?.avatar || user?.avatar, currentUserDisplay?.id || user?.id)}
                      sx={{ width: 30, height: 30, border: '2px solid rgba(255,255,255,0.35)' }}
                    >
                      {(getUserDisplayName(currentUserDisplay, '?'))[0]}
                    </Avatar>
                  </IconButton>
                </Tooltip>
                <Menu
                  anchorEl={profileAnchor}
                  open={Boolean(profileAnchor)}
                  onClose={() => setProfileAnchor(null)}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                  <MenuItem disabled sx={{ opacity: '1 !important' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{getUserDisplayName(currentUserDisplay, '')}</Typography>
                  </MenuItem>
                  <Divider />
                  {!isGuest && (
                    <MenuItem onClick={() => { setProfileAnchor(null); navigate('/profile'); }}>
                      {isRTL ? t('layout_profile') : null}
                      <AccountCircleRoundedIcon fontSize="small" sx={{ ml: isRTL ? 1 : 0, mr: isRTL ? 0 : 1 }} />
                      {!isRTL ? t('layout_profile') : null}
                    </MenuItem>
                  )}
                  <MenuItem onClick={() => { setProfileAnchor(null); navigate('/settings'); }}>
                    {isRTL ? t('layout_settings') : null}
                    <SettingsRoundedIcon fontSize="small" sx={{ ml: isRTL ? 1 : 0, mr: isRTL ? 0 : 1 }} />
                    {!isRTL ? t('layout_settings') : null}
                  </MenuItem>
                  <Divider />
                  <MenuItem onClick={handleLogout}>
                    {isRTL ? t('layout_logout') : null}
                    <LogoutRoundedIcon fontSize="small" sx={{ ml: isRTL ? 1 : 0, mr: isRTL ? 0 : 1 }} />
                    {!isRTL ? t('layout_logout') : null}
                  </MenuItem>
                </Menu>
              </>
            ) : (
              <Tooltip title={t('layout_login')} arrow>
                <IconButton color="inherit" component={Link} to="/login" size="small">
                  <LoginRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Toolbar>
      </MuiAppBar>

      <Box sx={{ display: 'flex', flexGrow: 1, mt: { xs: '56px', sm: '64px' }, width: '100%', minWidth: 0, overflowX: 'hidden' }}>
        <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, order: 1, pb: 2 }}>
          <Box
            component="main"
            sx={{
              flexGrow: 1,
              display: 'flex',
              flexDirection: 'column',
              px: { xs: 1.5, sm: 2, md: 3 },
              width: '100%',
            }}
          >
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </Box>

          {/* Sponsored Ads - Full Width Bottom Section */}
          {!location.pathname.startsWith('/inbox') && location.pathname !== '/messages' && (
            <Box sx={{ mt: 2, mb: 0, width: '100%' }}>
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  overflow: 'hidden',
                }}
              >
                <AdSlot height={{ xs: 160, sm: 220, md: 300 }} fit="cover" />
              </Box>
              <AdCornerSlideIn />
              <AdPopup />
            </Box>
          )}

          {location.pathname !== '/home' && <Footer sx={{ marginTop: 'auto' }} />}
          <ImageUploadDialog open={showImageUpload} onClose={() => setShowImageUpload(false)} />
        </Box>

        <Box
          sx={{
            display: { xs: 'none', sm: 'block' },
            width: { sm: sidebarWidth },
            flexShrink: 0,
            order: 0,
            position: 'relative',
            transition: (theme) => theme.transitions.create('width', { easing: theme.transitions.easing.easeInOut, duration: theme.transitions.duration.standard }),
          }}
        >
          <Sidebar
            open={mobileSidebarOpen}
            onClose={() => setMobileSidebarOpen(false)}
            collapsed={sidebarCollapsed}
          />
        </Box>
      </Box>

      {!isGuest && (
        <Tooltip title={t('upload_media') || 'آپلود رسانه'} placement="top" arrow>
          <Fab
            color="primary"
            aria-label={t('upload_media') || 'آپلود رسانه'}
            onClick={() => setShowImageUpload(true)}
            sx={{
              position: 'fixed',
              bottom: { xs: 16, sm: 24 },
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: (theme) => theme.zIndex.fab,
              width: 64,
              height: 64,
              boxShadow: 3,
            }}
          >
            <CameraAltRoundedIcon fontSize="large" />
          </Fab>
        </Tooltip>
      )}

      <QuickSearch open={showQuickSearch} onClose={() => setShowQuickSearch(false)} />
    </Box>
  );
};

export default MainLayout;

