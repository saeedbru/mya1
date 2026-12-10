import React from 'react';
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Collapse,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  WorkspacesRounded as WorkspacesRoundedIcon,
  Flag as FlagIcon,
  TaskAltRounded as ActivityIcon,
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { toDisplayDate } from '../../../utils/date';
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
  schedule?: {
    plannedStartDate?: string | null;
    plannedFinishDate?: string | null;
    actualStartDate?: string | null;
    actualFinishDate?: string | null;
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
}

const ProjectWBS: React.FC<ProjectWBSProps> = ({
  project,
  activities,
  expanded: controlledExpanded,
}) => {
  const [internalExpanded, setInternalExpanded] = React.useState(true);
  const { t } = useTranslation();
  const dateFormat = useUserStore.getState().settings?.dateFormat;

  const isControlled = controlledExpanded !== undefined;
  const expanded = isControlled ? controlledExpanded : internalExpanded;

  const milestones = Array.isArray(project?.schedule?.milestones)
    ? project.schedule.milestones
    : [];

  const activityMilestoneMap = project?.schedule?.activityMilestoneMap || {};

  React.useEffect(() => {
    console.log('[ProjectWBS] activityMilestoneMap', JSON.stringify(activityMilestoneMap));
    console.log('[ProjectWBS] activities', JSON.stringify(activities.map(a => ({ id: a.id, activity_id: a.activity_id, activityId: a.activityId, title: a.title }))));
  }, [activityMilestoneMap, activities]);

  if (!project) return null;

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

  const _isAssignedToAnyMilestone = (a: any): boolean => {
    const key = String(a.id || a.activity_id || a.activityId || `idx:${activities.indexOf(a)}`);
    const mapped = activityMilestoneMap?.[key];
    console.log('[WBS] isAssigned check', { activityKey: key, mapped, milestoneIds: milestoneEntries.map(({ m, originalIndex }) => m.id || `idx:${originalIndex}`) });
    if (mapped === undefined || mapped === null || (typeof mapped === 'string' && mapped === '') || mapped === '') return false;
    for (const { m, originalIndex } of milestoneEntries) {
      const milestoneId = m.id || `idx:${originalIndex}`;
      if (typeof mapped === 'string' && mapped === milestoneId) return true;
      if (typeof mapped === 'number' && mapped === originalIndex) return true;
      if (String(mapped) === String(milestoneId)) return true;
    }
    return false;
  };

  const getEffectiveMilestoneId = (a: any): string | number | null | undefined => {
    const key = String(a.id || a.activity_id || a.activityId || `idx:${activities.indexOf(a)}`);
    const mapped = activityMilestoneMap?.[key];
    if (mapped !== undefined && mapped !== null && mapped !== '') {
      return mapped;
    }
    const activityMilestones = (a as any)?.schedule?.milestones || [];
    const currentMilestone = activityMilestones.find((m: any) => m.current) || activityMilestones[0];
    return currentMilestone?.id || null;
  };

  console.log('[ProjectWBS] render', {
    milestonesCount: milestones.length,
    milestoneEntries: milestoneEntries.map(({ m, originalIndex }) => ({ id: m.id, name: m.name, originalIndex })),
    activityMilestoneMap,
    activities: activities.map((a) => ({ id: a.id, activity_id: a.activity_id, activityId: a.activityId, title: a.title })),
  });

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
    return sStr + (fStr ? ` - ${fStr}` : '');
  };

  const getMilestoneStatusColor = (m: Milestone): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' => {
    const dateStr = m.plannedDate || m.endDate || m.date;
    if (!dateStr) return 'default';
    const milestoneDate = new Date(dateStr);
    const now = new Date();
    if (milestoneDate < now) return 'success';
    if (milestoneDate.toDateString() === now.toDateString()) return 'warning';
    return 'primary';
  };

  const getActivityStatusColor = (a: Activity): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' => {
    const endDate =
      a.schedule?.plannedFinishDate ||
      a.schedule?.actualFinishDate ||
      a.finishDate ||
      a.endDate;
    if (!endDate) return 'default';
    const activityEnd = new Date(endDate);
    const now = new Date();
    if (activityEnd < now) return 'success';
    if (activityEnd.toDateString() === now.toDateString()) return 'warning';
    return 'primary';
  };

  return (
    <Box sx={{ 
      border: '1px solid',
      borderColor: 'divider',
      borderRadius: 2,
      overflow: 'hidden',
      bgcolor: 'background.paper'
    }}>
      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          p: 2,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          cursor: 'pointer',
        }}
        onClick={() => {
          if (isControlled) {
            // controlled mode: parent manages state
          } else {
            setInternalExpanded(!expanded);
          }
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WorkspacesRoundedIcon />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            {t('project')}: {project.projectname || project.id}
          </Typography>
        </Box>
        <IconButton
          size="small"
          sx={{ color: 'inherit' }}
          onClick={(e) => {
            e.stopPropagation();
            if (isControlled) {
              // controlled mode
            } else {
              setInternalExpanded(!expanded);
            }
          }}
        >
          {expanded ? <ExpandMoreIcon /> : <ChevronRightIcon />}
        </IconButton>
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ p: 2 }}>
          {/* Project Timeline Summary */}
          <Box sx={{ 
            display: 'flex', 
            gap: 2, 
            mb: 3,
            flexWrap: 'wrap'
          }}>
            <Chip
              icon={<WorkspacesRoundedIcon />}
              label={`Start: ${formatDate(project.schedule?.plannedStartDate)}`}
              size="small"
              variant="outlined"
              color="primary"
            />
            <Chip
              icon={<WorkspacesRoundedIcon />}
              label={`Finish: ${formatDate(project.schedule?.plannedFinishDate)}`}
              size="small"
              variant="outlined"
              color="primary"
            />
            <Chip
              label={`${milestones.length} Milestones`}
              size="small"
              variant="filled"
              color="secondary"
            />
            <Chip
              label={`${activities.length} Activities`}
              size="small"
              variant="filled"
              color="info"
            />
          </Box>

          {/* WBS Tree */}
          <List sx={{ 
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            '& .MuiListItem-root': {
              borderRadius: 1,
              '&:hover': {
                bgcolor: 'action.hover',
              }
            }
          }}>
            {milestoneEntries.map(({ m, originalIndex }) => {
              const currentMilestoneId = m.id || `idx:${originalIndex}`;
              const grouped = activities.filter((a) => {
                const effectiveMilestoneId = getEffectiveMilestoneId(a);
                return effectiveMilestoneId !== null && effectiveMilestoneId !== undefined && String(effectiveMilestoneId) === String(currentMilestoneId);
              });

              const milestoneDate = m.plannedDate || m.endDate || m.date;
              const statusColor = getMilestoneStatusColor(m);

              return (
                <Box key={m.id || `m-${originalIndex}`}>
                  {/* Milestone Node */}
                  <ListItem
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'action.hover',
                      '&:hover': {
                        bgcolor: 'action.selected',
                      }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <FlagIcon sx={{ color: 'secondary.main' }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                            {m.name || m.title || '(untitled milestone)'}
                          </Typography>
                          {milestoneDate && (
                            <Chip
                              label={formatDate(milestoneDate)}
                              size="small"
                              color={statusColor}
                              variant="outlined"
                            />
                          )}
                        </Box>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {grouped.length} {grouped.length === 1 ? 'activity' : 'activities'}
                        </Typography>
                      }
                    />
                  </ListItem>

                  {/* Activities under Milestone */}
                  <Box sx={{ 
                    ml: 4, 
                    mt: 1,
                    position: 'relative',
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      left: 20,
                      top: 0,
                      bottom: 0,
                      width: '2px',
                      bgcolor: 'divider',
                    }
                  }}>
                    {grouped.length === 0 ? (
                      <ListItem sx={{ pl: 4, py: 1 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          {t('wbs_no_activities')}
                        </Typography>
                      </ListItem>
                    ) : (
                      grouped.map((a, i) => {
                        const activityColor = getActivityStatusColor(a);
                        return (
                          <ListItem
                            key={a.id || `m-${originalIndex}-a-${i}`}
                            sx={{
                              pl: 4,
                              py: 1,
                              position: 'relative',
                              '&::before': {
                                content: '""',
                                position: 'absolute',
                                left: -16,
                                top: '50%',
                                width: 16,
                                height: '2px',
                                bgcolor: 'divider',
                              }
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 32 }}>
                              <ActivityIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                            </ListItemIcon>
                            <ListItemText
                              primary={
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                    {a.title || t('wbs_activity_label')}
                                  </Typography>
                                  <Chip
                                    label={getActivityDateRange(a)}
                                    size="small"
                                    color={activityColor}
                                    variant="outlined"
                                    sx={{ height: 20, fontSize: '0.7rem' }}
                                  />
                                </Box>
                              }
                            />
                          </ListItem>
                        );
                      })
                    )}
                  </Box>
                </Box>
              );
            })}
            {(() => {
              const unassigned = activities.filter((a) => {
                const effectiveMilestoneId = getEffectiveMilestoneId(a);
                const hasMapping = effectiveMilestoneId !== null && effectiveMilestoneId !== undefined && effectiveMilestoneId !== '';
                return !hasMapping;
              });
              if (unassigned.length === 0) return null;
              return (
                <Box sx={{ mt: 2 }}>
                  <ListItem
                    sx={{
                      border: '1px dashed',
                      borderColor: 'warning.main',
                      bgcolor: 'warning.light',
                      '&:hover': {
                        bgcolor: 'warning.main',
                      }
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <FlagIcon sx={{ color: 'warning.dark' }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Typography variant="subtitle1" sx={{ fontWeight: 600, color: 'warning.dark' }}>
                          Unassigned Activities
                        </Typography>
                      }
                      secondary={
                        <Typography variant="caption" color="text.secondary">
                          {unassigned.length} {unassigned.length === 1 ? 'activity' : 'activities'} not mapped to a milestone
                        </Typography>
                      }
                    />
                  </ListItem>
                  <Box sx={{ ml: 4, mt: 1 }}>
                    {unassigned.map((a, i) => {
                      const activityColor = getActivityStatusColor(a);
                      return (
                        <ListItem
                          key={a.id || `unassigned-a-${i}`}
                          sx={{
                            pl: 4,
                            py: 1,
                            position: 'relative',
                            '&::before': {
                              content: '""',
                              position: 'absolute',
                              left: -16,
                              top: '50%',
                              width: 16,
                              height: '2px',
                              bgcolor: 'divider',
                            }
                          }}
                        >
                          <ListItemIcon sx={{ minWidth: 32 }}>
                            <ActivityIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                          </ListItemIcon>
                          <ListItemText
                            primary={
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                  {a.title || t('wbs_activity_label')}
                                </Typography>
                                <Chip
                                  label={getActivityDateRange(a)}
                                  size="small"
                                  color={activityColor}
                                  variant="outlined"
                                  sx={{ height: 20, fontSize: '0.7rem' }}
                                />
                              </Box>
                            }
                          />
                        </ListItem>
                      );
                    })}
                  </Box>
                </Box>
              );
            })()}
          </List>

          {milestoneEntries.length === 0 && (
            <Box sx={{ 
              textAlign: 'center', 
              py: 4,
              color: 'text.secondary'
            }}>
              <FlagIcon sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} />
              <Typography variant="body2">
                {t('wbs_no_milestones') || 'No milestones defined yet.'}
              </Typography>
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
};

export default ProjectWBS;

