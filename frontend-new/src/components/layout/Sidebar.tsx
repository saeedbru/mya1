import React, { useEffect, useState } from 'react';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Badge from '@mui/material/Badge';
import Chip from '@mui/material/Chip';
import Fab from '@mui/material/Fab';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import WorkspacesRoundedIcon from '@mui/icons-material/WorkspacesRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import DynamicFeedRoundedIcon from '@mui/icons-material/DynamicFeedRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import CameraAltRoundedIcon from '@mui/icons-material/CameraAltRounded';
import { tokens } from '../../styles/tokens';
import { useRTL } from '../../contexts/RTLContext';
import { useIsMobile } from '../../hooks/useIsMobile';
import UserAvatar from '../../components/common/UserAvatar';
import { useNetworkStore } from '../../features/network/store/network.store';
import { useUserStore } from '../../features/users/store/user.store';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useInboxStore } from '../../features/inbox/store/inbox.store';
import { useMessagingStore } from '../../features/messaging/store/messaging.store';
import planService, { UserPlan } from '../../features/users/services/plan.service';
import websocketService from '../../features/messaging/services/websocket.service';
import { getUserDisplayName } from '../../utils/userDisplayName';
import { formatNumber } from '@/utils/number';

import Tooltip from '@mui/material/Tooltip';

export interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onUploadMedia?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ open, onClose, collapsed = false, onUploadMedia }) => {
  const { isRTL } = useRTL();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { user, isGuest } = useAuth();
  const { profile, plan } = useUserStore();
  const { followers, following, fetchNetworkData } = useNetworkStore();
  const { unreadCount } = useInboxStore();
  const messagesUnreadCount = useMessagingStore((state) => state.unreadCount);
  const totalUnreadCount = unreadCount + messagesUnreadCount;
  const [sidebarPlan, setSidebarPlan] = useState<UserPlan | null>(null);

  const sidebarAvatarUser = profile?.id && user?.id && String(profile.id) === String(user.id)
    ? profile
    : user;

  const displayName = isGuest
    ? t('guest') || 'مهمان'
    : getUserDisplayName(sidebarAvatarUser, '');

  const activePlan = plan || sidebarPlan;

  useEffect(() => {
    const loadPlan = async () => {
      try {
        const data = await planService.getMyPlan();
        setSidebarPlan(data);
      } catch (err) {
        console.error('Failed to load plan:', err);
      }
    };
    if (user) {
      loadPlan();
    }
  }, [user]);

  const currentUserId = user?.id || profile?.id;

  useEffect(() => {
    if (!currentUserId || isGuest) return;
    fetchNetworkData(currentUserId);

    const handleInboxNotification = (data: { type?: string }) => {
      if (data?.type === 'follow') {
        fetchNetworkData(currentUserId);
      }
    };
    const handleFocus = () => {
      fetchNetworkData(currentUserId);
    };
    const handleFollowChanged = () => {
      fetchNetworkData(currentUserId);
    };
    websocketService.on('inbox-notification', handleInboxNotification);
    websocketService.on('network-follow-changed', handleFollowChanged);
    window.addEventListener('focus', handleFocus);
    return () => {
      websocketService.off('inbox-notification', handleInboxNotification);
      websocketService.off('network-follow-changed', handleFollowChanged);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchNetworkData, currentUserId, isGuest]);

  const isCollapsed = collapsed && !isMobile;

  const navItemSx = {
    borderRadius: 1.5,
    mx: 0.5,
    py: 0.75,
    minHeight: 40,
    justifyContent: isCollapsed ? 'center' : 'flex-start',
    px: isCollapsed ? 1 : 1.5,
    transition: 'all 0.2s ease',
    '&.active': {
      bgcolor: 'action.selected',
      color: 'primary.main',
      '& .MuiListItemIcon-root': { color: 'primary.main' },
    },
  } as const;

  const navItems: { to: string; label: string; icon: React.ReactNode }[] = [
    { to: '/home', label: t('layout_home'), icon: <HomeRoundedIcon fontSize="small" /> },
    { to: '/projects', label: t('layout_projects'), icon: <WorkspacesRoundedIcon fontSize="small" /> },
    { to: '/activities', label: t('layout_activities'), icon: <TaskAltRoundedIcon fontSize="small" /> },
    { to: '/resources', label: t('layout_resources'), icon: <Inventory2RoundedIcon fontSize="small" /> },
  ];
  const collabItems: { to: string; label: string; icon: React.ReactNode }[] = [
    { to: '/marketplace', label: t('marketplace_title') || 'مارکت‌پلیس', icon: <StorefrontRoundedIcon fontSize="small" /> },
    { to: '/feed', label: t('feed_title'), icon: <DynamicFeedRoundedIcon fontSize="small" /> },
  ];

  const renderNav = (item: { to: string; label: string; icon: React.ReactNode }, badge?: number) => {
    const button = (
      <ListItemButton component={NavLink} to={item.to} sx={navItemSx} onClick={isMobile ? onClose : undefined}>
        <ListItemIcon sx={{ minWidth: 0, mr: isCollapsed || isRTL ? 0 : 1.5, ml: !isCollapsed && isRTL ? 2 : 0, justifyContent: 'center', color: 'inherit' }}>
          {badge !== undefined ? (
            <Badge color="error" badgeContent={formatNumber(badge)} max={99} invisible={badge <= 0}>{item.icon}</Badge>
          ) : item.icon}
        </ListItemIcon>
        {!isCollapsed && <ListItemText sx={{ flex: '0 1 auto', textAlign: isRTL ? 'right' : 'left' }} primary={item.label} primaryTypographyProps={{ fontSize: '0.9rem', noWrap: true, textAlign: isRTL ? 'right' : 'left' }} />}
      </ListItemButton>
    );
    return (
      <ListItem key={item.to} disablePadding sx={{ display: 'block' }}>
        {isCollapsed ? <Tooltip title={item.label} placement={isRTL ? 'left' : 'right'} arrow>{button}</Tooltip> : button}
      </ListItem>
    );
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
      {isMobile && onClose ? (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', px: 1, py: 0.5 }}>
          <IconButton onClick={onClose} size="small"><ChevronLeftRoundedIcon /></IconButton>
        </Box>
      ) : null}

      <Box
        sx={{
          px: isCollapsed ? 1 : 1.5,
          py: 1.25,
          display: 'flex',
          flexDirection: isCollapsed ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: isCollapsed ? 0 : 0.5,
          cursor: isGuest ? 'default' : 'pointer',
        }}
        onClick={isGuest ? undefined : () => { navigate('/profile'); if (isMobile) onClose?.(); }}
      >
        {isCollapsed ? (
          <Tooltip title={displayName} placement={isRTL ? 'left' : 'right'} arrow>
            <Box><UserAvatar user={sidebarAvatarUser} size={36} sx={{ fontSize: '0.9rem' }} isGuest={isGuest} /></Box>
          </Tooltip>
        ) : (
          <>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.75, width: '100%' }}>
              <UserAvatar user={sidebarAvatarUser} size={56} sx={{ fontSize: '1.25rem', flexShrink: 0 }} isGuest={isGuest} />
              <Box sx={{ minWidth: 0, width: '100%', textAlign: 'center' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, lineHeight: 1.2, fontSize: '0.85rem' }} noWrap>{displayName}</Typography>
                {!isGuest && activePlan?.planType ? (
                  <Chip
                    icon={<StarRoundedIcon sx={{ fontSize: 11 }} />}
                    label={t(`plan_${activePlan.planType}`)}
                    size="small"
                    onClick={(e) => { e.stopPropagation(); navigate('/plans'); }}
                    sx={{ mt: 0.25, height: 18, fontSize: '0.65rem', bgcolor: 'primary.main', color: 'primary.contrastText', '& .MuiChip-icon': { color: '#ffd700', ml: isRTL ? 0 : 0.25, mr: isRTL ? 0.25 : 0 } }}
                  />
                ) : null}
              </Box>
            </Box>
            {!isGuest && (
              <Box sx={{ display: 'flex', gap: 2, pt: 0.25, justifyContent: 'center' }}>
                <Link
                  component={NavLink}
                  to="/network"
                  onClick={(e) => { e.stopPropagation(); if (isMobile) onClose?.(); }}
                  sx={{ textDecoration: 'none', color: 'inherit', '&:hover .count': { color: 'primary.main' } }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {!isRTL ? (
                      <>
                        <Box component="span" className="count" sx={{ fontWeight: 700, color: 'text.primary', mr: 0.5 }}>{formatNumber(followers.length)}</Box>
                        {t('followers')}
                      </>
                    ) : (
                      <>
                        {t('followers')}
                        <Box component="span" className="count" sx={{ fontWeight: 700, color: 'text.primary', mr: 0.5 }}>{formatNumber(followers.length)}</Box>
                      </>
                    )}
                  </Typography>
                </Link>
                <Link
                  component={NavLink}
                  to="/network"
                  onClick={(e) => { e.stopPropagation(); if (isMobile) onClose?.(); }}
                  sx={{ textDecoration: 'none', color: 'inherit', '&:hover .count': { color: 'primary.main' } }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {!isRTL ? (
                      <>
                        <Box component="span" className="count" sx={{ fontWeight: 700, color: 'text.primary', mr: 0.5 }}>{formatNumber(following.length)}</Box>
                        {t('following')}
                      </>
                    ) : (
                      <>
                        {t('following')}
                        <Box component="span" className="count" sx={{ fontWeight: 700, color: 'text.primary', mr: 0.5 }}>{formatNumber(following.length)}</Box>
                      </>
                    )}
                  </Typography>
                </Link>
              </Box>
            )}
          </>
        )}
      </Box>

      <Divider />

       <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', py: 0.5 }}>
        <List disablePadding sx={{ px: 0.5 }}>{navItems.map((it) => renderNav(it))}</List>

        {isCollapsed && <Divider sx={{ my: 0.5, mx: 1 }} />}
        <List disablePadding sx={{ px: 0.5 }}>{collabItems.map((it) => renderNav(it))}</List>

            {!isGuest && (
              <>
                {isCollapsed && <Divider sx={{ my: 0.5, mx: 1 }} />}
                <List disablePadding sx={{ px: 0.5, pb: 1 }}>
              {renderNav({ to: '/inbox', label: t('inbox_title'), icon: <InboxRoundedIcon fontSize="small" /> }, totalUnreadCount)}
            </List>
          </>
        )}
      </Box>

      {!isGuest && onUploadMedia && (
        <Box sx={{ position: 'absolute', bottom: 1, left: '50%', transform: 'translateX(-50%)', zIndex: (theme) => theme.zIndex.tooltip + 1 }}>
          <Tooltip title={t('upload_media') || 'آپلود رسانه'} placement={isRTL ? 'left' : 'right'} arrow>
            <Fab
              size="large"
              color="primary"
              onClick={(e) => { e.stopPropagation(); onUploadMedia(); if (isMobile) onClose?.(); }}
              sx={{ width: 64, height: 64, boxShadow: 3 }}
            >
              <CameraAltRoundedIcon fontSize="large" />
            </Fab>
          </Tooltip>
        </Box>
      )}
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer anchor={isRTL ? 'right' : 'left'} open={!!open} onClose={onClose || (() => {})}>
        {drawerContent}
      </Drawer>
    );
  }

  const drawerWidth = collapsed ? 72 : 240;
  return (
    <Drawer
      anchor={isRTL ? 'right' : 'left'}
      variant="permanent"
      open
      sx={{
        display: { xs: 'none', sm: 'block' },
        '& .MuiDrawer-paper': {
          position: 'fixed',
          top: 64,
          bottom: 0,
          height: 'calc(100vh - 64px)',
          width: { sm: drawerWidth },
          overflowX: 'hidden',
          overflowY: 'auto',
          zIndex: (theme) => theme.zIndex.appBar,
          transition: (theme) => theme.transitions.create('width', { easing: theme.transitions.easing.easeInOut, duration: theme.transitions.duration.standard }),
          boxSizing: 'border-box',
          borderRight: isRTL ? 'none' : `1px solid ${tokens.colors.border.light}`,
          borderLeft: isRTL ? `1px solid ${tokens.colors.border.light}` : 'none',
        },
      }}
    >
      {drawerContent}
    </Drawer>
  );
};

export default Sidebar;
