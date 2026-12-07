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
import { getStoredUser } from '../utils/authStorage';
import { getMilestoneTemplatesForDomain } from '../../../constants/milestoneTemplates';
import DateInputL10n from './DateInputL10n';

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

const ProjectOwnerField: React.FC<{ onOwnerReady: (user: any) => void; allUsers: any[] }> = ({ onOwnerReady, allUsers }) => {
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
        createPayload={{ role: 'user' }}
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
  onError,
}) => {
  const [ownerSelectedUser, setOwnerSelectedUser] = useState<any>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<{ name: string; plannedDate: string | null }[]>([]);
  const { t } = useTranslation();

  const submitBtnLabel = submitLabel || t('projects_create_button');

  const currentLanguage = getCurrentLanguage();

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
    console.log('AddProjectForm watchedDomain changed', { watchedDomain, milestonesBefore: milestones.length });
    if (watchedDomain) {
      const templates = getMilestoneTemplatesForDomain(watchedDomain, currentLanguage);
      setMilestones(templates);
    } else {
      setMilestones([]);
    }
  }, [watchedDomain, currentLanguage]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch('/users/public');
        if (response.ok) {
          const payload = await response.json();
          const users = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
          setAllUsers(users);

          const currentUser = getStoredUser();
          if (currentUser?.id || currentUser?._id) {
            const userId = String(currentUser.id || currentUser._id);
            const matched = users.find(
              (u: any) => String(u.id || u._id) === userId
            );
            if (matched) {
              setOwnerSelectedUser(matched);
            } else if (currentUser.username || currentUser.email || currentUser.name) {
              setOwnerSelectedUser({
                id: userId,
                username: currentUser.username,
                email: currentUser.email,
                name: currentUser.name,
              });
            }
          }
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
    if (!ownerSelectedUser) {
      const msg = t('pickOwnerOrRegister') || 'لطفاً مالک پروژه را از لیست انتخاب کنید یا کاربر جدید ثبت نام کنید.';
      onError?.(msg);
      return;
    }

    const team = ownerSelectedUser
      ? [
          {
            userId: String(ownerSelectedUser.id || ownerSelectedUser._id || ''),
            name: ownerSelectedUser.name || ownerSelectedUser.username || ownerSelectedUser.email,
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

    const payload: any = {
      projectname: data.projectname.trim(),
      projectDomain: data.projectDomain || '',
      ownerSelectedUser,
      schedule: {
        milestones: milestones.filter((m) => m.name && m.name.trim() !== ''),
      },
      team,
    };

    console.log('AddProjectForm handleSubmitWrapper', {
      projectDomain: data.projectDomain,
      milestoneCount: milestones.length,
      firstMilestoneName: milestones[0]?.name || null,
      hasSchedule: !!payload.schedule,
      hasMilestones: !!(payload.schedule?.milestones?.length),
      hasOnSubmit: !!onSubmit,
    });
    console.log('AddProjectForm milestones', milestones);
    console.log('AddProjectForm payload.schedule', payload.schedule);

    await onSubmit(payload);

    console.log('AddProjectForm handleSubmitWrapper after onSubmit');
    setOwnerSelectedUser(null);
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

          <ProjectOwnerField onOwnerReady={setOwnerSelectedUser} allUsers={allUsers} />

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
            </TextField>
          </Grid>

          {milestones.length > 0 && (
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
          )}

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
