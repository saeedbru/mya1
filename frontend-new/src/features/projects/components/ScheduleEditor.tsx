import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Card,
  CardContent,
  Grid,
  IconButton, Alert, alpha, useTheme, } from '@mui/material';
import {
  AddRounded as AddRoundedIcon,
  DeleteRounded as DeleteRoundedIcon,
  Save as SaveIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import DateInputL10n from './DateInputL10n';
import { toYmd } from '../../../utils/date';
import { DetailFieldLabel } from '../../../components/common/detailEditForm';
import { detailEditFieldSx, detailEditHeadingSx, detailEditSaveButtonSx, detailEditCancelButtonSx, detailEditTriggerButtonSx } from '../../../components/common/detailEditStyles';

interface Milestone {
  id?: string;
  name?: string;
  title?: string;
  plannedDate?: string;
  endDate?: string;
  date?: string;
}

interface ScheduleData {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  actualStartDate?: string | null;
  actualFinishDate?: string | null;
  milestones?: Milestone[];
  baseline?: any;
}

interface ScheduleEditorProps {
  project: {
    schedule?: ScheduleData;
  };
  activities?: any[];
  onSave: (data: { schedule: ScheduleData }) => Promise<void>;
  onCancel: () => void;
}

const ScheduleEditor: React.FC<ScheduleEditorProps> = ({
  project,
  activities,
  onSave,
  onCancel,
}) => {
  const [draftSchedule, setDraftSchedule] = useState<ScheduleData>({
    plannedStartDate: toYmd(project.schedule?.plannedStartDate ?? ''),
    plannedFinishDate: toYmd(project.schedule?.plannedFinishDate ?? ''),
    actualStartDate: toYmd(project.schedule?.actualStartDate ?? ''),
    actualFinishDate: toYmd(project.schedule?.actualFinishDate ?? ''),
    milestones: Array.isArray(project.schedule?.milestones) ? project.schedule.milestones.map((m) => ({ ...m })) : [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const theme = useTheme();
  const { t } = useTranslation();

  const getDateValue = (v: string | null | undefined): Date | null => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };

  const validateDates = useCallback(() => {
    const msgs: string[] = [];
    const projectStart = getDateValue(draftSchedule.plannedStartDate || undefined);
    const projectEnd = getDateValue(draftSchedule.plannedFinishDate || undefined);

    if (projectStart && projectEnd && projectStart.getTime() > projectEnd.getTime()) {
      msgs.push(t('schedule_warning_project_start_after_end'));
    }

    const milestones = draftSchedule.milestones || [];
    for (const m of milestones) {
      const mDate = getDateValue(m.plannedDate || m.endDate || m.date || undefined);
      if (!mDate) continue;
      if (projectStart && mDate.getTime() < projectStart.getTime()) {
        msgs.push(t('schedule_warning_milestone_before_project_start', { name: m.name || m.title || t('milestone') }));
      }
      if (projectEnd && mDate.getTime() > projectEnd.getTime()) {
        msgs.push(t('schedule_warning_milestone_after_project_end', { name: m.name || m.title || t('milestone') }));
      }
    }

    const activityList = Array.isArray(activities) ? activities : [];
    for (const a of activityList) {
      const aStart = getDateValue(a.schedule?.plannedStartDate || a.start_date || a.planned_start_date || undefined);
      const aEnd = getDateValue(a.schedule?.plannedFinishDate || a.finish_date || a.planned_finish_date || a.end_date || undefined);
      const aName = a.title || a.name || 'Activity';
      if (aStart && projectEnd && aStart.getTime() > projectEnd.getTime()) {
        msgs.push(t('schedule_warning_activity_after_project_end', { name: aName }) || `Activity "${aName}" starts after project finish.`);
      }
      if (aEnd && projectStart && aEnd.getTime() < projectStart.getTime()) {
        msgs.push(t('schedule_warning_activity_before_project_start', { name: aName }) || `Activity "${aName}" finishes before project start.`);
      }
    }

    setWarnings(msgs);
  }, [draftSchedule, activities, t]);

  useEffect(() => {
    validateDates();
  }, [validateDates]);

  const handleAddMilestone = () => {
    setDraftSchedule((prev) => ({
      ...prev,
      milestones: [
        ...(prev.milestones || []),
        {
          id: `new-${Date.now()}`,
          name: t('schedule_editor_name_label'),
          plannedDate: '',
        },
      ],
    }));
  };

  const handleMilestoneChange = (index: number, field: keyof Milestone, value: string) => {
    setDraftSchedule((prev) => {
      const updatedMilestones = [...(prev.milestones || [])];
      updatedMilestones[index] = { ...updatedMilestones[index], [field]: value };
      return { ...prev, milestones: updatedMilestones };
    });
  };

  const handleDeleteMilestone = (index: number) => {
    setDraftSchedule((prev) => {
      const updatedMilestones = [...(prev.milestones || [])];
      updatedMilestones.splice(index, 1);
      return { ...prev, milestones: updatedMilestones };
    });
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const scheduleToSave: ScheduleData = {
        ...draftSchedule,
      };

      await onSave({ schedule: scheduleToSave });
      setSuccess(t('schedule_editor_schedule_saved'));
    } catch (err: any) {
      setError(err.message || t('schedule_editor_failed_save_schedule'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="outlined" sx={{ mb: 1.5, borderColor: 'divider' }}>
      <CardContent sx={{ '&:last-child': { pb: 2 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', gap: 1.5, mb: 1.5 }}>
          <Typography variant="h6" sx={detailEditHeadingSx}>{t('schedule_editor_title')}</Typography>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1, width: { xs: '100%', sm: 'auto' } }}>
            <Button
              variant="contained"
              size="small"
              startIcon={<SaveIcon />}
              onClick={handleSave}
              disabled={saving}
              sx={detailEditSaveButtonSx}
            >
              {saving ? t('schedule_editor_saving') : t('schedule_editor_save')}
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<CancelIcon />}
              onClick={onCancel}
              disabled={saving}
              sx={detailEditCancelButtonSx}
            >
              {t('schedule_editor_cancel')}
            </Button>
          </Box>
        </Box>

        {error && (
          <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setSuccess('')}>
            {success}
          </Alert>
        )}

        {warnings.length > 0 && (
          <Alert severity="warning" sx={{ mb: 1.5 }}>
            <Box component="ul" sx={{ ps: 2, my: 0 }}>
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </Box>
          </Alert>
        )}

        {/* Project Dates */}
        <DetailFieldLabel sx={{ mt: 1.5, mb: 1, fontSize: { xs: '0.9375rem', sm: '1rem' } }}>
          {t('schedule_editor_project_timeline')}
        </DetailFieldLabel>
        <Box
          sx={{
            border: '1px solid',
            borderColor: alpha(theme.palette.primary.main, 0.35),
            borderRadius: 2,
            bgcolor: alpha(theme.palette.primary.main, 0.05),
            p: { xs: 1.5, sm: 2 },
            mb: 2,
          }}
        >
          <Typography variant="subtitle2" fontWeight={700} color="primary.main" sx={{ mb: 1.25 }}>
            {t('pmp_planned_dates')}
          </Typography>
          <Grid container spacing={1.5}>
          <Grid item xs={12} sm={6}>
            <DateInputL10n
              label={t('schedule_editor_planned_start_date')}
              value={draftSchedule.plannedStartDate}
              onChange={(val) =>
                setDraftSchedule((prev) => ({
                  ...prev,
                  plannedStartDate: val || null,
                }))
              }
              sx={{ width: '100%' }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <DateInputL10n
              label={t('schedule_editor_planned_finish_date')}
              value={draftSchedule.plannedFinishDate}
              onChange={(val) =>
                setDraftSchedule((prev) => ({
                  ...prev,
                  plannedFinishDate: val || null,
                }))
              }
              sx={{ width: '100%' }}
            />
          </Grid>
          </Grid>
          </Box>
          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              p: { xs: 1.5, sm: 2 },
              mb: 2,
            }}
          >
            <Typography variant="subtitle2" fontWeight={700} color="success.main" sx={{ mb: 1.25 }}>
              {t('pmp_actual_dates')}
            </Typography>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
            <DateInputL10n
              label={t('actual_start_date')}
              value={draftSchedule.actualStartDate}
              onChange={(val) =>
                setDraftSchedule((prev) => ({
                  ...prev,
                  actualStartDate: val || null,
                }))
              }
              sx={{ width: '100%' }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <DateInputL10n
              label={t('actual_finish_date')}
              value={draftSchedule.actualFinishDate}
              onChange={(val) =>
                setDraftSchedule((prev) => ({
                  ...prev,
                  actualFinishDate: val || null,
                }))
              }
              sx={{ width: '100%' }}
            />
          </Grid>
            </Grid>
          </Box>

         {/* Milestones */}
        <DetailFieldLabel sx={{ mb: 1, fontSize: { xs: '0.9375rem', sm: '1rem' } }}>
          {t('schedule_editor_milestones', { count: draftSchedule.milestones?.length || 0 })}
        </DetailFieldLabel>
        <Box sx={{ mb: 2 }}>
          {draftSchedule.milestones?.map((milestone, index) => (
            <Box key={milestone.id || index} sx={{ mb: 1.5, p: { xs: 1.25, sm: 1.5 }, border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} sm={5} sx={{ minWidth: 0 }}>
                  <TextField
                    fullWidth
                    label={t('schedule_editor_name_label')}
                    size="small"
                    value={milestone.name || ''}
                    onChange={(e) => handleMilestoneChange(index, 'name', e.target.value)}
                    sx={detailEditFieldSx}
                  />
                </Grid>
                <Grid item xs={10} sm={5} sx={{ minWidth: 0 }}>
                  <DateInputL10n
                    label={t('schedule_editor_date_label')}
                    value={toYmd(milestone.plannedDate || milestone.endDate || milestone.date || '')}
                    onChange={(val) => handleMilestoneChange(index, 'plannedDate', val || '')}
                    sx={{ width: '100%' }}
                  />
                 </Grid>
                 <Grid item xs={2} sm={2} sx={{ display: 'flex', justifyContent: { xs: 'flex-end', sm: 'center' } }}>
                  <IconButton
                    color="error"
                    onClick={() => handleDeleteMilestone(index)}
                    disabled={saving}
                    aria-label={t('delete')}
                    sx={{ minWidth: 40, minHeight: 40 }}
                  >
                    <DeleteRoundedIcon />
                  </IconButton>
                </Grid>
              </Grid>
            </Box>
          ))}
          <Button
            variant="outlined"
            startIcon={<AddRoundedIcon />}
            onClick={handleAddMilestone}
            disabled={saving}
            fullWidth
            size="small"
            sx={[detailEditTriggerButtonSx, { minHeight: 44 }]}
          >
            {t('schedule_editor_add_milestone')}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default ScheduleEditor;

