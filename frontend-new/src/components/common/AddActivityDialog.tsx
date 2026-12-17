import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Button, TextField, Alert, CircularProgress, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import { AddRounded as TaskAltRoundedIcon, WorkspacesRounded as BusinessIcon } from '@mui/icons-material';
import DateInputL10n from './DateInputL10n';
import EntityAutocomplete from './EntityAutocomplete';
import StandardDialog from './StandardDialog';
import { useRTL } from '../../contexts/RTLContext';
import { getStoredUser } from '../../features/projects/utils/authStorage';
import { getUserDisplayName } from '../../utils/userDisplayName';

const userCanEditProject = (project: any): boolean => {
  const user = getStoredUser();
  if (!user) return false;
  const role = String(user.role || '').toLowerCase();
  if (role === 'admin') return true;
  const meId = String(user.id || '');
  const meEmail = String(user.email || '').toLowerCase();
  if (meId) {
    if (Array.isArray(project.team)) {
      const isOwner = project.team.some(
        (m: any) =>
          m &&
          String(m.role || '').toLowerCase() === 'project owner' &&
          String(m.userId || '') === meId
      );
      if (isOwner) return true;
    }
    const creatorId = String(project.creator_id || project.creatorId || '');
    if (creatorId && creatorId === meId) return true;
  }
  if (meEmail) {
    const acl = project.acl || {};
    const editArr = Array.isArray(acl.edit) ? acl.edit : [];
    if (editArr.some((e: any) => String(e).toLowerCase() === meEmail)) return true;
  }
  return false;
};

export interface AddActivityDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    projectId?: string;
    coordinatorId?: string;
    coordinatorName?: string;
    startDate?: string;
    endDate?: string;
    milestoneId?: string;
    milestoneIndex?: number;
  }) => void | Promise<void>;
  isSubmitting?: boolean;
  error?: string;
  allUsers: any[];
  projects: any[];
  lockedProjectName?: string;
  lockedProjectId?: string;
  milestones?: { id?: string; name?: string; title?: string }[];
  defaultMilestoneId?: string;
  defaultMilestoneIndex?: number;
}

