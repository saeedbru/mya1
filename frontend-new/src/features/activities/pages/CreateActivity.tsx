import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Box,
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  Alert,
  FormControl,
  Select,
  MenuItem,
  Grid,
  InputLabel,
} from '@mui/material';
import {
  TaskAltRounded as TaskAltRoundedIcon,
  CheckCircle as CheckCircleIcon,
  PersonRounded as PersonRoundedIcon,
  WorkspacesRounded as BusinessIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import DateInputL10n from '../../../components/common/DateInputL10n';
import { getAPIBaseURL, apiFetch } from '../../../utils/api';
import { useAuth } from '../../../features/auth/context/AuthContext';
import { tokens } from '../../../styles/tokens';
import CreatePost from '../../../features/posts/components/CreatePost';

interface Project {
  id: string;
  projectname?: string;
  name?: string;
  schedule?: {
    milestones?: { id?: string; name?: string; title?: string }[];
  };
}

interface Milestone {
  id?: string;
  name?: string;
  title?: string;
}

function CreateActivity() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const currentProjectID = (location.state as any)?.currentProjectID as string | undefined;

  const [title, setTitle] = useState('');
  const [activityData, setActivityData] = useState({
    projectID: currentProjectID || '',
  });
  const [coordinatorSelectedUser, setCoordinatorSelectedUser] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ submit?: string }>({});
  const [success, setSuccess] = useState('');
  const [savedActivityName, setSavedActivityName] = useState('');
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [createdActivity, setCreatedActivity] = useState<any>(null);

  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [coordinatorName, setCoordinatorName] = useState('');

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>(currentProjectID);

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | undefined>(undefined);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadMilestones = async (projectId: string) => {
    setMilestonesLoading(true);
    setMilestones([]);
    setSelectedMilestoneId(undefined);
    try {
      const response = await apiFetch(`/api/v1/projects/${projectId}`);
      if (response.ok) {
        const data = await response.json();
        const projectMilestones = data?.schedule?.milestones || data?.milestones || [];
        setMilestones(Array.isArray(projectMilestones) ? projectMilestones : []);
      }
    } catch (error) {
      console.error('Error loading milestones:', error);
    } finally {
      setMilestonesLoading(false);
    }
  };

  useEffect(() => {
    const loadProjects = async () => {
      setProjectsLoading(true);
      try {
        const response = await apiFetch(`${getAPIBaseURL()}/projects/accessible`);
        if (response.ok) {
          const data = await response.json();
          setProjects(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error('Error loading projects:', error);
      } finally {
        setProjectsLoading(false);
      }
    };
    loadProjects();
  }, []);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await apiFetch('/users/public');
        if (response.ok) {
          const data = await response.json();
          setAllUsers(Array.isArray(data?.data) ? data.data : []);
        }
      } catch (error) {
        console.error('Failed to fetch users:', error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  useEffect(() => {
    if (currentProjectID) {
      const proj = projects.find((p) => String(p.id) === String(currentProjectID));
      if (proj) {
        setProjectSearch(proj.projectname || proj.name || '');
        setSelectedProjectId(String(proj.id));
        loadMilestones(String(currentProjectID));
      }
    }
  }, [currentProjectID, projects]);

  const _handleCoordinatorReady = (user: any) => {
    setCoordinatorSelectedUser(user);
    setCoordinatorName(user?.username || user?.name || user?.email || '');
  };

  const validate = () => {
    if (!title.trim()) {
      setErrors({ submit: t('activityNameRequired') || 'Activity name is required' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess('');
    setSavedActivityName('');
    if (!validate()) return;

    if (coordinatorName && !coordinatorSelectedUser) {
      const userExists = allUsers.find(
        (u) =>
          (u.username &&
            u.username.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.email && u.email.toLowerCase() === coordinatorName.toLowerCase())
      );
      if (userExists) {
        setCoordinatorSelectedUser(userExists);
      } else {
        setErrors({ submit: t('coordinatorNotFound') || 'Coordinator not found. Please select or create a user.' });
        return;
      }
    }

    const coordinatorEmail = (coordinatorSelectedUser?.email || '').trim();
    try {
      setSubmitting(true);
      const dataToSend: any = {
        title: title.trim(),
        ...(activityData.projectID ? { projectID: activityData.projectID } : {}),
        ...(coordinatorEmail ? { coordinator: coordinatorEmail, coordinator_id: coordinatorSelectedUser?.id } : {}),
        ...(startDate ? { planned_start_date: startDate, start_date: startDate } : {}),
        ...(endDate ? { planned_finish_date: endDate, finish_date: endDate } : {}),
      };

      const response = await apiFetch(`${getAPIBaseURL()}/activities`, {
        method: 'POST',
        body: JSON.stringify(dataToSend),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.statusText}`);
      }

      const created = await response.json();
      const newId = created?.activity?.id || created?.id;

      if (coordinatorEmail) {
        try {
          await apiFetch(`${getAPIBaseURL()}/inbox`, {
            method: 'POST',
            body: JSON.stringify({
              toEmail: coordinatorEmail,
              type: 'activity',
              itemId: newId,
              role: 'coordinator',
              message: t('coordinatorAssignedActivityMessage'),
            }),
          });
        } catch (inboxError) {
          console.error('Failed to send inbox notification:', inboxError);
        }
      }

      if (activityData.projectID && selectedMilestoneId) {
        try {
          const projectRes = await apiFetch(`/api/v1/projects/${activityData.projectID}`);
          let existingSchedule: any = {};
          if (projectRes.ok) {
            const projectData = await projectRes.json();
            existingSchedule = projectData?.schedule || {};
          }

          await apiFetch(`/api/v1/projects/${activityData.projectID}`, {
            method: 'PUT',
            body: JSON.stringify({
              schedule: {
                ...existingSchedule,
                activityMilestoneMap: {
                  ...(existingSchedule?.activityMilestoneMap || {}),
                  [newId]: selectedMilestoneId,
                },
              },
            }),
          });
        } catch (milestoneError) {
          console.error('Failed to save milestone mapping:', milestoneError);
        }
      }

      setCreatedActivity(created);
      setSuccess(t('activityCreatedSuccess') || 'Activity created successfully');
      setSavedActivityName(title.trim());
      setCreatePostOpen(true);
    } catch (error: any) {
      console.error('Error submitting activity data:', error);
      const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
      setErrors({
        submit: isAdmin
          ? error.message || t('errorCreatingActivity') || 'Error creating activity'
          : t('errorCreatingActivity') || 'Error creating activity',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostCreated = () => {
    setCreatedActivity(null);
    setCreatePostOpen(false);
    setTimeout(() => {
      navigate('/activities');
    }, 500);
  };

  const handlePostClose = () => {
    setCreatedActivity(null);
    setCreatePostOpen(false);
    setTimeout(() => {
      navigate('/activities');
    }, 500);
  };

  const handleReset = () => {
    setTitle('');
    setActivityData((prev) => ({
      ...prev,
      projectID: currentProjectID || '',
    }));
    setCoordinatorSelectedUser(null);
    setCoordinatorName('');
    setProjectSearch('');
    setMilestones([]);
    setSelectedMilestoneId(undefined);
    setStartDate('');
    setEndDate('');
    setErrors({});
    setSuccess('');
    setSavedActivityName('');
    setCreatedActivity(null);
    setCreatePostOpen(false);
  };

  const defaultContent = createdActivity ? `Created a new activity: ${createdActivity?.activity?.title || createdActivity?.title || title.trim()}` : '';

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ my: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: { xs: 2, sm: 3 } }}>
          <TaskAltRoundedIcon color="primary" />
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            {t('addNewActivity')}
          </Typography>
          {success && (
            <Alert severity="success" sx={{ marginInlineStart: 'auto', borderRadius: tokens.borderRadius.md }}>
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                <CheckCircleIcon sx={{ verticalAlign: 'middle' }} />
                {success}
              </Box>
            </Alert>
          )}
        </Box>

        {savedActivityName && (
          <Alert severity="info" sx={{ mb: { xs: 1, sm: 2 }, borderRadius: tokens.borderRadius.md }}>
            <Typography variant="body2">
              <strong>{t('activityName')}:</strong> {savedActivityName}
            </Typography>
          </Alert>
        )}

        <Paper sx={{ p: { xs: 2, sm: 3 } }}>
          <form onSubmit={handleSubmit} autoComplete="off">
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('activityName')}
                  InputLabelProps={{ shrink: true }}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('activityNamePlaceholder')}
                  autoFocus
                  error={Boolean(errors.submit)}
                  helperText={errors.submit}
                  required
                />
              </Grid>

              <Grid item xs={12}>
                <InputLabel sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', fontWeight: 500 }}>
                  <PersonRoundedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  {t('activity_coordinator')}
                </InputLabel>
                <EntityAutocomplete
                  entityType="user"
                  onSelect={(u) => setCoordinatorSelectedUser(u)}
                  onValueChange={(v) => {
                    setCoordinatorName(v);
                    if (!v) setCoordinatorSelectedUser(null);
                  }}
                  inputName="no-autofill-activities-add-coordinator"
                  placeholder={t('searchCoordinatorPlaceholder')}
                  showAllOnFocus={true}
                  allowCreate={true}
                  roleLabel={t('activity_coordinator')}
                  allUsers={allUsers}
                  createEndpoint="/users/create-placeholder"
                  createPayload={{ role: 'user' }}
                />
              </Grid>

               <Grid item xs={12}>
                <InputLabel sx={{ mb: 0.5, display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', fontWeight: 500 }}>
                  <BusinessIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  {t('project')}
                  {!currentProjectID && (
                    <span style={{ color: 'text.secondary' }}>({t('optional')})</span>
                  )}
                </InputLabel>
                <EntityAutocomplete
                  entityType="project"
                  items={projects}
                  onSelect={(project) => {
                    const name = project?.projectname || project?.name || project?.title || '';
                    setProjectSearch(name);
                    setSelectedProjectId(project?.id);
                    setActivityData((prev) => ({
                      ...prev,
                      projectID: String(project?.id || ''),
                    }));
                    setSelectedMilestoneId(undefined);
                    if (project?.id) {
                      loadMilestones(String(project.id));
                    }
                  }}
                  onValueChange={(val) => {
                    setProjectSearch(val);
                    if (!val) {
                      setSelectedProjectId(undefined);
                      setActivityData((prev) => ({
                        ...prev,
                        projectID: '',
                      }));
                      setSelectedMilestoneId(undefined);
                    }
                  }}
                  label={t('project')}
                  placeholder={t('searchProjectPlaceholder')}
                  disabled={!!currentProjectID}
                  showAllOnFocus={true}
                  allowCreate={false}
                  variant="outlined"
                  initialValue={projectSearch}
                  size="small"
                  loading={projectsLoading}
                />
              </Grid>

              <Grid item xs={12}>
                <FormControl size="small" fullWidth disabled={!activityData.projectID || milestonesLoading} InputLabelProps={{ shrink: true }}>
                  <InputLabel>{t('milestone')}</InputLabel>
                  <Select
                    value={selectedMilestoneId ?? ''}
                    displayEmpty
                    onChange={(e) => setSelectedMilestoneId(e.target.value === '' ? undefined : String(e.target.value))}
                  >
                    <MenuItem value={-1}>
                      <em>{t('none') || 'None'}</em>
                    </MenuItem>
                    {milestones.map((m) => (
                      <MenuItem key={m.id || Math.random()} value={m.id || ''}>
                        {m.name || m.title || ''}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6}>
                <DateInputL10n
                  label={t('plannedStart')}
                  value={startDate}
                  onChange={(val) => setStartDate(val || '')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <DateInputL10n
                  label={t('plannedFinish')}
                  value={endDate}
                  onChange={(val) => setEndDate(val || '')}
                />
              </Grid>
            </Grid>

            {errors.submit && (
              <Alert severity="error" sx={{ my: { xs: 1.5, sm: 2 }, borderRadius: tokens.borderRadius.md }}>
                {errors.submit}
              </Alert>
            )}

            <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={submitting}
              >
                {submitting ? t('adding') : t('addActivity')}
              </Button>
              <Button
                type="button"
                variant="outlined"
                onClick={handleReset}
                disabled={submitting}
              >
                {t('reset')}
              </Button>
            </Box>
          </form>
        </Paper>
      </Box>
      <CreatePost
        open={createPostOpen}
        onClose={handlePostClose}
        onPostCreated={handlePostCreated}
        defaultContent={defaultContent}
      />
    </Container>
  );
}

export default CreateActivity;
