import React, { useState, useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import {
  Box,
  TextField,
  Button,
  Grid,
  CircularProgress,
  Alert,
  Typography,
  IconButton,
} from '@mui/material';
import {
  WorkspacesRounded as WorkspacesRoundedIcon,
  PersonRounded as PersonRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  AddRounded as AddRoundedIcon,
} from '@mui/icons-material';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import { CreateProjectData } from '../types/project.types';
import { projectDomains } from '../../../constants/projectDomains';
import { getTranslatedDomainLabel, getTranslatedGroupLabel, getCurrentLanguage, tUI } from '../../../constants/projectDomainTranslations';
import { useTranslation } from 'react-i18next';
import DateInputL10n from './DateInputL10n';
import { getUserDisplayName } from '../../../utils/userDisplayName';

const createProjectSchema = yup.object().shape({
  projectname: yup.string().min(3, tUI('projectNameMin') || 'Name must be at least 3 characters').max(100, tUI('projectNameMax') || 'Name must not exceed 100 characters').required(tUI('projectNameRequired') || 'Name is required'),
  projectDomain: yup.string().optional(),
});

interface AddProjectFormProps {
  onSubmit: (data: any) => void | Promise<void>;
  submitLabel?: string;
  loading?: boolean;
  error?: string;
  success?: string;
  defaultValues?: Partial<CreateProjectData>;
  onError?: (message: string) => void;
}

const ProjectOwnerField: React.FC<{ onOwnerReady: (user: any) => void; allUsers: any[]; projectName?: string }> = ({ onOwnerReady, allUsers, projectName }) => {
  const { t } = useTranslation();

  return (
    <Grid item xs={12} sm={6}>
      <Typography variant="subtitle2" gutterBottom>
        <PersonRoundedIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
{t('add_project_form_project_owner') || 'مالک پروژه'}
      </Typography>
      <EntityAutocomplete
        entityType="user"
        onSelect={(user) => {
          onOwnerReady(user);
        }}
        inputName="no-autofill-project-owner"
        placeholder={t('add_project_form_search_owner')}
        showAllOnFocus={true}
        allowCreate={true}
        roleLabel={t('add_project_form_project_owner')}
        allUsers={allUsers}
        createEndpoint="/users/create-placeholder"
        createPayload={{ role: 'user', entityType: t('project'), entityName: projectName || '' }}
        createEmailHelperText={t('project_team_phone_format_hint')}
        normalizeIranianPhoneOnCreate
      />
    </Grid>
  );
};

const AddProjectForm: React.FC<AddProjectFormProps> = ({
  onSubmit,
  submitLabel = 'AddRounded Project',
  loading = false,
  error,
  success,
  defaultValues,
}) => {
  const [ownerSelectedUser, setOwnerSelectedUser] = useState<any>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<{ name: string; plannedDate: string | null }[]>([]);
  const [customDomain, setCustomDomain] = useState('');
  const { t } = useTranslation();

  const OTHER_DOMAIN_VALUE = '__other__';
  const isKnownDomain = (value: string) =>
    projectDomains.some((g) => g.options.some((opt) => opt.value === value));

  const submitBtnLabel = submitLabel || t('projects_create_button');

  const methods = useForm<CreateProjectData>({
    resolver: yupResolver(createProjectSchema),
    defaultValues: {
      projectname: '',
      projectDomain: '',
      ...defaultValues,
    },
  });

  const watchedDomain = methods.watch('projectDomain', '');

  useEffect(() => {
    const initial = ((defaultValues?.projectDomain || '') as string).trim();
    if (initial && !isKnownDomain(initial)) {
      methods.setValue('projectDomain', OTHER_DOMAIN_VALUE);
      setCustomDomain(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch('/users/public');
        if (response.ok) {
          const payload = await response.json();
          const users = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
          setAllUsers(users);
        }
      } catch (error) {
        console.error('Failed to fetch users:', error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  const _handleOwnerReady = (user: any) => {
    setOwnerSelectedUser(user);
  };

  const handleMilestoneNameChange = (index: number, value: string) => {
    setMilestones((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], name: value };
      return updated;
    });
  };

  const handleMilestoneDateChange = (index: number, value: string) => {
    setMilestones((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], plannedDate: value || null };
      return updated;
    });
  };

  const handleAddMilestone = () => {
    setMilestones((prev) => [...prev, { name: '', plannedDate: null }]);
  };

  const handleDeleteMilestone = (index: number) => {
    setMilestones((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmitWrapper = async (data: CreateProjectData) => {
    const team = ownerSelectedUser
      ? [
          {
            userId: String(ownerSelectedUser.id || ownerSelectedUser._id || ''),
            name: getUserDisplayName(ownerSelectedUser, ''),
            role: 'Project Owner',
            category: 'team',
            assignment: {
              targetUserId: String(ownerSelectedUser.id || ownerSelectedUser._id || ''),
              masking: 'private',
              createdAt: new Date().toISOString(),
            },
          },
        ]
      : [];

    const selectedDomain = data.projectDomain || '';
    const resolvedDomain = selectedDomain === OTHER_DOMAIN_VALUE ? customDomain.trim() : selectedDomain;

    const payload: any = {
      projectname: data.projectname.trim(),
      projectDomain: resolvedDomain,
      ownerSelectedUser,
      schedule: {
        milestones: milestones.filter((m) => m.name && m.name.trim() !== ''),
      },
      team,
    };

    await onSubmit(payload);

    setOwnerSelectedUser(null);
    setCustomDomain('');
    methods.reset({
      projectname: '',
      projectDomain: '',
    });
    setMilestones([]);
  };

  return (
    <FormProvider {...methods}>
       <form onSubmit={methods.handleSubmit(handleSubmitWrapper)} autoComplete="off">
        <Grid container spacing={2}>
          <Grid item xs={12}>
            <Typography variant="h6" gutterBottom>
              <WorkspacesRoundedIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
              {t('add_project_form_basic_information') || 'اطلاعات پایه'}
            </Typography>
          </Grid>

          <Grid item xs={12}>
            <TextField
              fullWidth
              size="small"
              label={t('projectName')}
              {...methods.register('projectname')}
              error={!!methods.formState.errors.projectname}
              helperText={methods.formState.errors.projectname?.message}
              required
            />
          </Grid>

          <ProjectOwnerField onOwnerReady={setOwnerSelectedUser} allUsers={allUsers} projectName={methods.watch('projectname') || ''} />

          <Grid item xs={12} sm={6}>
            <Typography variant="subtitle2" gutterBottom>
              {tUI('projectDomain')}
            </Typography>
            <TextField
              select
              fullWidth
              size="small"
              {...methods.register('projectDomain')}
              error={!!methods.formState.errors.projectDomain}
              SelectProps={{ native: true }}
            >
              <option value="">{tUI('selectDomain')}</option>
              {projectDomains.map((g: { group: string; options: { value: string; label: string }[] }) => (
                <optgroup
                  key={g.group}
                  label={getTranslatedGroupLabel(g.group, getCurrentLanguage())}
                >
                  {g.options.map((opt: { value: string; label: string }) => (
                    <option key={opt.value} value={opt.value}>
                      {getTranslatedDomainLabel(opt.value, getCurrentLanguage())}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value={OTHER_DOMAIN_VALUE}>{tUI('other')}</option>
            </TextField>
            {watchedDomain === OTHER_DOMAIN_VALUE && (
              <TextField
                fullWidth
                size="small"
                sx={{ mt: 1 }}
                label={tUI('customDomain')}
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
              />
            )}
          </Grid>

          <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom sx={{ mt: 1 }}>
                {t('schedule_editor_milestones', { count: milestones.length }) || 'مراحل'}
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {milestones.map((milestone, index) => (
                  <Box
                    key={index}
                    sx={{
                      display: 'flex',
                      gap: 1,
                      alignItems: 'center',
                      p: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1,
                    }}
                  >
                    <TextField
                      fullWidth
                      size="small"
                      label={t('schedule_editor_name_label') || 'نام'}
                      value={milestone.name}
                      onChange={(e) => handleMilestoneNameChange(index, e.target.value)}
                    />
                    <Box sx={{ minWidth: 200 }}>
                      <DateInputL10n
                        label={t('schedule_editor_date_label') || 'تاریخ'}
                        value={milestone.plannedDate || ''}
                        onChange={(val) => handleMilestoneDateChange(index, val)}
                      />
                    </Box>
                    <IconButton
                      color="error"
                      onClick={() => handleDeleteMilestone(index)}
                      disabled={loading}
                      sx={{ flexShrink: 0 }}
                    >
                      <DeleteRoundedIcon />
                    </IconButton>
                  </Box>
                ))}
                <Button
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={handleAddMilestone}
                  disabled={loading}
                  fullWidth
                >
                  {t('schedule_editor_add_milestone') || 'افزودن مرحله'}
                </Button>
              </Box>
            </Grid>

          {error && (
            <Grid item xs={12}>
              <Alert severity="error">{error}</Alert>
            </Grid>
          )}

          {success && (
            <Grid item xs={12}>
              <Alert severity="success">{success}</Alert>
            </Grid>
          )}

          <Grid item xs={12}>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
              <Button type="submit" variant="contained" disabled={loading} startIcon={loading ? <CircularProgress size={20} /> : null}>
                {loading ? t('add_project_form_creating_project') : submitBtnLabel}
              </Button>
            </Box>
          </Grid>
        </Grid>
      </form>
    </FormProvider>
  );
};

export default AddProjectForm;
