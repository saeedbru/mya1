import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Box,
  CircularProgress,
  Alert, FormControl,
  InputLabel,
  Select,
  Typography,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import EntityAutocomplete from '../../../components/common/EntityAutocomplete';
import DateInputL10n from '../../projects/components/DateInputL10n';

interface AssignTaskDialogProps {
  open: boolean;
  onClose: () => void;
  onAssign: (taskData: any) => Promise<void>;
  entityType: 'project' | 'activity' | 'resource';
  entityId: string;
  users?: any[];
}

interface User {
  id: string;
  name?: string;
  username?: string;
  email: string;
  avatar?: string;
  firstName?: string;
  lastName?: string;
}

const AssignTaskDialog: React.FC<AssignTaskDialogProps> = ({
  open,
  onClose,
  onAssign,
  entityType,
  entityId,
  users = [],
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taskData, setTaskData] = useState({
    userId: '',
    projectId: entityType === 'project' ? entityId : '',
    activityId: entityType === 'activity' ? entityId : '',
    resourceId: entityType === 'resource' ? entityId : '',
    title: '',
    description: '',
    dueDate: null as string | null,
    priority: 'medium',
    role: t('team_role_contributor'),
  });
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  useEffect(() => {
    if (users && users.length > 0) {
      setAllUsers(users.map((u: any) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email || '',
        avatar: u.avatar,
        firstName: u.firstName,
        lastName: u.lastName,
      })));
    }
  }, [users, open]);

  const _handleUserReady = (user: any) => {
    setSelectedUser(user);
    setTaskData((prev) => ({ ...prev, userId: user.id }));
  };

  const handleAssign = async () => {
    if ((!taskData.userId && !selectedUser) || !taskData.title) {
      setError('Please fill in required fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await onAssign({
        ...taskData,
        dueDate: taskData.dueDate || null,
      });
      onClose();
      setTaskData({
        userId: '',
        projectId: entityType === 'project' ? entityId : '',
        activityId: entityType === 'activity' ? entityId : '',
        resourceId: entityType === 'resource' ? entityId : '',
        title: '',
        description: '',
        dueDate: null,
        priority: 'medium',
        role: t('team_role_contributor'),
      });
      setSelectedUser(null);
    } catch (err: any) {
      setError(err.message || 'Failed to assign task');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle>{t('assignTask.title', 'Assign Task')}</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}

            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                {t('assignTask.assignTo', 'Assign To')}
              </Typography>
              <EntityAutocomplete
                entityType="user"
                onSelect={(user) => {
                  setSelectedUser(user);
                  setTaskData((prev) => ({ ...prev, userId: user?.id || '' }));
                }}
                onValueChange={(val) => setTaskData({ ...taskData, userId: val })}
                inputName="no-autofill-assign-task"
                placeholder={t('searchUserPlaceholder') || 'ManageSearchRounded user by name or email'}
                showAllOnFocus={true}
                allowCreate={true}
                roleLabel={t('assignTask.assignTo', 'Assignee')}
                allUsers={allUsers}
                createEndpoint="/users/create-placeholder"
                createPayload={{ role: 'user' }}
              />
            </Box>

            <TextField
              fullWidth
              label={t('assignTask.title', 'Task Title')}
              value={taskData.title}
              onChange={(e) => setTaskData({ ...taskData, title: e.target.value })}
              sx={{ mb: 2 }}
              required
            />

            <TextField
              fullWidth
              label={t('assignTask.description', 'DescriptionRounded')}
              value={taskData.description}
              onChange={(e) => setTaskData({ ...taskData, description: e.target.value })}
              multiline
              rows={4}
              sx={{ mb: 2 }}
            />

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel shrink>{t('assignTask.priority', 'Priority')}</InputLabel>
              <Select
                value={taskData.priority}
                onChange={(e) => setTaskData({ ...taskData, priority: e.target.value })}
                label={t('assignTask.priority', 'Priority')}
              >
                <MenuItem value="low">{t('priorities.low', 'Low')}</MenuItem>
                <MenuItem value="medium">{t('priorities.medium', 'Medium')}</MenuItem>
                <MenuItem value="high">{t('priorities.high', 'High')}</MenuItem>
                <MenuItem value="urgent">{t('priorities.urgent', 'Urgent')}</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel shrink>{t('assignTask.role', 'Role')}</InputLabel>
              <Select
                value={taskData.role}
                onChange={(e) => setTaskData({ ...taskData, role: e.target.value })}
                label={t('assignTask.role', 'Role')}
              >
                <MenuItem value="owner">{t("team_role_owner")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="provider">{t("resource_provider")}</MenuItem>
                <MenuItem value="owner">{t("team_role_owner")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="coordinator">{t("activity_coordinator")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="manager">{t("team_role_manager")}</MenuItem>
                <MenuItem value="contributor">{t("team_role_contributor")}</MenuItem>
                <MenuItem value="viewer">{t("team_role_viewer")}</MenuItem>
                <MenuItem value="member">{t("member")}</MenuItem>
              </Select>
            </FormControl>

            <DateInputL10n
              label={t('assignTask.dueDate', 'Due Date')}
              value={taskData.dueDate || ''}
              onChange={(val) => setTaskData({ ...taskData, dueDate: val || null })}
              sx={{ mb: 2 }}
              showTopLabel={false}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={loading}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button onClick={handleAssign} variant="contained" disabled={loading}>
            {loading ? <CircularProgress size={24} /> : t('assignTask.assign', 'Assign')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default AssignTaskDialog;

