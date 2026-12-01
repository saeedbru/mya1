import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Grid,
} from '@mui/material';
import { WorkspacesRounded as ProjectIcon, TaskAltRounded as ActivityIcon, Inventory2Rounded as ResourceIcon, DynamicFeedRounded as DeliverableIcon } from '@mui/icons-material';

interface ActivityChartProps {
  myContent: { projects: number; activities: number; resources: number; deliverables: number } | null;
}

const ActivityChart: React.FC<ActivityChartProps> = ({ myContent }) => {
  const { t } = useTranslation();

  const content = myContent || { projects: 0, activities: 0, resources: 0, deliverables: 0 };

  const metrics = [
    { key: 'projects', label: t('home_my_content_projects'), value: content.projects, color: 'primary', icon: <ProjectIcon /> },
    { key: 'activities', label: t('home_my_content_activities'), value: content.activities, color: 'success', icon: <ActivityIcon /> },
    { key: 'resources', label: t('home_my_content_resources'), value: content.resources, color: 'info', icon: <ResourceIcon /> },
    { key: 'deliverables', label: t('home_my_content_deliverables'), value: content.deliverables, color: 'warning', icon: <DeliverableIcon /> },
  ];

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 3 }}>
          {t('home_my_content_overview_30_days')}
        </Typography>
        <Grid container spacing={{ xs: 2, sm: 2, md: 3 }}>
          {metrics.map((metric) => (
            <Grid item xs={6} sm={3} key={metric.key}>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Box
                  sx={{
                    width: { xs: 36, sm: 40 },
                    height: { xs: 36, sm: 40 },
                    borderRadius: '50%',
                    bgcolor: `${metric.color}.light`,
                    color: `${metric.color}.dark`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mb: 1,
                  }}
                >
                  {React.cloneElement(metric.icon as React.ReactElement, { sx: { fontSize: { xs: 20, sm: 24 } } })}
                </Box>
                <Typography variant="h4" sx={{ fontWeight: 700, lineHeight: 1.2, color: `${metric.color}.main` }}>
                  {metric.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                  {metric.label}
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </Card>
  );
};

export default ActivityChart;
