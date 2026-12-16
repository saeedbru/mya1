import React from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, Typography, Box, Avatar } from '@mui/material';
import {
  GroupsRounded as GroupsRoundedIcon,
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  Inventory2Rounded as ResourceIcon,
  DynamicFeedRounded as PostIcon,
  TrendingUpRounded as TrendingIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { HomeStats } from '../types/home.types';
import { useAuth } from '@/features/auth/context/AuthContext';
import { formatNumber } from '@/utils/number';

interface StatsCardsProps {
  stats: HomeStats | null;
}

const StatsCards: React.FC<StatsCardsProps> = ({ stats }) => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');
  const navigate = useNavigate();
  const { isGuest } = useAuth();
  if (!stats) return null;

  const users = stats.users || {};
  const projects = stats.projects || {};
  const activities = stats.activities || {};
  const resources = stats.resources || {};
  const posts = stats.posts || {};

  const statCards = [
    {
      title: t('home_stats_users'),
      value: users.total ?? 0,
      icon: <GroupsRoundedIcon />,
      color: 'primary',
      change: users.newThisWeek ?? 0,
      changeLabel: t('home_stats_new_this_week'),
      route: isGuest ? null : '/network',
    },
    {
      title: t('home_stats_projects'),
      value: projects.total ?? 0,
      icon: <ProjectIcon />,
      color: 'primary',
      change: projects.newThisWeek ?? 0,
      changeLabel: t('home_stats_new_this_week'),
      route: '/projects',
    },
    {
      title: t('home_stats_activities'),
      value: activities.total ?? 0,
      icon: <ActivityIcon />,
      color: 'primary',
      change: activities.overdue ?? 0,
      changeLabel: t('home_overdue') || 'Overdue',
      route: '/activities',
    },
    {
      title: t('home_stats_resources'),
      value: resources.total ?? 0,
      icon: <ResourceIcon />,
      color: 'primary',
      change: resources.uploads ?? 0,
      changeLabel: t('home_stats_uploads'),
      route: '/resources',
    },
    {
      title: t('home_stats_posts'),
      value: posts.total ?? 0,
      icon: <PostIcon />,
      color: 'secondary',
      change: posts.newThisWeek ?? 0,
      changeLabel: t('home_stats_new_this_week'),
      route: '/feed',
    },
  ];

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Typography variant="h6" sx={{ mb: 2.5, fontWeight: 600 }}>
          {t('home_stats')}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(5, minmax(0, 1fr))',
            },
            gap: { xs: 2, sm: 2, md: 3 },
          }}
        >
      {statCards.map((card, index) => (
        <Card
          key={index}
          sx={{
            cursor: card.route ? 'pointer' : 'default',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 3,
            '&:hover': card.route ? {
              transform: 'translateY(-4px)',
              boxShadow: '0 12px 24px rgba(0,0,0,0.08)',
              borderColor: `${card.color}.main`,
            } : {},
          }}
          onClick={card.route ? () => navigate(card.route!) : undefined}
        >
          <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, textAlign: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mb: 2 }}>
              <Avatar
                sx={{
                  width: { xs: 40, sm: 44, md: 48 },
                  height: { xs: 40, sm: 44, md: 48 },
                  bgcolor: `${card.color}.light`,
                  color: `${card.color}.dark`,
                }}
              >
                {card.icon}
              </Avatar>
              {card.change > 0 ? (
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    px: { xs: 0.5, sm: 1 },
                    py: 0.5,
                    borderRadius: 2,
                    bgcolor: card.title === t('home_stats_activities') ? 'error.light' : 'success.light',
                    color: card.title === t('home_stats_activities') ? 'error.dark' : 'success.dark',
                  }}
                >
                  <TrendingIcon sx={{ fontSize: 16 }} />
                  <Typography variant="caption" sx={{ fontWeight: 600, direction: 'ltr' }}>
                    {formatNumber(card.change, { showSign: true })}
                  </Typography>
                </Box>
              ) : null}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block', textTransform: isFa ? 'none' : 'uppercase', letterSpacing: isFa ? 'normal' : 0.5 }}>
              {card.title}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5, lineHeight: 1.2 }}>
              {formatNumber(card.value)}
            </Typography>
            {card.change > 0 ? (
              <Typography variant="caption" color="text.secondary">
                {card.changeLabel}
              </Typography>
            ) : null}
          </CardContent>
        </Card>
        ))}
      </Box>
    </CardContent>
  </Card>
);
};
export default StatsCards;
