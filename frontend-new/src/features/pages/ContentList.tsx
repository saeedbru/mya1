import React, { useState } from 'react';
import { Box, Container, Tabs, Tab, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Public as PublicIcon, Person as PersonIcon } from '@mui/icons-material';
import ProjectList from '../projects/components/ProjectList';
import ActivityList from '../activities/components/ActivityList';
import ResourceList from '../resources/components/ResourceList';

type ContentScope = 'all' | 'mine';

const ContentList: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [scope, setScope] = useState<ContentScope>('mine');

  const getActiveTab = () => {
    const path = location.pathname;
    if (path === '/activities') return 1;
    if (path === '/resources') return 2;
    return 0;
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    switch (newValue) {
      case 0:
        navigate('/projects');
        break;
      case 1:
        navigate('/activities');
        break;
      case 2:
        navigate('/resources');
        break;
      default:
        break;
    }
  };

  const handleScopeChange = (_event: React.MouseEvent<HTMLElement>, newScope: ContentScope | null) => {
    if (newScope) setScope(newScope);
  };

  const activeTab = getActiveTab();

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: { xs: 1.5, sm: 0 }, mb: { xs: 1, sm: 2 } }}>
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' }, fontWeight: 700 }}>
            {t('content_list_title') || 'Content'}
          </Typography>
          <ToggleButtonGroup
            value={scope}
            exclusive
            onChange={handleScopeChange}
            size="small"
            aria-label={t('content_scope') || 'Content scope'}
          >
            <ToggleButton value="all" aria-label={t('content_scope_all') || 'All contents'}>
              <PublicIcon sx={{ fontSize: 18, mr: 0.5 }} />
              {t('content_scope_all') || 'All'}
            </ToggleButton>
            <ToggleButton value="mine" aria-label={t('content_scope_mine') || 'My contents'}>
              <PersonIcon sx={{ fontSize: 18, mr: 0.5 }} />
              {t('content_scope_mine') || 'My contents'}
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {scope === 'all'
            ? (t('content_list_description') || 'Browse and manage your projects, activities, and resources')
            : (t('content_list_description_mine') || 'Showing only content you have a role in')}
        </Typography>
      </Box>

      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{ borderBottom: 1, borderColor: 'divider' }}
          aria-label={t('content_list_tabs') || 'Content types'}
        >
          <Tab label={t('projects_list') || 'Projects'} aria-label={t('projects_list') || 'Projects'} />
          <Tab label={t('activities_list') || 'Activities'} aria-label={t('activities_list') || 'Activities'} />
          <Tab label={t('resources_list') || 'Resources'} aria-label={t('resources_list') || 'Resources'} />
        </Tabs>
      </Box>

      <Box sx={{ mt: { xs: 2, sm: 3 } }}>
        {activeTab === 0 && <ProjectList myContentOnly={scope === 'mine'} />}
        {activeTab === 1 && <ActivityList myContentOnly={scope === 'mine'} />}
        {activeTab === 2 && <ResourceList myContentOnly={scope === 'mine'} />}
      </Box>
    </Container>
  );
};

export default ContentList;
