import React from 'react';
import { Box,
  Container, Typography,
  Button, Grid,
  Card, CardContent } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

const ProjectsTestPage: React.FC = () => {
  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" gutterBottom>
          t(&apos;&apos;&apos;projects_test_page&apos;&apos;_title&apos;)
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          t(&apos;&apos;&apos;test_page_this_page_demons&apos;&apos;trates&apos;)
        </Typography>

        <Grid container spacing={3} sx={{ mt: 2 }}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  t(&apos;&apos;&apos;projects_test_project_comp&apos;&apos;onents&apos;)
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Button
                    variant="contained"
                    component={RouterLink}
                    to="/projects"
                    fullWidth
                  >
                    t(&apos;&apos;&apos;projects_test_projec&apos;&apos;t_list&apos;)
                  </Button>
                  <Button
                    variant="outlined"
                    component={RouterLink}
                    to="/projects/create"
                    fullWidth
                  >
                    t(&apos;&apos;&apos;projects_test_create_p&apos;&apos;roject&apos;)
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  t(&apos;&apos;&apos;test_page_feature_&apos;&apos;status&apos;)
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Typography>? Project Types & Interfaces</Typography>
                  <Typography>? Project API Service</Typography>
                  <Typography>? Project StorefrontRounded (Zustand)</Typography>
                  <Typography>? Component</Typography>
                  <Typography>? Component</Typography>
                  <Typography>? Component</Typography>
                  <Typography>? Form Validation (Yup)</Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  t(&apos;&apos;&apos;test_page_features_imple&apos;&apos;mented&apos;)
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_project_mana&apos;&apos;gement&apos;)
                    </Typography>
                    <ul>
                      <li>Create projects with detailed information</li>
                      <li>EditRounded and update projects</li>
                      <li>DeleteRounded/archive projects</li>
                      <li>Project types (personal, team, organization)</li>
                      <li>VisibilityRounded control (public, private, org)</li>
                      <li>Priority levels (low, medium, high, urgent)</li>
                      <li>Status tracking (draft, active, completed, archived)</li>
                      <li>Progress tracking</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_team_mana&apos;&apos;gement&apos;)
                    </Typography>
                    <ul>
                      <li>AddRounded members to projects</li>
                      <li>Member roles (owner, admin, manager, member, viewer)</li>
                      <li>Member permissions</li>
                      <li>Invite members via email</li>
                      <li>Remove members</li>
                      <li>Member status tracking</li>
                      <li>Leave projects</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_project_d&apos;&apos;etails&apos;)
                    </Typography>
                    <ul>
                      <li>Budget and currency</li>
                      <li>Start/end dates</li>
                      <li>Deadline tracking</li>
                      <li>Location</li>
                      <li>Website and repository links</li>
                      <li>Cover image</li>
                      <li>Tags and categories</li>
                      <li>DescriptionRounded</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_user_expe&apos;&apos;rience&apos;)
                    </Typography>
                    <ul>
                      <li>Grid-based project display</li>
                      <li>ManageSearchRounded functionality</li>
                      <li>Filter by type, status, priority</li>
                      <li>Infinite scroll pagination</li>
                      <li>Responsive design</li>
                      <li>Loading states</li>
                      <li>Error handling</li>
                      <li>Progress indicators</li>
                    </ul>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  t(&apos;&apos;&apos;projects_test_project_m&apos;&apos;etrics&apos;)
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                  <Box sx={{ p: 2, backgroundColor: 'grey.100', borderRadius: 1 }}>
                    <Typography variant="h6">t(&apos;&apos;&apos;projects_test_m&apos;&apos;embers&apos;)</Typography>
                    <Typography variant="body2" color="text.secondary">
                      t(&apos;&apos;&apos;projects_test_track_tea&apos;&apos;m_size&apos;)
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2, backgroundColor: 'grey.100', borderRadius: 1 }}>
                    <Typography variant="h6">t(&apos;&apos;&apos;projects_test_acti&apos;&apos;vities&apos;)</Typography>
                    <Typography variant="body2" color="text.secondary">
                      t(&apos;&apos;&apos;projects_test_total_com&apos;&apos;pleted&apos;)
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2, backgroundColor: 'grey.100', borderRadius: 1 }}>
                    <Typography variant="h6">t(&apos;&apos;&apos;projects_test_res&apos;&apos;ources&apos;)</Typography>
                    <Typography variant="body2" color="text.secondary">
                      t(&apos;&apos;&apos;projects_test_shared_res&apos;&apos;ources&apos;)
                    </Typography>
                  </Box>
                  <Box sx={{ p: 2, backgroundColor: 'grey.100', borderRadius: 1 }}>
                    <Typography variant="h6">t(&apos;&apos;&apos;projects_test&apos;&apos;_posts&apos;)</Typography>
                    <Typography variant="body2" color="text.secondary">
                      t(&apos;&apos;&apos;projects_test_project_discu&apos;&apos;ssions&apos;)
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  t(&apos;&apos;&apos;test_page_api_fe&apos;&apos;atures&apos;)
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_project_oper&apos;&apos;ations&apos;)
                    </Typography>
                    <ul>
                      <li>CRUD operations</li>
                      <li>ManageSearchRounded and filter</li>
                      <li>Duplicate projects</li>
                      <li>Archive/unarchive</li>
                      <li>Get statistics</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_member_oper&apos;&apos;ations&apos;)
                    </Typography>
                    <ul>
                      <li>AddRounded/update/remove members</li>
                      <li>Invite members</li>
                      <li>Accept invites</li>
                      <li>Get member list</li>
                      <li>Permission management</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_se&apos;&apos;ttings&apos;)
                    </Typography>
                    <ul>
                      <li>Get/update settings</li>
                      <li>Member invite settings</li>
                      <li>Notification preferences</li>
                      <li>Retention policy</li>
                      <li>Guest access</li>
                    </ul>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Typography variant="subtitle2" gutterBottom>
                      t(&apos;&apos;&apos;projects_test_relate&apos;&apos;d_data&apos;)
                    </Typography>
                    <ul>
                      <li>Get project activities</li>
                      <li>Get project resources</li>
                      <li>Link to posts</li>
                      <li>Member management</li>
                    </ul>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default ProjectsTestPage;




