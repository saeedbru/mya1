import React from 'react';
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Collapse,
  Stack,
  LinearProgress,
  alpha,
  useTheme,
} from '@mui/material';
import {
  WorkspacesRounded as WorkspacesRoundedIcon,
  Flag as FlagIcon,
  TaskAltRounded as ActivityIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toDisplayDate } from '../../../utils/date';
import { formatNumber } from '../../../utils/number';
import { useUserStore } from '../../../features/users/store/user.store';

interface Milestone {
  id?: string;
  name?: string;
  title?: string;
  plannedDate?: string;
  endDate?: string;
  date?: string;
}

interface Activity {
  id?: string;
  activity_id?: string;
  activityId?: string;
  title?: string;
  status?: string;
  progress?: number;
  schedule?: {
    plannedStartDate?: string | null;
    plannedFinishDate?: string | null;
    actualStartDate?: string | null;
    actualFinishDate?: string | null;
    percentComplete?: number;
  };
  startDate?: string;
  finishDate?: string;
  endDate?: string;
  date?: string;
  createdAt?: string;
}

interface ProjectWBSProps {
  project: {
    projectname?: string;
    id?: string;
    schedule?: {
      plannedStartDate?: string | null;
      plannedFinishDate?: string | null;
      milestones?: Milestone[];
      activityMilestoneMap?: Record<string, string | number>;
    };
  };
  activities: Activity[];
  expanded?: boolean;
  highlightedId?: string | null;
  onActivityHover?: (id: string | null) => void;
}

const DAY_MS = 1000 * 60 * 60 * 24;

type ActivityPhase = 'completed' | 'overdue' | 'in-progress' | 'upcoming' | 'no-finish';

