import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
} from '@mui/material';
import {
  Inventory2Rounded as Inventory2RoundedIcon,
} from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCreateResource } from '../hooks/useCreateResource';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import { tokens } from '../../../styles/tokens';
import CreatePost from '../../../features/posts/components/CreatePost';

const CreateResource: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const source = searchParams.get('source');
  const activityId = searchParams.get('activityId');

  const [createPostOpen, setCreatePostOpen] = useState(false);

  const {
    isLoading,
    error,
    success,
    createdResource,
    allUsers,
    projects,
    projectSearch,
    activities,
    resourceType,
    register,
    handleSubmit,
    errors,
    onSubmit,
    setProjectSearch,
    setActivitySearch,
    setSelectedProvider,
    setProviderName,
    isActivityLocked,
    isProjectLocked,
  } = useCreateResource(source || undefined, activityId || undefined, true, undefined, () => {
    setCreatePostOpen(true);
  });

  const [customType, setCustomType] = useState('');

  const selectedProject = projects.find(
    (p) => (p.projectname || p.name || '').toLowerCase() === projectSearch.toLowerCase()
  );
  const projectActivities = selectedProject
    ? activities.filter((a) => String(a.projectID || '') === String(selectedProject.id))
    : [];
  const showActivityField = !!selectedProject && projectActivities.length > 0;

  const handleClose = () => {
    setCreatePostOpen(false);
    navigate('/resources');
  };

  const handlePostCreated = () => {
    setCreatePostOpen(false);
    navigate('/resources');
  };

  const defaultContent = createdResource ? `Created a new resource: ${createdResource?.title || ''}` : '';

  return (
    <Container maxWidth="md" sx={{ px: { xs: 1, sm: 2, md: 3 } }}>
      <Box sx={{ mb: { xs: 2, sm: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 } }}>
          <Box
            sx={{
              width: { xs: 36, sm: 48 },
              height: { xs: 36, sm: 48 },
              borderRadius: tokens.borderRadius.md,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
          >
            <Inventory2RoundedIcon sx={{ fontSize: { xs: 24, sm: 32 } }} />
          </Box>
          <Box>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', sm: '2rem' } }}>
              {t('create_resource_title')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('create_resource_subtitle') || 'AddRounded a new resource to your collection'}
            </Typography>
          </Box>
        </Box>
      </Box>

      {success && (
        <Alert severity="success" sx={{ mb: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          {success}
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
          {error}
        </Alert>
      )}

      <Paper sx={{ p: { xs: 2, sm: 3 } }} elevation={0} variant="outlined">
        <Box component="form" onSubmit={handleSubmit((data) => {
          if (data.type === 'OTHER' && customType) {
            data.type = customType;
          }
          onSubmit(data);
        })} autoComplete="off">
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <TextField
                size="small"
                fullWidth
                label={t('resource_name')}
                {...register('title')}
                error={!!errors.title}
                helperText={typeof errors.title?.message === 'string' ? errors.title.message : ''}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" error={!!errors.type}>
                <InputLabel shrink>{t('resource_type')}</InputLabel>
                <Select
                  fullWidth
                  {...register('type')}
                  defaultValue=""
                  label={t('resource_type')}
                  error={!!errors.type}
                >
                  <MenuItem value="material">{t('resource_type_material') || 'Material'}</MenuItem>
                  <MenuItem value="equipment">{t('resource_type_equipment') || 'Equipment'}</MenuItem>
                  <MenuItem value="service">{t('resource_type_service') || 'Service'}</MenuItem>
                  <MenuItem value="OTHER">{t('resources_other') || 'Other'}</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            <Grid item xs={12} sm={6}>
              <EntityAutocomplete
                entityType="project"
                items={projects}
                onSelect={(project) => {
                  setProjectSearch(project?.projectname || project?.name || project?.title || '');
                  setActivitySearch('');
                }}
                onValueChange={(val) => setProjectSearch(val)}
                label={t('project')}
                placeholder={t('create_resource_search_project')}
                disabled={isProjectLocked || isLoading}
                showAllOnFocus={true}
                allowCreate={false}
                variant="outlined"
                initialValue={projectSearch}
                size="small"
              />
            </Grid>

            {resourceType === 'OTHER' && (
              <Grid item xs={12}>
                <TextField
                  size="small"
                  fullWidth
                  label={t('resource_type')}
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                  placeholder={t('resource_type_placeholder') || 'Select or enter a type'}
                  error={!!errors.type}
                  helperText={typeof errors.type?.message === 'string' ? errors.type.message : ''}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            )}

            {showActivityField && (
              <Grid item xs={12}>
                <EntityAutocomplete
                  entityType="activity"
                  items={projectActivities}
                  onSelect={(activity) => setActivitySearch(activity?.name || activity?.title || '')}
                  onValueChange={(val) => setActivitySearch(val)}
                  label={t('activity')}
                  placeholder={t('create_resource_search_activity')}
                  disabled={isActivityLocked || isLoading}
                  showAllOnFocus={true}
                  allowCreate={false}
                  size="small"
                />
              </Grid>
            )}

            <Grid item xs={12}>
              <EntityAutocomplete
                entityType="user"
                onSelect={(user) => {
                  setSelectedProvider(user);
                  setProviderName(user?.username || user?.name || user?.email || '');
                }}
                onValueChange={(val) => {
                  setProviderName(val);
                  if (!val) setSelectedProvider(null);
                }}
                inputName="no-autofill-resource-provider"
                label={t('resource_provider')}
                placeholder={t('create_resource_search_provider')}
                showAllOnFocus={true}
                allowCreate={true}
                variant="outlined"
                roleLabel={t('resource_provider')}
                allUsers={allUsers}
                createEndpoint="/users/create-placeholder"
                createPayload={{ role: 'user' }}
                size="small"
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                {t('create_resource_search_user')}
              </Typography>
            </Grid>

          </Grid>

          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2, flexDirection: { xs: 'column-reverse', sm: 'row' } }}>
            <Button
              type="submit"
              variant="contained"
              disabled={isLoading}
              sx={{ order: { xs: 1, sm: 0 } }}
            >
              {isLoading ? <CircularProgress size={24} /> : t('addResource')}
            </Button>
            <Button
              type="button"
              variant="outlined"
              onClick={handleClose}
              disabled={isLoading}
              sx={{ order: { xs: 2, sm: 0 } }}
            >
              {t('cancel') || 'Cancel'}
            </Button>
          </Box>
        </Box>
      </Paper>

      <CreatePost
        open={createPostOpen}
        onClose={handleClose}
        onPostCreated={handlePostCreated}
        defaultContent={defaultContent}
      />
    </Container>
  );
};

export default CreateResource;
