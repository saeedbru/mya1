import React from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Chip,
  Avatar,
} from '@mui/material';
import {
  HelpOutlineRounded as HelpIcon,
  IntegrationInstructionsRounded as ApiIcon,
  WorkspacesRounded as ProjectDocIcon,
  TaskAltRounded as ActivityDocIcon,
  Inventory2Rounded as ResourceDocIcon,
  GroupsRounded as UsersDocIcon,
  ChevronLeftRounded,
  ChevronRightRounded,
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRTL } from '../../contexts/RTLContext';
import { tokens } from '../../styles/tokens';

const Documentation: React.FC = () => {
  const { t } = useTranslation();
  const { isRTL } = useRTL();
  const ChevronIcon = isRTL ? ChevronLeftRounded : ChevronRightRounded;

  const sections = [
    {
      title: t('documentation_getting_started') || 'Getting Started',
      description: t('documentation_getting_started_desc') || 'Set up your account, create your first project, and start using the platform.',
      icon: <HelpIcon color="primary" />,
      path: '/documentation/getting-started',
    },
    {
      title: t('documentation_api_reference') || 'API Reference',
      description: t('documentation_api_reference_desc') || 'Complete API documentation, authentication methods, endpoints, and code examples for developers.',
      icon: <ApiIcon color="primary" />,
      path: '/documentation/api',
    },
    {
      title: t('documentation_projects') || 'Projects',
      description: t('documentation_projects_desc') || 'Create, track, and manage projects, team members, and milestones.',
      icon: <ProjectDocIcon color="primary" />,
      path: '/documentation/projects',
    },
    {
      title: t('documentation_activities') || 'Activities & Tasks',
      description: t('documentation_activities_desc') || 'Create tasks, assign to members, track progress, and set deadlines.',
      icon: <ActivityDocIcon color="primary" />,
      path: '/documentation/activities',
    },
    {
      title: t('documentation_resources') || 'Resources',
      description: t('documentation_resources_desc') || 'Upload, share, and manage project files and resources.',
      icon: <ResourceDocIcon color="primary" />,
      path: '/documentation/resources',
    },
    {
      title: t('documentation_users') || 'Users & Teams',
      description: t('documentation_users_desc') || 'Manage users, invite team members, and define roles and permissions.',
      icon: <UsersDocIcon color="primary" />,
      path: '/documentation/users',
    },
  ];

  const quickLinks = [
    {
      title: t('documentation_api_reference') || 'API Reference',
      secondary: t('documentation_api_reference_desc') || 'Explore all API endpoints.',
      icon: <ApiIcon fontSize="small" />,
      path: '/documentation/api',
    },
    {
      title: t('documentation_help_center') || 'Help Center',
      secondary: t('documentation_help_center_desc') || 'Find answers and get support from our team.',
      icon: <HelpIcon fontSize="small" />,
      path: '/help',
    },
  ];

  return (
    <Container
      maxWidth="xl"
      dir={isRTL ? 'rtl' : 'ltr'}
      lang={isRTL ? 'fa' : 'en'}
      sx={{ px: { xs: 1, sm: 2, md: 3 } }}
    >
      <Box sx={{ mt: { xs: 2, sm: 3, md: 5 }, mb: { xs: 3, sm: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
          <Avatar sx={{ bgcolor: 'primary.main', color: 'common.white', ml: -0.5 }}>&lt;/&gt;</Avatar>
          <Typography variant="h2" sx={{ fontWeight: 700, letterSpacing: '-0.5px' }}>
            {t('documentation_title') || 'Documentation'}
          </Typography>
          <Chip
            size="small"
            variant="outlined"
            label={t('documentation_last_updated') || 'Last updated'}
            sx={{ color: 'text.secondary', borderColor: 'divider', ml: 0.5 }}
          />
        </Box>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 720, mt: 1.5, mb: 3, lineHeight: 1.7 }}>
          {t('documentation_intro') || 'Welcome to the A1 Platform documentation. Browse the sections below to learn how to use the platform.'}
        </Typography>

        <Typography variant="h6" sx={{ fontWeight: 600, mb: { xs: 2, sm: 3 }, color: 'primary.dark' }}>
          {t('documentation_start_here') || 'Start Here'}
        </Typography>
        <Grid container spacing={3}>
          { sections.map((section) => (
            <Grid item xs={12} sm={6} md={4} key={section.title}>
              <Card
                component={RouterLink}
                to={section.path}
                sx={{
                  height: '100%',
                  textDecoration: 'none',
                  color: 'inherit',
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: tokens.borderRadius.lg,
                  transition: tokens.transitions.base,
                  '&:hover': {
                    borderColor: 'primary.main',
                    boxShadow: tokens.shadows.md,
                    transform: { xs: 'none', sm: 'translateY(-4px)' },
                  },
                }}
              >
                <CardContent sx={{ p: { xs: 2.5, sm: 3 }, display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                    <Box sx={{ p: 1.5, bgcolor: 'primary.light', borderRadius: tokens.borderRadius.md, color: 'primary.dark' }}>
                      {section.icon}
                    </Box>
                    <Chip
                      size="small"
                      color="default"
                      variant="outlined"
                      label={t('documentation_guide') || 'Guide'}
                      sx={{ fontSize: '0.65rem', fontWeight: 600, color: 'text.secondary', borderColor: 'divider' }}
                    />
                  </Box>
                  <Typography variant="h6" sx={{ fontWeight: 600, mb: 1, lineHeight: 1.4 }}>
                    {section.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6, flexGrow: 1 }}>
                    {section.description}
                  </Typography>
                  <Box sx={{ mt: 'auto', pt: 2, display: 'flex', alignItems: 'center', gap: 0.5, color: 'primary.main' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {t('documentation_learn_more') || 'Learn more'}
                    </Typography>
                    <ChevronIcon sx={{ fontSize: 18 }} />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Paper sx={{ mt: { xs: 4, sm: 5 }, p: { xs: 3, sm: 4 }, borderRadius: tokens.borderRadius.xl }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 2 }}>
            <Avatar sx={{ bgcolor: 'secondary.main', color: 'common.white', width: 32, height: 32, fontSize: 18 }}>&nbsp;</Avatar>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              {t('documentation_quick_links') || 'Quick Links'}
            </Typography>
          </Box>
          <Divider sx={{ mb: 2 }} />
          <List>
            {quickLinks.map((link) => (
              <ListItem
                key={link.title}
                button
                component={RouterLink}
                to={link.path}
                sx={{
                  borderRadius: tokens.borderRadius.md,
                  '&:hover': { bgcolor: 'action.hover' },
                  py: 1,
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>{link.icon}</ListItemIcon>
                <ListItemText
                  primary={link.title}
                  primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                  secondary={link.secondary}
                  secondaryTypographyProps={{ variant: 'caption', color: 'text.secondary' }}
                />
                <ChevronIcon sx={{ color: 'text.secondary', fontSize: 18 }} />
              </ListItem>
            ))}
          </List>
        </Paper>
      </Box>
    </Container>
  );
};

export default Documentation;