const ProjectWBS: React.FC<ProjectWBSProps> = ({
  project,
  activities,
  expanded: controlledExpanded,
  highlightedId,
  onActivityHover,
}) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [internalExpanded, setInternalExpanded] = React.useState(true);
  const [collapsedByMilestone, setCollapsedByMilestone] = React.useState<Record<string, boolean>>({});
  const { t } = useTranslation();
  const dateFormat = useUserStore.getState().settings?.dateFormat;

  const isControlled = controlledExpanded !== undefined;
  const expanded = isControlled ? controlledExpanded : internalExpanded;

  const fmtNum = (n: number) => formatNumber(n);

  if (!project) return null;

  const milestones = Array.isArray(project?.schedule?.milestones)
    ? project.schedule.milestones
    : [];
  const activityMilestoneMap = project?.schedule?.activityMilestoneMap || {};

  const milestoneEntries = milestones
    .map((m, originalIndex) => ({ m: m || {}, originalIndex }))
    .sort((a, b) => {
      const aRaw = a.m.plannedDate || a.m.endDate || a.m.date;
      const bRaw = b.m.plannedDate || b.m.endDate || b.m.date;
      const aT = aRaw ? new Date(aRaw).getTime() : Number.POSITIVE_INFINITY;
      const bT = bRaw ? new Date(bRaw).getTime() : Number.POSITIVE_INFINITY;
      if (aT !== bT) return aT - bT;
      return a.originalIndex - b.originalIndex;
    });

  const getEffectiveMilestoneId = (a: Activity): string | number | null | undefined => {
    const key = String(a.id || a.activity_id || a.activityId || `idx:${activities.indexOf(a)}`);
    const mapped = activityMilestoneMap?.[key];
    if (mapped !== undefined && mapped !== null && mapped !== '') {
      return mapped;
    }
    const activityMilestones = (a as { schedule?: { milestones?: Array<{ id?: string; current?: boolean }> } })
      ?.schedule?.milestones || [];
    const currentMilestone = activityMilestones.find((m) => m.current) || activityMilestones[0];
    return currentMilestone?.id || null;
  };

  const parseDate = (v?: string | null): Date | null => {
    if (!v) return null;
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };

  const formatDate = (v: string | null | undefined): string => {
    if (!v) return '-';
    return toDisplayDate(v, dateFormat) || '-';
  };

  const getActivityDateRange = (a: Activity): string => {
    const s =
      a.schedule?.plannedStartDate ||
      a.schedule?.actualStartDate ||
      a.startDate ||
      a.date ||
      a.createdAt;
    const f =
      a.schedule?.plannedFinishDate ||
      a.schedule?.actualFinishDate ||
      a.finishDate ||
      a.endDate;
    const sStr = s ? formatDate(s) : '';
    const fStr = f ? formatDate(f) : '';
    return sStr + (fStr ? ` — ${fStr}` : '');
  };

  const getActivityId = (a: Activity): string =>
    String(a.id || a.activity_id || a.activityId || '');

  const getActivityProgress = (a: Activity): number | undefined => {
    if (typeof a.progress === 'number') return Math.min(100, Math.max(0, a.progress));
    if (typeof a.schedule?.percentComplete === 'number') {
      return Math.min(100, Math.max(0, a.schedule.percentComplete));
    }
    return undefined;
  };

  const getActivityPhase = (a: Activity): ActivityPhase => {
    const progress = getActivityProgress(a);
    const completed =
      a.status === 'completed' || progress !== undefined && progress >= 100 || !!a.schedule?.actualFinishDate;
    if (completed) return 'completed';
    const finish = parseDate(
      a.schedule?.plannedFinishDate || a.finishDate || a.endDate || null
    );
    if (!finish) return 'no-finish';
    const start = parseDate(
      a.schedule?.plannedStartDate || a.schedule?.actualStartDate || a.startDate || a.date || null
    );
    const now = new Date();
    if (finish.getTime() < now.getTime()) return 'overdue';
    if (start && start.getTime() <= now.getTime()) return 'in-progress';
    return 'upcoming';
  };

  const phaseChipProps: Record<
    ActivityPhase,
    { color: 'success' | 'error' | 'info' | 'default' | 'warning'; labelKey: string }
  > = {
    completed: { color: 'success', labelKey: 'schedule_editor_completed' },
    overdue: { color: 'error', labelKey: 'schedule_editor_delayed' },
    'in-progress': { color: 'info', labelKey: 'schedule_editor_in_progress' },
    upcoming: { color: 'default', labelKey: 'schedule_editor_pending' },
    'no-finish': { color: 'warning', labelKey: 'pmp_no_end_date' },
  };

  const relativeDaysChip = (m: Milestone): React.ReactNode => {
    const d = parseDate(m.plannedDate || m.endDate || m.date || null);
    if (!d) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(d);
    target.setHours(0, 0, 0, 0);
    const diff = Math.round((target.getTime() - today.getTime()) / DAY_MS);
    if (diff > 0) {
      return (
        <Chip
          size="small"
          variant="outlined"
          color="info"
          label={t('pmp_days_remaining', { count: diff })}
          sx={{ height: 20, fontSize: '0.68rem' }}
        />
      );
    }
    if (diff === 0) {
      return (
        <Chip
          size="small"
          color="warning"
          label={t('date_today') || t('now')}
          sx={{ height: 20, fontSize: '0.68rem' }}
        />
      );
    }
    return (
      <Chip
        size="small"
        variant="outlined"
        label={t('pmp_days_ago', { count: -diff })}
        sx={{ height: 20, fontSize: '0.68rem' }}
      />
    );
  };

  const renderActivityRow = (a: Activity, rowKey: string) => {
    const phase = getActivityPhase(a);
    const chip = phaseChipProps[phase];
    const activityId = getActivityId(a);
    const progress = getActivityProgress(a);
    return (
      <Box
        key={rowKey}
        onClick={activityId ? () => navigate(`/activities/${activityId}`) : undefined}
        onMouseEnter={activityId ? () => onActivityHover?.(activityId) : undefined}
        onMouseLeave={() => onActivityHover?.(null)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: { xs: 0.75, sm: 1.25 },
          px: { xs: 1, sm: 1.5 },
          py: 1,
          borderRadius: 1.5,
          minWidth: 0,
          bgcolor:
            highlightedId && activityId === highlightedId
              ? alpha(theme.palette.primary.main, 0.08)
              : 'transparent',
          cursor: activityId ? 'pointer' : 'default',
          transition: 'background-color 150ms ease',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <ActivityIcon sx={{ fontSize: 18, color: 'text.secondary', flexShrink: 0 }} />
        <Typography
          variant="body2"
          fontWeight={500}
          noWrap
          title={a.title || undefined}
          sx={{ flex: 1, minWidth: 0 }}
        >
          {a.title || t('wbs_activity_label')}
        </Typography>
        {progress !== undefined && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ flexShrink: 0, display: { xs: 'none', sm: 'block' } }}
          >
            {fmtNum(Math.round(progress))}%
          </Typography>
        )}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ flexShrink: 0, display: { xs: 'none', md: 'block' }, whiteSpace: 'nowrap' }}
        >
          {getActivityDateRange(a) || '-'}
        </Typography>
        <Chip
          size="small"
          color={chip.color}
          variant={phase === 'upcoming' ? 'outlined' : 'filled'}
          label={t(chip.labelKey)}
          sx={{ height: 20, fontSize: '0.68rem', flexShrink: 0, '& .MuiChip-label': { px: 0.75 } }}
        />
      </Box>
    );
  };

  const unassigned = activities.filter((a) => {
    const effectiveMilestoneId = getEffectiveMilestoneId(a);
    return effectiveMilestoneId === null || effectiveMilestoneId === undefined || effectiveMilestoneId === '';
  });

  return (
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'background.paper',
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2,
          py: 1.5,
          borderBottom: expanded ? `1px solid ${theme.palette.divider}` : 'none',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0, flex: 1 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 1.5,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              flexShrink: 0,
            }}
          >
            <WorkspacesRoundedIcon color="primary" sx={{ fontSize: 19 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              {project.projectname || project.id}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {formatDate(project.schedule?.plannedStartDate)} — {formatDate(project.schedule?.plannedFinishDate)}
              {' · '}
              {t('pmp_milestones_count', { count: milestones.length })}
              {' · '}
              {t('pmp_activities_count', { count: activities.length })}
            </Typography>
          </Box>
        </Stack>
        {!isControlled && (
          <IconButton
            size="small"
            aria-expanded={expanded}
            onClick={() => setInternalExpanded((v) => !v)}
            sx={{
              transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
              transition: 'transform 150ms ease',
              flexShrink: 0,
            }}
          >
            <ExpandMoreIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      <Collapse in={expanded}>
        <Box>
          {milestoneEntries.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 5, px: 2, color: 'text.secondary' }}>
              <FlagIcon sx={{ fontSize: 44, mb: 1, opacity: 0.3 }} />
              <Typography variant="body2">
                {t('wbs_no_milestones') || 'No milestones defined yet.'}
              </Typography>
            </Box>
          ) : (
            milestoneEntries.map(({ m, originalIndex }, groupIdx) => {
              const currentMilestoneId = m.id || `idx:${originalIndex}`;
              const groupKey = String(currentMilestoneId);
              const grouped = activities.filter((a) => {
                const effectiveMilestoneId = getEffectiveMilestoneId(a);
                return (
                  effectiveMilestoneId !== null &&
                  effectiveMilestoneId !== undefined &&
                  String(effectiveMilestoneId) === String(currentMilestoneId)
                );
              });
              const milestoneDateStr = m.plannedDate || m.endDate || m.date;
              const isCollapsed = !!collapsedByMilestone[groupKey];
              const completedCount = grouped.filter((a) => getActivityPhase(a) === 'completed').length;
              const completionPct = grouped.length > 0 ? (completedCount / grouped.length) * 100 : 0;

              return (
                <Box
                  key={groupKey}
                  sx={{ borderTop: groupIdx > 0 ? `1px solid ${theme.palette.divider}` : 'none' }}
                >
                  {/* Milestone header row */}
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: { xs: 1, sm: 1.5 },
                      px: { xs: 1.25, sm: 2 },
                      py: 1.25,
                      bgcolor: alpha(theme.palette.action.hover, 0.55),
                      minWidth: 0,
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: alpha(theme.palette.warning.main, 0.14),
                        flexShrink: 0,
                      }}
                    >
                      <FlagIcon sx={{ fontSize: 16, color: 'warning.main' }} />
                    </Box>
                    <Typography variant="subtitle2" fontWeight={700} noWrap sx={{ flex: 1, minWidth: 0 }}>
                      {m.name || m.title || t('milestone')}
                    </Typography>
                    {milestoneDateStr && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ flexShrink: 0, display: { xs: 'none', sm: 'block' }, whiteSpace: 'nowrap' }}
                      >
                        {formatDate(milestoneDateStr)}
                      </Typography>
                    )}
                    {relativeDaysChip(m)}
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{ flexShrink: 0, display: { xs: 'none', md: 'flex' } }}
                    >
                      <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                        {t('pmp_activities_count', { count: grouped.length })}
                      </Typography>
                      <LinearProgress
                        variant="determinate"
                        value={completionPct}
                        sx={{
                          width: 64,
                          height: 6,
                          borderRadius: 3,
                          bgcolor: alpha(theme.palette.primary.main, 0.12),
                          '& .MuiLinearProgress-bar': { borderRadius: 3 },
                        }}
                      />
                    </Stack>
                    <IconButton
                      size="small"
                      aria-expanded={!isCollapsed}
                      onClick={() =>
                        setCollapsedByMilestone((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }))
                      }
                      sx={{
                        transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
                        transition: 'transform 150ms ease',
                        flexShrink: 0,
                      }}
                    >
                      <ExpandMoreIcon fontSize="small" />
                    </IconButton>
                  </Box>

                  {/* Activities under milestone */}
                  <Collapse in={!isCollapsed}>
                    <Box
                      sx={{
                        marginInlineStart: { xs: 3, sm: 4.5 },
                        paddingInlineStart: 1.5,
                        borderInlineStart: `2px solid ${alpha(theme.palette.divider, 0.8)}`,
                        py: 0.75,
                        pe: 1.5,
                      }}
                    >
                      {grouped.length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic', px: 1.5, py: 0.5 }}>
                          {t('wbs_no_activities')}
                        </Typography>
                      ) : (
                        grouped.map((a, i) =>
                          renderActivityRow(a, `${groupKey}-a-${a.id || i}`)
                        )
                      )}
                    </Box>
                  </Collapse>
                </Box>
              );
            })
          )}

          {/* Unassigned activities */}
          {unassigned.length > 0 && (
            <Box
              sx={{
                borderTop: `1px solid ${theme.palette.divider}`,
                borderInlineStart: `3px solid ${alpha(theme.palette.warning.main, 0.7)}`,
                bgcolor: alpha(theme.palette.warning.main, 0.05),
                px: 2,
                py: 1.25,
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 0.75 }}>
                <FlagIcon sx={{ fontSize: 17, color: 'warning.main' }} />
                <Typography variant="subtitle2" fontWeight={700} color="warning.dark" sx={{ flex: 1 }}>
                  {t('wbs_unassigned_title')}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {t('pmp_activities_count', { count: unassigned.length })}
                </Typography>
              </Stack>
              <Box>{unassigned.map((a, i) => renderActivityRow(a, `unassigned-a-${a.id || i}`))}</Box>
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
};

export default ProjectWBS;
