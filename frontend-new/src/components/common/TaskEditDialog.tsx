import React from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import DateInputL10n from '../../features/projects/components/DateInputL10n';
import { getUserDisplayName } from '../../utils/userDisplayName';

export interface TaskEditFormValue {
  title: string;
  status: string;
  startDate: string;
  endDate: string;
  notes: string;
  assignees: any[];
}

interface TaskEditDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: () => void;
  title?: string;
  value: TaskEditFormValue;
  onChange: (patch: Partial<TaskEditFormValue>) => void;
  saving?: boolean;
  assigneeOptions?: any[];
  showAssignees?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  disableSave?: boolean;
}

const TASK_STATUS_OPTIONS = ['pending', 'in_progress', 'completed', 'blocked'] as const;

const TaskEditDialog: React.FC<TaskEditDialogProps> = ({
  open,
  onClose,
  onSave,
  title,
  value,
  onChange,
  saving = false,
  assigneeOptions = [],
  showAssignees = false,
  submitLabel,
  cancelLabel,
  disableSave = false,
}) => {
  const { t } = useTranslation();
  const statusValue = String(value.status || '');

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title || t('task_dialog_title')}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label={t('task_title') || 'Title'}
            size="small"
            value={value.title}
            onChange={(e) => onChange({ title: e.target.value })}
            fullWidth
            InputLabelProps={{ shrink: true }}
            id="task-edit-title"
            name="task-edit-title"
          />
          <FormControl size="small" fullWidth>
            <InputLabel id="task-edit-status-label" shrink>{t('status') || 'Status'}</InputLabel>
            <Select
              labelId="task-edit-status-label"
              label={t('status') || 'Status'}
              value={statusValue}
              onChange={(e) => onChange({ status: String(e.target.value) })}
              displayEmpty
              notched
              id="task-edit-status"
              name="task-edit-status"
            >
              {!TASK_STATUS_OPTIONS.includes(statusValue as any) && statusValue && (
                <MenuItem value={statusValue}>{t('status_' + statusValue) || statusValue}</MenuItem>
              )}
              <MenuItem value="pending">{t('status_pending') || 'Pending'}</MenuItem>
              <MenuItem value="in_progress">{t('status_in_progress') || 'In progress'}</MenuItem>
              <MenuItem value="completed">{t('status_done') || 'Done'}</MenuItem>
              <MenuItem value="blocked">{t('status_blocked') || 'Blocked'}</MenuItem>
            </Select>
          </FormControl>
          {showAssignees && (
            <Autocomplete
              multiple
              options={assigneeOptions}
              getOptionLabel={(user: any) => getUserDisplayName(user, String(user?.id || ''))}
              value={Array.isArray(value.assignees) ? value.assignees : []}
              onChange={(_, newValue) => onChange({ assignees: Array.isArray(newValue) ? newValue : [] })}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={t('assignees')}
                  placeholder={t('select_assignees')}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ ...params.inputProps, autoComplete: 'off' }}
                />
              )}
              renderTags={(selected, getTagProps) =>
                selected.map((user: any, index: number) => {
                  const tagProps = getTagProps({ index });
                  const { key: tagKey, ...rest } = tagProps;
                  return (
                    <Chip
                      key={tagKey || user?.id || index}
                      label={getUserDisplayName(user, String(user?.id || ''))}
                      {...rest}
                      size="small"
                    />
                  );
                })
              }
            />
          )}
          <DateInputL10n
            label={t('start_date') || 'Start date'}
            value={value.startDate}
            onChange={(val) => onChange({ startDate: val || '' })}
            size="small"
            showTopLabel={false}
          />
          <DateInputL10n
            label={t('end_date') || 'End date'}
            value={value.endDate}
            onChange={(val) => onChange({ endDate: val || '' })}
            size="small"
            showTopLabel={false}
          />
          <TextField
            label={t('notes') || t('task_notes') || 'Notes'}
            size="small"
            value={value.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
            fullWidth
            InputLabelProps={{ shrink: true }}
            multiline
            minRows={3}
            id="task-edit-notes"
            name="task-edit-notes"
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1.5 }}>
        <Button onClick={onClose} disabled={saving}>{cancelLabel || t('cancel') || 'Cancel'}</Button>
        <Button onClick={onSave} variant="contained" disabled={saving || disableSave || !String(value.title || '').trim()}>
          {saving ? (t('savingEllipsis') || t('saving') || 'Saving...') : (submitLabel || t('save') || 'Save')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default TaskEditDialog;
