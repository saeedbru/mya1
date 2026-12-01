import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Chip,
  Box,
  Divider,
  IconButton,
  Button,
  useTheme,
} from '@mui/material';
import {
  WorkspacesRounded as ProjectIcon,
  TaskAltRounded as ActivityIcon,
  Inventory2Rounded as ResourceIcon,
  DynamicFeedRounded as PostIcon,
  PersonRounded as UserIcon,
  ArrowForward as ArrowIcon,
  EditRounded as EditRoundedIcon,
  DeleteOutline as DeleteRoundedIcon,
  AddCircleOutline as AddRoundedIcon,
} from '@mui/icons-material';
import { safeFormatDistanceToNow } from '@/utils/date';
import { RecentActivity } from '../types/home.types';
import EmptyState from '@/components/common/EmptyState';

interface RecentActivitiesProps {
  activities: RecentActivity[];
  onNavigate: (route: string) => void;
}

const RecentActivities: React.FC<RecentActivitiesProps> = ({ activities, onNavigate }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [visibleCount, setVisibleCount] = React.useState(5);
  const getIcon = (type: string) => {
    switch (type) {
      case 'project': return <ProjectIcon />;
      case 'activity': return <ActivityIcon />;
      case 'resource': return <ResourceIcon />;
      case 'post': return <PostIcon />;
      case 'user': return <UserIcon />;
      default: return <ActivityIcon />;
    }
  };

  const getActionIcon = (type: string, action: string) => {
    const text = (action || '').toLowerCase();
    if (/(delet|remov)/.test(text)) return <DeleteRoundedIcon fontSize="small" />;
    if (/(updat|edit|chang|schedul)/.test(text)) return <EditRoundedIcon fontSize="small" />;
    if (/(creat|add|upload|new)/.test(text)) return <AddRoundedIcon fontSize="small" />;
    return getIcon(type);
  };

  const getColor = (type: string) => {
    switch (type) {
      case 'project': return theme.palette.primary.main;
      case 'activity': return theme.palette.success.main;
      case 'resource': return theme.palette.info.main;
      case 'post': return theme.palette.warning.main;
      case 'user': return theme.palette.secondary.main;
      default: return theme.palette.grey[500];
    }
  };

  const safeActivity = (activity: RecentActivity) => ({
    ...activity,
    userName: activity.userName || 'Unknown',
    createdAt: activity.createdAt || new Date().toISOString(),
    action: activity.action || t('home_recent_activity_action'),
    description: activity.description || '',
    type: activity.type || 'activity',
    entityId: activity.entityId || '',
  });

  if ((activities || []).length === 0) {
    return (
      <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {t('home_recent_activities')}
            </Typography>
          </Box>
          <EmptyState
            icon={<ActivityIcon sx={{ fontSize: 48 }} />}
            title={t('home_no_recent_activities')}
            description={t('home_guest_activities_description')}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider' }}>
      <CardContent sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {t('home_recent_activities')}
          </Typography>
        </Box>
        <List sx={{ p: 0 }}>
          {activities.slice(0, visibleCount).map((activity, index) => {
            const item = safeActivity(activity);
            return (
              <React.Fragment key={item.id}>
                <ListItem
                  sx={{
                    px: 0,
                    py: 1.5,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      bgcolor: 'action.hover',
                      borderRadius: 1,
                    },
                  }}
                  onClick={() => onNavigate(`/${item.type}s/${item.entityId}`)}
                >
                  <ListItemAvatar>
                    <Box
                      onClick={(e) => {
                        e.stopPropagation();
                        if (item.userId) onNavigate(`/users/${item.userId}`);
                      }}
                      sx={{ display: 'inline-flex', cursor: 'pointer', position: 'relative' }}
                    >
                      <Avatar
                        src={item.userAvatar}
                        sx={{
                          bgcolor: `${getColor(item.type)}15`,
                          color: getColor(item.type),
                          width: 40,
                          height: 40,
                        }}
                      >
                        {(item.userName || 'U').charAt(0).toUpperCase()}
                      </Avatar>
                      <Box
                        sx={{
                          position: 'absolute',
                          right: -2,
                          bottom: -2,
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          bgcolor: 'background.paper',
                          color: getColor(item.type),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        {getActionIcon(item.type, item.action)}
                      </Box>
                    </Box>
                  </ListItemAvatar>
                  <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography variant="body2" component="span" sx={{ fontWeight: 500 }}>
                            {item.action}
                          </Typography>
                          <Chip
                            label={item.type}
                            size="small"
                            sx={{
                              height: 20,
                              fontSize: '0.7rem',
                              bgcolor: `${getColor(item.type)}15`,
                              color: getColor(item.type),
                              fontWeight: 500,
                            }}
                          />
                        </Box>
                      }
                      secondary={
                        <Box>
                          <Typography variant="body2" component="span" color="text.secondary" sx={{ mb: 0.25 }}>
                            {item.description}
                          </Typography>
                          <Typography
                            variant="caption"
                            component="span"
                            color="text.secondary"
                            sx={{ textDecoration: 'underline', cursor: 'pointer', color: 'primary.main' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate(`/users/${item.userId}`);
                            }}
                          >
                            {item.userName}
                          </Typography>
                          <Typography variant="caption" component="span" color="text.secondary">
                            {' • '}{safeFormatDistanceToNow(item.createdAt, { addSuffix: true } as any)}
                          </Typography>
                        </Box>
                      }
                      secondaryTypographyProps={{ component: 'div' }}
                    />
                  <IconButton size="small" sx={{ color: 'text.secondary', flexShrink: 0, ml: 1 }}>
                    <ArrowIcon fontSize="small" />
                  </IconButton>
                </ListItem>
                {index < Math.min(visibleCount, activities.length) - 1 && <Divider variant="inset" component="li" sx={{ ml: 6 }} />}
              </React.Fragment>
            );
          })}
        </List>
        {visibleCount < activities.length && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button
              variant="outlined"
              onClick={() => setVisibleCount((prev) => prev + 5)}
              sx={{ borderRadius: 2 }}
            >
              {t('load_more')}
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default RecentActivities;
