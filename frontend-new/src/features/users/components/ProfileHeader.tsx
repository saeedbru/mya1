import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Avatar, Typography, Chip, IconButton, Button, Menu, MenuItem, Tooltip, CircularProgress, useTheme } from '@mui/material';
import {
  StarRounded,
  PersonAdd as FollowIcon,
  PersonAddDisabled as UnfollowIcon,
  Message as MessageIcon,
  MoreVert as MoreVertIcon,
  CameraAlt as CameraIcon,
  Language as WebsiteIcon,
  LinkedIn as LinkedInIcon,
  Twitter as TwitterIcon,
  Instagram as InstagramIcon,
  Facebook as FacebookIcon,
  YouTube as YouTubeIcon,
  GitHub as GitHubIcon,
  Telegram as TelegramIcon,
} from '@mui/icons-material';
import AvatarUpload from './AvatarUpload';
import { getUserDisplayName } from '../../../utils/userDisplayName';
import DirectChatDialog from '../../messaging/components/DirectChatDialog';

interface ProfileHeaderProps {
  profile: any;
  plan?: any;
  isOwnProfile: boolean;
  isAdmin: boolean;
  isFollowing: boolean;
  anchorEl: HTMLElement | null;
  makingCv: boolean;
  onFollow: () => void;
  onMenuClick: (event: React.MouseEvent<HTMLElement>) => void;
  onMenuClose: () => void;
  onMakeCv: () => void;
  onAvatarDialogOpen: () => void;
  onCoverDialogOpen: () => void;
  avatarDialogOpen: boolean;
  onAvatarDialogClose: () => void;
}

