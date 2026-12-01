import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  LinearProgress,
  Avatar, Button,
} from '@mui/material';
import {
  WorkspacesRounded as ProjectIcon,
  GroupsRounded as TeamIcon,
  TaskAltRounded as ActivityIcon,
  ArrowForward as ArrowIcon,
} from '@mui/icons-material';
import { safeFormatDistanceToNow } from '@/utils/date';
import { ProjectPreview } from '../types/home.types';
import EmptyState from '@/components/common/EmptyState';

interface MyProjectsProps {
  projects: ProjectPreview[];
  onNavigate: (route: string) => void;
  isGuest?: boolean;
  totalCount?: number;
}

const MyProjects: React.FC<MyProjectsProps> = ({ projects, onNavigate, isGuest, totalCount }) => {
  const { t } = useTranslation();

  const getStatusLabel = (status?: string) => {
    if (!status) return '';
    switch (status) {
      case 'draft':
        return t('project_status_draft');
      case 'active':
        return t('project_status_active');
      case 'completed':
        return t('project_status_completed');
      case 'archived':
        return t('project_status_archived');
      default:
        return status;
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'completed':
        return 'info';
      case 'draft':
        return 'default';
      case 'archived':
        return 'secondary';
      default:
        return 'default';
    }
  };

  const safeProjects = projects || [];
  const hasKnownProjects = (totalCount ?? 0) > 0;

  if (safeProjects.length === 0) {
    if (isGuest) {
      return (
        <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
          <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {t('home_my_projects')}
              </Typography>
            </Box>
            <EmptyState
              icon={<ProjectIcon sx={{ fontSize: 48 }} />}
              title={t('home_no_projects')}
              description={t('home_guest_projects_description')}
            />
          </CardContent>
        </Card>
      );
    }

    if (hasKnownProjects) {
      return (
        <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
          <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                {t('home_my_projects')}
              </Typography>
            </Box>
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 4 }}>
              <ProjectIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 1.5 }}>
                {t('home_projects_unavailable', { count: totalCount })}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button variant="contained" size="small" onClick={() => onNavigate('/projects')} sx={{ textTransform: 'none' }}>
                  {t('home_view_all')}
                </Button>
                <Button variant="outlined" size="small" onClick={() => onNavigate('/projects/create')} sx={{ textTransform: 'none' }}>
                  {t('home_create_first_project')}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
        <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {t('home_my_projects')}
            </Typography>
          </Box>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <ProjectIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 1.5 }}>
              {t('home_no_projects')}
            </Typography>
            <Button
              variant="contained"
              size="small"
              onClick={() => onNavigate('/projects/create')}
              sx={{ textTransform: 'none' }}
            >
              {t('home_create_first_project')}
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', height: '100%' }}>
      <CardContent sx={{ p: { xs: 2, sm: 2.5, md: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {t('home_my_projects')}
          </Typography>
          <Button
            variant="text"
            size="small"
            onClick={() => onNavigate('/projects')}
            endIcon={<ArrowIcon />}
            sx={{ textTransform: 'none' }}
          >
            {t('home_view_all')}
          </Button>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {safeProjects.slice(0, 4).map((project) => {
            const progress = typeof project.progress === 'number' ? project.progress : 0;
            const statusColor = getStatusColor(project.status);
            return (
              <Box
                key={project.id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  p: 1.5,
                  borderRadius: 2,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  border: '1px solid',
                  borderColor: 'divider',
                  '&:hover': {
                    borderColor: 'primary.main',
                    bgcolor: 'action.hover',
                  },
                }}
                onClick={() => onNavigate(`/projects/${project.id}`)}
              >
                <Avatar
                  src={project.coverimage}
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: 'primary.light',
                    color: 'primary.dark',
                  }}
                >
                  {!project.coverimage && <ProjectIcon fontSize="small" />}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {project.projectname}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, ml: 1 }}>
                      {progress}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={progress}
                    sx={{
                      height: 4,
                      borderRadius: 2,
                      bgcolor: 'action.hover',
                      mb: 0.5,
                      '& .MuiLinearProgress-bar': {
                        borderRadius: 2,
                      },
                    }}
                  />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    {project.status && (
                      <Chip
                        label={getStatusLabel(project.status)}
                        size="small"
                        color={statusColor as any}
                        sx={{ height: 20, fontSize: '0.7rem', fontWeight: 500 }}
                      />
                    )}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <TeamIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">
                        {(project.memberCount ?? 0)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <ActivityIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">
                        {(project.activityCount ?? 0)}
                      </Typography>
                    </Box>
                    {project.updatedAt && (
                      <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                        {safeFormatDistanceToNow(project.updatedAt, { addSuffix: true } as any)}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Box>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
};

export default MyProjects;