const AddActivityDialog: React.FC<AddActivityDialogProps> = ({
  open,
  onClose,
  onSubmit,
  isSubmitting = false,
  error,
  allUsers,
  projects = [],
  lockedProjectName,
  lockedProjectId,
  milestones = [],
  defaultMilestoneId,
  defaultMilestoneIndex,
}) => {
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [coordinatorName, setCoordinatorName] = useState('');
  const [coordinatorId, setCoordinatorId] = useState<string | undefined>(undefined);
  const [coordinatorSelectedUser, setCoordinatorSelectedUser] = useState<any>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [milestoneId, setMilestoneId] = useState<string | undefined>(defaultMilestoneId || (defaultMilestoneIndex !== undefined && milestones[defaultMilestoneIndex]?.id ? milestones[defaultMilestoneIndex].id : undefined));
  const [milestoneIndex, setMilestoneIndex] = useState<number | undefined>(defaultMilestoneIndex);
  const [localMilestones, setLocalMilestones] = useState<{ id?: string; name?: string; title?: string }[]>([]);
  const [milestonesLoading] = useState(false);
  const { t } = useTranslation();
  const { isRTL } = useRTL();

  const editableProjects = useMemo(() => (projects || []).filter(userCanEditProject), [projects]);

  useEffect(() => {
    if (open) {
      setTitle('');
      setProjectId(lockedProjectId || '');
      setCoordinatorName('');
      setCoordinatorId(undefined);
      setCoordinatorSelectedUser(null);
      setStartDate('');
      setEndDate('');
      setLocalMilestones([]);
      const initialId = defaultMilestoneId || (defaultMilestoneIndex !== undefined && milestones[defaultMilestoneIndex]?.id ? milestones[defaultMilestoneIndex].id : undefined);
      setMilestoneId(initialId);
      setMilestoneIndex(defaultMilestoneIndex);
    }
  }, [open, lockedProjectId, defaultMilestoneId, defaultMilestoneIndex, milestones]);

  const handleSubmit = async () => {
    if (!title.trim()) return;
    await onSubmit({
      title: title.trim(),
      projectId: projectId || lockedProjectId,
      coordinatorId: coordinatorSelectedUser?.id || coordinatorId,
      coordinatorName: coordinatorName.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      milestoneId: milestoneId || undefined,
      milestoneIndex: milestoneIndex,
    });
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <StandardDialog
      open={open}
      onClose={handleClose}
      size="sm"
      title={
        lockedProjectName ? t('add_activity_dialog_title_new') : t('add_activity_dialog_title_add')
      }
      actions={
        <>
          <Button onClick={handleClose} disabled={isSubmitting} size="small">
            {t('cancel_button')}
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!title.trim() || isSubmitting}
            size="small"
          >
            {isSubmitting ? <CircularProgress size={20} /> : t('save_button')}
          </Button>
        </>
      }
    >
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1 }}>
        <TextField
          autoFocus
          fullWidth
          label={
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <TaskAltRoundedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
              {t('activity_name')}
              <span style={{ color: 'error.main' }}>*</span>
            </Box>
          }
          value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('activity_name_placeholder')}
            size="small"
                sx={{ '& input': { textAlign: isRTL ? 'right !important' : 'left !important' } }}
            inputProps={{ dir: isRTL ? 'rtl' : 'ltr', style: { textAlign: isRTL ? 'right' : 'left' } }}
        />
        <Box>
          {lockedProjectName ? (
            <Box
              sx={{
                p: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'action.hover',
                color: 'text.secondary',
              }}
            >
              {lockedProjectName}
            </Box>
          ) : (
            <Select
              fullWidth
              size="small"
              value={projectId ?? ''}
              displayEmpty
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <BusinessIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  {t('project_label')}
                  <span style={{ color: 'text.secondary' }}>({t('optional')})</span>
                </Box>
              }
              onChange={(e) => {
                const val = e.target.value;
                setProjectId(val === '' ? '' : String(val));
              }}
              inputProps={{ dir: isRTL ? 'rtl' : 'ltr' }}
              sx={{ '& input': { textAlign: isRTL ? 'right !important' : 'left !important' } }}
            >
              <MenuItem value=""><em>{t('none_option')}</em></MenuItem>
              {editableProjects.map((p) => (
                <MenuItem key={String(p.id)} value={String(p.id)}>
                  {p.projectname || p.name || ''}
                </MenuItem>
              ))}
            </Select>
          )}
        </Box>

        <Box>
            <EntityAutocomplete
              entityType="user"
              size="small"
              variant="outlined"
              onSelect={(u) => {
              setCoordinatorSelectedUser(u);
              setCoordinatorName(getUserDisplayName({ ...u, id: undefined }, ''));
            }}
            onValueChange={(v) => {
              setCoordinatorName(v);
              if (!v) {
                setCoordinatorSelectedUser(null);
                setCoordinatorId(undefined);
              }
            }}
            inputName="no-autofill-add-activity-coordinator"
            placeholder={t('search_coordinator_placeholder')}
            showAllOnFocus={true}
            allowCreate={true}
            roleLabel={t('coordinator_role')}
            allUsers={allUsers}
            createEndpoint="/users/create-placeholder"
            createPayload={{ role: 'user', entityType: t('activity'), entityName: title }}
          />
        </Box>

        <Box>
          <FormControl fullWidth size="small" disabled={!projectId || milestonesLoading}>
            <InputLabel shrink>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <BusinessIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                {t('milestone_label')}
              </Box>
            </InputLabel>
            <Select
              value={milestoneId ?? ''}
              displayEmpty
              label={
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <BusinessIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                  {t('milestone_label')}
                </Box>
              }
              onChange={(e) => {
                const val = e.target.value;
                setMilestoneId(val === '' ? undefined : String(val));
                const displayMilestones = localMilestones.length > 0 ? localMilestones : milestones;
                const idx = displayMilestones.findIndex((m) => String(m.id) === String(val));
                setMilestoneIndex(idx >= 0 ? idx : undefined);
              }}
            >
              <MenuItem value=""><em>{t('none_option')}</em></MenuItem>
              {milestonesLoading && (
                <MenuItem disabled>
                  <em>{t('loading')}</em>
                </MenuItem>
              )}
              {(localMilestones.length > 0 ? localMilestones : milestones).map((m) => (
                <MenuItem key={m.id || Math.random()} value={m.id || ''}>
                  {m.name || m.title || ''}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        <Box sx={{ display: 'flex', gap: 2 }}>
          <DateInputL10n
            label={t('planned_start')}
            value={startDate}
            onChange={(val) => setStartDate(val || '')}
          />
          <DateInputL10n
            label={t('planned_finish')}
            value={endDate}
            onChange={(val) => setEndDate(val || '')}
          />
        </Box>
      </Box>
    </StandardDialog>
  );
};

export default AddActivityDialog;

