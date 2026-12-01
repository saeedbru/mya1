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
} from '@mui/material';
import {
  MenuBookRounded as DynamicFeedRoundedIcon,
  HelpOutlineRounded as HelpIcon,
  IntegrationInstructionsRounded as ApiIcon,
  ChevronRightRounded as ChevronIcon,
  WorkspacesRounded as ProjectDocIcon,
  TaskAltRounded as ActivityDocIcon,
  Inventory2Rounded as ResourceDocIcon,
  GroupsRounded as UsersDocIcon,
} from '@mui/icons-material';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { tokens } from '../../styles/tokens';

const Documentation: React.FC = () => {
  const { t } = useTranslation();
  const sections = [
    { title: 'Getting Started', description: 'Learn the basics of the A1 Platform', icon: <DynamicFeedRoundedIcon color="primary" />, path: '/documentation/getting-started' },
    { title: 'API Reference', description: 'Explore our REST API endpoints', icon: <ApiIcon color="primary" />, path: '/api' },
    { title: 'Projects', description: 'Create and manage projects', icon: <ProjectDocIcon color="primary" />, path: '/documentation/projects' },
    { title: 'Activities', description: 'Work with activities and tasks', icon: <ActivityDocIcon color="primary" />, path: '/documentation/activities' },
    { title: 'Resources', description: 'Upload and share resources', icon: <ResourceDocIcon color="primary" />, path: '/documentation/resources' },
    { title: 'Users & Teams', description: 'Manage users and team members', icon: <UsersDocIcon color="primary" />, path: '/documentation/users' },
  ];

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mt: { xs: 2, sm: 3, md: 4 }, mb: { xs: 2, sm: 3 } }}>
        <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', sm: '2.25rem', md: '3rem' }, fontWeight: 700, mb: { xs: 1, sm: 2 } }}>
          {t('documentation') || 'Documentation'}
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700 }}>
          {t('welcome_to_a1_description') || 'Welcome to the A1 Platform documentation. Learn how to use and integrate our platform.'}
        </Typography>

        <Grid container spacing={3} sx={{ mt: { xs: 2, sm: 3 } }}>
          {sections.map((section) => (
            <Grid item xs={12} sm={6} md={4} key={section.title}>
              <Card
                component={RouterLink}
                to={section.path}
                sx={{
                  height: '100%',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: tokens.transitions.base,
                  '&:hover': {
                    boxShadow: tokens.shadows.md,
                    transform: { xs: 'none', sm: 'translateY(-2px)' },
                  },
                }}
              >
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                    <Box sx={{ color: 'primary.main' }}>
                      {section.icon}
                    </Box>
                    <Typography variant="h6" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' }, fontWeight: 600 }}>
                      {section.title}
                    </Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {section.description}
                  </Typography>
                  <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 0.5, color: 'primary.main' }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {t('learn_more') || 'Learn more'}
                    </Typography>
                    <ChevronIcon sx={{ fontSize: 18, transform: { xs: 'none', sm: 'rotate(0deg)' } }} />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Paper sx={{ mt: { xs: 3, sm: 4, md: 5 }, p: { xs: 2, sm: 3 } }}>
          <Typography variant="h5" sx={{ fontSize: { xs: '1.25rem', sm: '1.5rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 2 } }}>
            {t('quick_links') || 'Quick Links'}
          </Typography>
          <Divider sx={{ mb: { xs: 1.5, sm: 2 } }} />
          <List>
            <ListItem
              button
              component={RouterLink}
              to="/api"
              sx={{ borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
            >
              <ListItemIcon><ApiIcon fontSize="small" /></ListItemIcon>
              <ListItemText
                primary={t('api_reference') || 'API Reference'}
                secondary={t('api_reference_desc') || 'Explore REST API endpoints'}
              />
              <ChevronIcon sx={{ color: 'text.secondary' }} />
            </ListItem>
            <ListItem
              button
              component={RouterLink}
              to="/help"
              sx={{ borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
            >
              <ListItemIcon><HelpIcon fontSize="small" /></ListItemIcon>
              <ListItemText
                primary={t('help_center') || 'Help Center'}
                secondary={t('help_center_desc') || 'Get help and support'}
              />
              <ChevronIcon sx={{ color: 'text.secondary' }} />
            </ListItem>
          </List>
        </Paper>
      </Box>
    </Container>
  );
};

export default Documentation;
