import React from 'react';
import { useTranslation } from 'react-i18next';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import { alpha } from '@mui/material';
import {
  HomeRounded as HomeRoundedIcon,
  WorkspacesRounded as WorkspacesRoundedIcon,
  TaskAltRounded as TaskAltRoundedIcon,
  Inventory2Rounded as Inventory2RoundedIcon,
  GroupsRounded as GroupsRoundedIcon,
} from '@mui/icons-material';

const CHART_BARS = [38, 62, 48, 78, 56, 90, 70];
const DEADLINE_ROWS = ['72%', '54%', '63%'];

/**
 * پیش‌نمایش تزئینی داشبورد داخل قاب مرورگر (Hero لندینگ).
 * داده واقعی نیست و برای screen reader پنهان است؛ فقط چهره محصول را نشان می‌دهد.
 */
const LandingDashboardPreview: React.FC = () => {
  const { t, i18n } = useTranslation();
  const isFa = String(i18n.language || '').toLowerCase().startsWith('fa');
  const numberFormat = new Intl.NumberFormat(isFa ? 'fa-IR' : 'en-US');

  const navItems = [
    { icon: <HomeRoundedIcon fontSize="small" />, label: t('layout_home'), active: true },
    { icon: <WorkspacesRoundedIcon fontSize="small" />, label: t('layout_projects'), active: false },
    { icon: <TaskAltRoundedIcon fontSize="small" />, label: t('layout_activities'), active: false },
    { icon: <Inventory2RoundedIcon fontSize="small" />, label: t('layout_resources'), active: false },
  ];

  const stats = [
    { icon: <GroupsRoundedIcon fontSize="small" />, label: t('home_stats_users'), value: numberFormat.format(128), color: 'primary' },
    { icon: <WorkspacesRoundedIcon fontSize="small" />, label: t('home_stats_projects'), value: numberFormat.format(42), color: 'success' },
    { icon: <TaskAltRoundedIcon fontSize="small" />, label: t('home_stats_activities'), value: numberFormat.format(317), color: 'warning' },
  ];

  return (
    <Box
      aria-hidden="true"
      sx={{
        maxWidth: 880,
        mx: 'auto',
        borderRadius: 3,
        overflow: 'hidden',
        textAlign: 'start',
        border: '1px solid rgba(255,255,255,0.35)',
        boxShadow: 24,
      }}
    >
      {/* نوار عنوان مرورگر */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 2,
          py: 1.25,
          bgcolor: (theme) => alpha(theme.palette.background.paper, 0.95),
        }}
      >
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'error.light' }} />
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'warning.light' }} />
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'success.light' }} />
        </Box>
        <Box
          sx={{
            flex: 1,
            maxWidth: 320,
            mx: 'auto',
            px: 2,
            py: 0.5,
            borderRadius: 999,
            bgcolor: 'action.hover',
            textAlign: 'center',
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: 0.2 }}>
            app.a1platform.com
          </Typography>
        </Box>
        <Box sx={{ width: 40 }} />
      </Box>

      <Box sx={{ display: 'flex', bgcolor: 'background.default', color: 'text.primary' }}>
        {/* سایدبار موکاپ */}
        <Box
          sx={{
            display: { xs: 'none', sm: 'flex' },
            flexDirection: 'column',
            gap: 0.5,
            width: 150,
            flexShrink: 0,
            p: 2,
            bgcolor: 'background.paper',
            borderInlineEnd: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700, px: 1.5, pb: 1.5 }}>
            A1 Platform
          </Typography>
          {navItems.map((item) => (
            <Box
              key={item.label}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                bgcolor: item.active ? 'action.selected' : 'transparent',
                color: item.active ? 'primary.main' : 'text.secondary',
              }}
            >
              {item.icon}
              <Typography variant="body2" sx={{ fontSize: '0.85rem', fontWeight: item.active ? 600 : 500 }} noWrap>
                {item.label}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* محتوای اصلی موکاپ */}
        <Box sx={{ flex: 1, minWidth: 0, p: { xs: 2, sm: 3 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
              {t('home_welcome')}
            </Typography>
            <Box
              sx={{
                display: { xs: 'none', sm: 'block' },
                px: 1.5,
                py: 0.5,
                borderRadius: 999,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                {t('home_new_project')}
              </Typography>
            </Box>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: { xs: 1.5, sm: 2 },
              mt: 2,
            }}
          >
            {stats.map((stat) => (
              <Box
                key={stat.label}
                sx={{
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  p: { xs: 1.5, sm: 2 },
                  minWidth: 0,
                }}
              >
                <Avatar
                  sx={{
                    width: { xs: 32, sm: 36 },
                    height: { xs: 32, sm: 36 },
                    bgcolor: `${stat.color}.light`,
                    color: `${stat.color}.dark`,
                  }}
                >
                  {stat.icon}
                </Avatar>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 1, lineHeight: 1.2 }}>
                  {stat.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                  {stat.label}
                </Typography>
              </Box>
            ))}
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1.2fr 1fr' },
              gap: 2,
              mt: 2,
            }}
          >
            <Box
              sx={{
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                p: 2,
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {t('landing_feature_dashboard_analytics')}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 72, mt: 1.5 }}>
                {CHART_BARS.map((height, index) => (
                  <Box
                    key={index}
                    sx={{
                      flex: 1,
                      height: `${height}%`,
                      borderRadius: '4px 4px 0 0',
                      bgcolor: 'primary.main',
                      opacity: 0.3 + index * 0.09,
                    }}
                  />
                ))}
              </Box>
            </Box>

            <Box
              sx={{
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 2,
                p: 2,
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {t('home_upcoming_deadlines')}
              </Typography>
              {DEADLINE_ROWS.map((width) => (
                <Box key={width} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2 }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />
                  <Box sx={{ height: 8, borderRadius: 999, bgcolor: 'divider', width }} />
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default LandingDashboardPreview;