const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  plan,
  isOwnProfile,
  isAdmin,
  isFollowing,
  anchorEl,
  makingCv,
  onFollow,
  onMenuClick,
  onMenuClose,
  onMakeCv,
  onAvatarDialogOpen,
  onCoverDialogOpen,
  avatarDialogOpen,
  onAvatarDialogClose,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [chatOpen, setChatOpen] = useState(false);
  const coverUrl = profile?.coverImageUrl || profile?.cover_image_url;
  const absoluteCoverUrl = useMemo(() => {
    if (!coverUrl) return undefined;
    return coverUrl.startsWith('http') ? coverUrl : `${import.meta.env.VITE_API_BASE_URL || ''}${coverUrl}`;
  }, [coverUrl]);

  const getSocialValue = (key: string) => {
    const directValue = profile?.[key];
    if (directValue) return directValue;
    const socialsArray = Array.isArray(profile?.socials) ? profile.socials : [];
    const socialItem = socialsArray.find((item: any) => {
      const platform = (item.platform || item.key || item.name || '').toLowerCase();
      return platform === key.toLowerCase();
    });
    return socialItem?.url || socialItem?.value || '';
  };

  const socialLinks = [
    { key: 'website', label: t('profile_website') || 'Website', icon: <WebsiteIcon /> },
    { key: 'linkedIn', label: t('profile_linkedin') || 'LinkedIn', icon: <LinkedInIcon /> },
    { key: 'twitter', label: t('profile_twitter') || 'Twitter', icon: <TwitterIcon /> },
    { key: 'instagram', label: t('profile_instagram') || 'Instagram', icon: <InstagramIcon /> },
    { key: 'facebook', label: t('profile_facebook') || 'Facebook', icon: <FacebookIcon /> },
    { key: 'youtube', label: t('profile_youtube') || 'YouTube', icon: <YouTubeIcon /> },
    { key: 'github', label: t('profile_github') || 'GitHub', icon: <GitHubIcon /> },
    { key: 'telegram', label: t('profile_telegram') || 'Telegram', icon: <TelegramIcon /> },
  ].filter(link => getSocialValue(link.key));

  return (
    <Box sx={{ position: 'relative', mb: { xs: 6, sm: 8 } }}>
      {(isOwnProfile || isAdmin) && (
        <AvatarUpload open={avatarDialogOpen} onClose={onAvatarDialogClose} />
      )}

        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row-reverse' },
            position: 'relative',
            borderRadius: { xs: 2, sm: 3 },
            overflow: 'hidden',
            bgcolor: 'background.paper',
            boxShadow: theme.shadows[3],
            minHeight: { xs: 281, md: 434 },
          }}
        >
          <Box
            sx={{
              position: 'relative',
              width: { xs: '100%', md: '70%' },
              minHeight: { xs: 253, md: 414 },
              flexShrink: 0,
              bgcolor: 'grey.200',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {absoluteCoverUrl ? (
              <Box
                sx={{ position: 'relative', width: '100%', height: { xs: 253, md: 414 }, cursor: 'pointer' }}
                onClick={isOwnProfile || isAdmin ? onCoverDialogOpen : () => window.open(absoluteCoverUrl, '_blank', 'noopener,noreferrer')}
                title={isOwnProfile || isAdmin ? 'Click to change or delete cover' : 'View cover'}
              >
                <img
                  src={absoluteCoverUrl}
                  alt="Cover"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', cursor: 'pointer' }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to left, rgba(0,0,0,0) 60%, rgba(0,0,0,0.25) 100%)',
                    pointerEvents: 'none',
                  }}
                />
              </Box>
            ) : (
              <Box
                sx={{
                  height: { xs: 253, md: 414 },
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: 'grey.200',
                  ...(isOwnProfile || isAdmin ? { cursor: 'pointer' } : {}),
                }}
                onClick={isOwnProfile || isAdmin ? onCoverDialogOpen : undefined}
                title={isOwnProfile || isAdmin ? 'Click to add cover' : undefined}
              >
                {(isOwnProfile || isAdmin) && (
                  <CameraIcon sx={{ fontSize: 64, color: 'text.disabled', opacity: 0.6 }} />
                )}
              </Box>
            )}
          </Box>

        <Box
          sx={{
            position: 'relative',
            width: { xs: '100%', md: '30%' },
            flexGrow: 1,
            p: { xs: 2, sm: 3 },
            display: 'flex',
            flexDirection: 'column',
            alignItems: { xs: 'center', md: 'center' },
            justifyContent: 'center',
            gap: 2,
            bgcolor: 'background.paper',
            textAlign: 'center',
          }}
        >
          <Box sx={{ position: 'relative' }}>
            {(() => {
              const avatarUrl = profile?.avatar
                ? (profile.avatar.startsWith('http') ? profile.avatar : `${import.meta.env.VITE_API_BASE_URL || ''}${profile.avatar}`)
                : undefined;
              const canEditAvatar = isOwnProfile || isAdmin;
              return (
                <Avatar
                  onClick={canEditAvatar ? onAvatarDialogOpen : avatarUrl ? () => window.open(avatarUrl, '_blank', 'noopener,noreferrer') : undefined}
                  src={avatarUrl}
                  imgProps={{ style: { objectFit: 'contain' } }}
                  sx={{
                    width: { xs: 88, sm: 104 },
                    height: { xs: 88, sm: 104 },
                    border: `4px solid ${theme.palette.background.paper}`,
                    cursor: canEditAvatar || avatarUrl ? 'pointer' : 'default',
                    boxShadow: theme.shadows[4],
                    bgcolor: 'grey.300',
                  }}
                >
                  {canEditAvatar ? <CameraIcon /> : (getUserDisplayName(profile, '?'))[0]}
                </Avatar>
              );
            })()}
          </Box>

          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' }, fontWeight: 700 }}>
              {getUserDisplayName(profile)}
            </Typography>
            {plan?.planType && (
              <Chip
                icon={<StarRounded sx={{ fontSize: 16 }} />}
                label={t(`plan_${plan.planType}`)}
                size="small"
                sx={{
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '& .MuiChip-icon': { color: '#ffd700' },
                  mt: 1,
                }}
              />
            )}
            {profile?.bio && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 720, mx: { xs: 'auto', md: 'auto' } }}>
                {profile.bio}
              </Typography>
            )}
          </Box>

          {socialLinks.length > 0 && (
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', justifyContent: 'center', mt: 1 }}>
              {socialLinks.map(link => {
                const value = getSocialValue(link.key);
                return (
                  <Tooltip title={link.label} key={link.key}>
                    <IconButton
                      size="small"
                      component="a"
                      href={value}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
                    >
                      {link.icon}
                    </IconButton>
                  </Tooltip>
                );
              })}
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
            {!isOwnProfile && profile?.id && (
              <>
                <IconButton onClick={onFollow} color={isFollowing ? 'primary' : 'default'}>
                  {isFollowing ? <UnfollowIcon /> : <FollowIcon />}
                </IconButton>
                <Button variant="outlined" startIcon={<MessageIcon />} onClick={() => setChatOpen(true)}>
                  {t('message_button')}
                </Button>
              </>
            )}
            {!isOwnProfile && (
              <IconButton onClick={onMenuClick}>
                <MoreVertIcon />
              </IconButton>
            )}
            {isOwnProfile && (
              <Button
                variant="contained"
                onClick={onMakeCv}
                disabled={makingCv}
              >
                {makingCv ? <CircularProgress size={18} /> : t('make_cv')}
              </Button>
            )}
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={onMenuClose}
            >
              <MenuItem onClick={onMenuClose}>{t('share_profile')}</MenuItem>
              <MenuItem onClick={onMenuClose}>{t('report_user')}</MenuItem>
            </Menu>
          </Box>
        </Box>

        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: { xs: 0, md: '70%' },
            width: { xs: '100%', md: 24 },
            height: '100%',
            pointerEvents: 'none',
            zIndex: 2,
            display: { xs: 'none', md: 'flex' },
            alignItems: 'flex-start',
            justifyContent: 'center',
          }}
        >
          <Box
            sx={{
              width: 2,
              height: '60%',
              borderRadius: 1,
              bgcolor: 'rgba(0,0,0,0.12)',
              position: 'relative',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: '20%',
                left: -6,
                width: 14,
                height: '60%',
                borderRadius: 7,
                bgcolor: 'rgba(0,0,0,0.04)',
                filter: 'blur(10px)',
              },
            }}
          />
        </Box>
      </Box>

      <DirectChatDialog
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        targetUserId={String(profile?.id || '')}
        targetUserName={getUserDisplayName(profile || {}, '')}
        targetAvatar={profile?.avatarUrl || profile?.avatar_url || profile?.avatar || ''}
      />
    </Box>
  );
};

export default ProfileHeader;
