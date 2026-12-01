import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  TextField,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  InputAdornment,
  useMediaQuery,
  useTheme,
  Fade,
  Zoom,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  CloseRounded as CloseRoundedIcon,
  Inventory2Rounded as Inventory2RoundedIcon,
  Category as MaterialIcon,
  Refresh as RefreshIcon,
  CheckCircle as SuccessIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useCreateResource } from '../hooks/useCreateResource';
import { useResourceStore } from '../store/resource.store';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import resourceService from '../services/resource.service';

interface AddResourceModalProps {
  open: boolean;
  onClose: () => void;
  source?: string;
  activityId?: string;
  projectId?: string;
  onSuccess?: () => void;
  hideModeToggle?: boolean;
}

type ResourceMode = 'create' | 'existing';

const AddResourceModal: React.FC<AddResourceModalProps> = ({ open, onClose, source, activityId, projectId, onSuccess, hideModeToggle }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const {
    isLoading,
    error,
    success,
    createdResource,
    allUsers,
    selectedProvider: _selectedProvider,
    providerName: _providerName,
    projects,
    projectSearch,
    activities,
    activitySearch,
    filteredActivities,
    resourceType,
    register,
    handleSubmit,
    errors,
    onSubmit,
    handleReset,
    setProjectSearch,
    setActivitySearch,
    setSelectedProvider,
    setProviderName,
    isActivityLocked,
    isProjectLocked,
  } = useCreateResource(source, activityId, open, projectId, onSuccess);
  const [customType, setCustomType] = useState('');
  const [mode, setMode] = useState<ResourceMode>('create');
  const [selectedExistingResource, setSelectedExistingResource] = useState<any>(null);
  const [linkingLoading, setLinkingLoading] = useState(false);
  const [linkingError, setLinkingError] = useState('');
  const [linkingSuccess, setLinkingSuccess] = useState('');

  const { addResource } = useResourceStore();

  useEffect(() => {
    if (createdResource) {
      addResource(createdResource);
    }
  }, [createdResource, addResource]);

  useEffect(() => {
    if (!open) {
      handleReset();
      setMode('create');
      setSelectedExistingResource(null);
      setLinkingError('');
      setLinkingSuccess('');
      setCustomType('');
    }
  }, [open, handleReset]);

  useEffect(() => {
    if (success) {
      onClose();
    }
  }, [success, onClose]);

  useEffect(() => {
    if (linkingSuccess) {
      onClose();
    }
  }, [linkingSuccess, onClose]);

  useEffect(() => {
    if (hideModeToggle && mode !== 'create') {
      setMode('create');
    }
  }, [hideModeToggle, mode]);

  const handleClose = () => {
    if (!isLoading && !linkingLoading) {
      handleReset();
      setMode('create');
      setSelectedExistingResource(null);
      setLinkingError('');
      setLinkingSuccess('');
      setCustomType('');
      onClose();
    }
  };

  const handleCreateFormSubmit = handleSubmit((data) => {
    const finalData = data.type === 'OTHER' && customType ? { ...data, type: customType } : data;
    onSubmit(finalData);
  });

  const handleLinkExistingResource = async () => {
    if (!selectedExistingResource) return;

    setLinkingError('');
    setLinkingSuccess('');
    setLinkingLoading(true);

    try {
      const selectedProject = projects.find(
        (p) => (p.projectname || p.name || '').toLowerCase() === projectSearch.toLowerCase()
      );
      const selectedActivity = filteredActivities.find(
        (a) => (a.name || a.title || '').toLowerCase() === activitySearch.toLowerCase()
      );

      let projectIdToLink: string | undefined;
      let activityIdToLink: string | undefined;

      if (activityId) {
        activityIdToLink = String(activityId);
        const activity = activities.find((a) => String(a.id) === String(activityId));
        projectIdToLink = activity?.projectID ? String(activity.projectID) : undefined;
      } else {
        projectIdToLink = selectedProject?.id ? String(selectedProject.id) : (projectId ? String(projectId) : undefined);
        activityIdToLink = selectedActivity?.id ? String(selectedActivity.id) : undefined;
      }

      const isDeliverable = source === 'deliverables';

      await resourceService.linkResourceToProjectActivity(
        String(selectedExistingResource.id),
        projectIdToLink,
        activityIdToLink,
        isDeliverable
      );

      setLinkingSuccess(t('resource_linked_success') || 'Resource linked successfully');

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err: any) {
      console.error('Error linking resource:', err);
      const errorMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to link resource';
      setLinkingError(errorMessage);
    } finally {
      setLinkingLoading(false);
    }
  };

  const selectedProject = projects.find(
    (p) => (p.projectname || p.name || '').toLowerCase() === projectSearch.toLowerCase()
  );
  const projectActivities = selectedProject
    ? activities.filter((a) => String(a.projectID || '') === String(selectedProject.id))
    : [];
  const showActivityField = !!selectedProject && !projectId && projectActivities.length > 0;

  const renderTypeSelector = () => (
    <>
      <FormControl fullWidth error={!!errors.type}>
        <InputLabel shrink>{t('resource_type')}</InputLabel>
        <Select
          {...register('type')}
          value={resourceType || ''}
          label={t('resource_type')}
          error={!!errors.type}
          inputProps={{ autoComplete: 'off' }}
        >
          <MenuItem value="material">{t('resource_type_material') || 'Material'}</MenuItem>
          <MenuItem value="equipment">{t('resource_type_equipment') || 'Equipment'}</MenuItem>
          <MenuItem value="service">{t('resource_type_service') || 'Service'}</MenuItem>
          <MenuItem value="OTHER">{t('resources_other') || 'Other'}</MenuItem>
        </Select>
      </FormControl>
      {resourceType === 'OTHER' && (
        <TextField
          fullWidth
          label={t('resource_type')}
          value={customType}
          onChange={(e) => setCustomType(e.target.value)}
          placeholder={t('resource_type_placeholder') || 'Select or enter a type'}
          error={!!errors.type}
          helperText={typeof errors.type?.message === 'string' ? errors.type.message : ''}
          InputLabelProps={{ shrink: true }}
          sx={{ mt: 2 }}
          autoComplete="new-password"
        />
      )}
    </>
  );

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
      TransitionComponent={Fade}
      PaperProps={{
        sx: {
          borderRadius: isMobile ? 0 : 3,
          background: theme.palette.mode === 'dark' ? '#1e1e2e' : '#ffffff',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        },
      }}
    >
      <DialogTitle sx={{
        pb: 2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: `linear-gradient(135deg, ${theme.palette.primary.main}10 0%, ${theme.palette.primary.main}05 100%)`,
        borderBottom: `1px solid ${theme.palette.divider}`,
      }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {mode === 'create' ? (t('create_resource_title') || 'Create Resource') : (t('link_existing_resource_title') || 'Link Existing Resource')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {mode === 'create' ? (t('create_resource_subtitle') || 'AddRounded a new resource to your collection') : (t('link_existing_resource_subtitle') || 'Use an existing resource from the marketplace')}
          </Typography>
        </Box>
        <IconButton
          onClick={handleClose}
          disabled={isLoading || linkingLoading}
          sx={{
            bgcolor: theme.palette.action.hover,
            '&:hover': { bgcolor: theme.palette.action.selected },
          }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: { xs: 2, sm: 3 }, pt: { xs: 3, sm: 4 } }}>
        {(success || linkingSuccess) && (
          <Zoom in={!!(success || linkingSuccess)}>
            <Alert
              severity="success"
              icon={<SuccessIcon />}
              sx={{ mb: 3, borderRadius: 2 }}
              action={
                <IconButton
                  aria-label="close"
                  color="inherit"
                  size="small"
                  onClick={handleClose}
                >
                  <CloseRoundedIcon fontSize="inherit" />
                </IconButton>
              }
            >
              {success || linkingSuccess}
            </Alert>
          </Zoom>
        )}

        {(error || linkingError) && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => { setLinkingError(''); }}>
            {error || linkingError}
          </Alert>
        )}

        {!hideModeToggle && (
          <Box sx={{ mb: 3 }}>
            <ToggleButtonGroup
              value={mode}
              exclusive
              onChange={(_, newMode) => newMode && setMode(newMode)}
              aria-label="resource mode"
              fullWidth
            >
              <ToggleButton value="create" aria-label="create new">
                <Inventory2RoundedIcon sx={{ mr: 1 }} />
                {t('create_new_resource') || 'Create New'}
              </ToggleButton>
              <ToggleButton value="existing" aria-label="use existing">
                <LinkIcon sx={{ mr: 1 }} />
                {t('use_existing_resource') || 'Use Existing'}
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
        )}

        {mode === 'create' && (
           <form onSubmit={handleCreateFormSubmit} style={{ marginTop: 8 }} autoComplete="off">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <TextField
                fullWidth
                 label={t('resource_name')}
                 {...register('title')}
                 error={!!errors.title}
                 helperText={typeof errors.title?.message === 'string' ? errors.title.message : ''}
                 autoComplete="new-password"
                 disabled={isLoading}
                 InputProps={{
                   startAdornment: (
                     <InputAdornment position="start">
                       <Box
                         sx={{
                           width: 32,
                           height: 32,
                           borderRadius: 1.5,
                           display: 'flex',
                           alignItems: 'center',
                           justifyContent: 'center',
                           bgcolor: theme.palette.primary.main + '10',
                           color: theme.palette.primary.main,
                         }}
                       >
                         <MaterialIcon fontSize="small" />
                       </Box>
                     </InputAdornment>
                   ),
                 }}
               />
               {renderTypeSelector()}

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
              />

              {showActivityField && (
                <EntityAutocomplete
                  entityType="activity"
                  items={filteredActivities}
                  onSelect={(activity) => {
                    setActivitySearch(activity?.name || activity?.title || '');
                  }}
                  onValueChange={(val) => setActivitySearch(val)}
                  label={t('activity')}
                  placeholder={t('create_resource_search_activity')}
                  disabled={isActivityLocked || isLoading}
                  showAllOnFocus={true}
                  allowCreate={false}
                  variant="outlined"
                  initialValue={activitySearch}
                />
              )}

              <Box>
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
                  inputName="no-autofill-resource-provider-modal"
                  label={t('resource_provider')}
                  placeholder={t('create_resource_search_provider')}
                  showAllOnFocus={true}
                  allowCreate={true}
                  variant="outlined"
                  roleLabel={t('resource_provider')}
                  allUsers={allUsers}
                  createEndpoint="/users/create-placeholder"
                  createPayload={{ role: 'user' }}
                />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                  {t('create_resource_search_user')}
                </Typography>
              </Box>
            </Box>
          </form>
        )}

        {!hideModeToggle && mode === 'existing' && (
          <form autoComplete="off">
            <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Box>
              <EntityAutocomplete
                entityType="resource"
                onSelect={(resource) => setSelectedExistingResource(resource)}
                onValueChange={(val) => {
                  if (!val) setSelectedExistingResource(null);
                }}
                label={t('select_existing_resource') || 'Select Existing Resource'}
                placeholder={t('resources_search_resources') || 'ManageSearchRounded resources...'}
                fetchEndpoint="/api/v1/resources?limit=50"
                showAllOnFocus={true}
                showSecondaryText={false}
                variant="outlined"
              />
              {selectedExistingResource && (
                <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2 }}>
                  {t('selected_resource') || 'Selected'}: <strong>{selectedExistingResource.resourcename || selectedExistingResource.name || selectedExistingResource.title}</strong>
                  {selectedExistingResource.type && ` (${selectedExistingResource.type})`}
                </Alert>
              )}
            </Box>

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
               disabled={isProjectLocked || linkingLoading}
               showAllOnFocus={true}
               allowCreate={false}
               variant="outlined"
               initialValue={projectSearch}
             />

             {showActivityField && (
               <EntityAutocomplete
                 entityType="activity"
                 items={filteredActivities}
                 onSelect={(activity) => {
                   setActivitySearch(activity?.name || activity?.title || '');
                 }}
                 onValueChange={(val) => setActivitySearch(val)}
                 label={t('activity')}
                 placeholder={t('create_resource_search_activity')}
                 disabled={isActivityLocked || linkingLoading}
                 showAllOnFocus={true}
                 allowCreate={false}
                 variant="outlined"
                 initialValue={activitySearch}
               />
             )}
          </Box>
          </form>
        )}
      </DialogContent>

      <DialogActions sx={{
        px: { xs: 2, sm: 3 },
        pb: { xs: 2, sm: 3 },
        pt: 0,
        gap: 1.5,
        flexDirection: isMobile ? 'column-reverse' : 'row',
      }}>
        {mode === 'create' ? (
          <>
            <Button
              variant="outlined"
              onClick={() => {
                setCustomType('');
                handleReset();
              }}
              disabled={isLoading}
              fullWidth={isMobile}
              startIcon={<RefreshIcon />}
            >
              {t('reset')}
            </Button>
            <Button
              variant="contained"
              onClick={handleCreateFormSubmit}
              disabled={isLoading}
              fullWidth={isMobile}
              sx={{
                background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                boxShadow: `0 4px 14px ${theme.palette.primary.main}40`,
                '&:hover': {
                  boxShadow: `0 6px 20px ${theme.palette.primary.main}60`,
                },
                '&:disabled': {
                  background: theme.palette.action.disabledBackground,
                  boxShadow: 'none',
                },
              }}
            >
              {isLoading ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                <>
                  <Inventory2RoundedIcon sx={{ mr: 1 }} />
                  {t('addResource')}
                </>
              )}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="outlined"
              onClick={() => {
                setSelectedExistingResource(null);
                setLinkingError('');
                setLinkingSuccess('');
              }}
              disabled={linkingLoading}
              fullWidth={isMobile}
            >
              {t('reset') || 'Reset'}
            </Button>
            <Button
              variant="contained"
              onClick={handleLinkExistingResource}
              disabled={!selectedExistingResource || linkingLoading}
              fullWidth={isMobile}
              sx={{
                background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
                boxShadow: `0 4px 14px ${theme.palette.primary.main}40`,
                '&:hover': {
                  boxShadow: `0 6px 20px ${theme.palette.primary.main}60`,
                },
                '&:disabled': {
                  background: theme.palette.action.disabledBackground,
                  boxShadow: 'none',
                },
              }}
            >
              {linkingLoading ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                <>
                  <LinkIcon sx={{ mr: 1 }} />
                  {t('link_resource') || 'Link Resource'}
                </>
              )}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AddResourceModal;
