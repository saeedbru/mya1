import React from 'react';
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Tabs,
  Tab,
  Chip,
} from '@mui/material';
import { Api as ApiIcon } from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../styles/tokens';

interface Endpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  description: string;
  params: string;
  response: string;
  category: 'projects' | 'activities' | 'resources' | 'users';
}

const APIReference: React.FC = () => {
  const { t } = useTranslation();
  const [tab, setTab] = React.useState(0);

  const endpoints: Endpoint[] = [
    {
      method: 'GET',
      path: '/api/v1/projects',
      description: 'List all projects',
      params: 'page, limit, status, type',
      response: '{"data": [...], "total": 100}',
      category: 'projects',
    },
    {
      method: 'GET',
      path: '/api/v1/projects/:id',
      description: 'Get project by ID',
      params: 'id (path)',
      response: '{"id": "...", "name": "...", ...}',
      category: 'projects',
    },
    {
      method: 'POST',
      path: '/api/v1/projects',
      description: 'Create a new project',
      params: 'name, description, type, visibility, priority',
      response: '{"id": "...", "name": "...", ...}',
      category: 'projects',
    },
    {
      method: 'PUT',
      path: '/api/v1/projects/:id',
      description: 'Update project',
      params: 'id (path), name, description, ...',
      response: '{"id": "...", ...}',
      category: 'projects',
    },
    {
      method: 'DELETE',
      path: '/api/v1/projects/:id',
      description: 'DeleteRounded project',
      params: 'id (path)',
      response: '{}',
      category: 'projects',
    },
    {
      method: 'GET',
      path: '/api/v1/activities',
      description: 'List activities',
      params: 'projectId, status, type, page, limit',
      response: '{"data": [...], "total": 50}',
      category: 'activities',
    },
    {
      method: 'POST',
      path: '/api/v1/activities',
      description: 'Send activity details to the assigned coordinator by email and, when enabled, SMS.',
      params: 'title, description, type, priority, projectId, coordinator_id',
      response: '{"id": "...", "title": "...", ...}',
      category: 'activities',
    },
    {
      method: 'GET',
      path: '/api/v1/resources',
      description: 'List resources',
      params: 'projectId, type, page, limit',
      response: '{"data": [...], "total": 50}',
      category: 'resources',
    },
    {
      method: 'POST',
      path: '/api/v1/resources',
      description: 'Upload resource',
      params: 'file, name, description, type',
      response: '{"id": "...", "name": "...", ...}',
      category: 'resources',
    },
    {
      method: 'GET',
      path: '/api/v1/posts',
      description: 'List posts',
      params: 'page, limit, authorId, visibility',
      response: '{"data": [...], "total": 50}',
      category: 'resources',
    },
    {
      method: 'POST',
      path: '/api/v1/posts',
      description: 'Create post',
      params: 'content, images, visibility',
      response: '{"id": "...", "content": "...", ...}',
      category: 'resources',
    },
    {
      method: 'GET',
      path: '/api/v1/users/me',
      description: 'Get current user',
      params: 'None',
      response: '{"id": "...", "email": "...", ...}',
      category: 'users',
    },
    {
      method: 'PATCH',
      path: '/api/v1/admin/users/:id',
      description: 'Update user account details (admin only)',
      params: 'id (path), name, email, phone, role, status',
      response: '{"id": "...", "email": "...", ...}',
      category: 'users',
    },
    {
      method: 'PATCH',
      path: '/api/v1/admin/users/:id/profile',
      description: 'Update any user profile (admin only)',
      params: 'id (path), profile fields',
      response: '{"id": "...", "email": "...", ...}',
      category: 'users',
    },
  ];

  const getMethodColor = (method: string): 'success' | 'primary' | 'warning' | 'info' | 'error' | 'default' => {
    switch (method) {
      case 'GET':
        return 'success';
      case 'POST':
        return 'primary';
      case 'PUT':
        return 'warning';
      case 'PATCH':
        return 'info';
      case 'DELETE':
        return 'error';
      default:
        return 'default';
    }
  };

  const filteredEndpoints = tab === 0
    ? endpoints
    : endpoints.filter((ep) => {
        const category = tab === 1
          ? 'projects'
          : tab === 2
            ? 'activities'
            : tab === 3
              ? 'resources'
              : 'users';
        return ep.category === category;
      });

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1, sm: 2 } }}>
          <ApiIcon sx={{ fontSize: { xs: 28, sm: 32 }, color: 'primary.main' }} />
          <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' }, fontWeight: 700 }}>
            {t('api_reference') || 'API Reference'}
          </Typography>
        </Box>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700 }}>
          {t('browse_api_endpoints') || 'Browse and explore our REST API endpoints'}
        </Typography>
      </Box>

      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <Tabs
          value={tab}
          onChange={(_, newValue) => setTab(newValue)}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: 'divider' }}
          aria-label={t('api_reference_tabs') || 'API endpoint categories'}
        >
          <Tab label={t('api_all_endpoints') || 'All Endpoints'} />
          <Tab label={t('projects') || 'Projects'} />
          <Tab label={t('activities') || 'Activities'} />
          <Tab label={t('resources') || 'Resources'} />
          <Tab label={t('users') || 'Users'} />
        </Tabs>
      </Box>

      <Grid container spacing={3}>
        {filteredEndpoints.map((ep, idx) => (
          <Grid item xs={12} md={6} key={idx}>
            <Card>
              <CardContent sx={{ p: { xs: 2, sm: 3 }, height: '100%' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: { xs: 1, sm: 1.5 }, flexWrap: 'wrap' }}>
                  <Chip
                    label={ep.method}
                    size="small"
                    color={getMethodColor(ep.method)}
                    sx={{ fontWeight: 600, minWidth: 70 }}
                  />
                  <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all' }}>
                    {ep.path}
                  </Typography>
                </Box>

                <Typography variant="body2" sx={{ mb: { xs: 1, sm: 1.5 }, color: 'text.secondary' }}>
                  {ep.description}
                </Typography>

                <Box sx={{ mb: { xs: 1, sm: 1.5 } }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                    {t('api_parameters') || 'Parameters'}:
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ marginInlineStart: 0.5 }}>
                    {ep.params}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    p: { xs: 1.5, sm: 2 },
                    bgcolor: 'background.default',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: tokens.borderRadius.md,
                  }}
                  role="region"
                  aria-label={t('api_response') || 'Response example'}
                >
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', mb: 0.5, display: 'block' }}>
                    {t('api_response') || 'Response'}:
                  </Typography>
                  <Typography
                    variant="caption"
                    component="pre"
                    sx={{
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                      color: 'text.primary',
                      display: 'block',
                      overflowX: 'auto',
                    }}
                  >
                    {ep.response}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Container>
  );
};

export default APIReference;
