import React, { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Tooltip,
  Paper, IconButton,
  Collapse,
  Stack,
  Alert,
  useTheme,
} from '@mui/material';
import {
  Save as SaveIcon,
  CloseRounded as CancelIcon,
  CalendarToday as CalendarIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { toDisplayDate } from '../../../utils/date';
import {  } from '../../../constants/projectDomainTranslations';

export interface TimelineItem {
  key: string;
  title: string;
  start: Date;
  finish: Date | null;
  color: string;
  status?: string;
}

export interface TimelineMilestone {
  id?: string;
  name?: string;
  title?: string;
  plannedDate?: string;
  endDate?: string;
  date?: string;
}

export interface TimelineProps {
  items: TimelineItem[];
  milestones: TimelineMilestone[];
  forcedStart?: Date | null;
  forcedEnd?: Date | null;
  title?: string;
  canEdit?: boolean;
  editing?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
  renderBarContent?: (item: TimelineItem) => React.ReactNode;
  trackRefDate?: Date;
  startLabel?: string;
  endLabel?: string;
  expanded?: boolean;
  dateFormat?: string;
  activityMilestoneMap?: Record<string, string | number>;
}

const Timeline: React.FC<TimelineProps> = ({
  items,
  milestones,
  forcedStart: propForcedStart,
  forcedEnd: propForcedEnd,
  title,
  canEdit = false,
  editing = false,
  onSave,
  onCancel,
  renderBarContent,
  trackRefDate,
  startLabel,
  endLabel,
  expanded: controlledExpanded,
  dateFormat,
  activityMilestoneMap,
}) => {
  const theme = useTheme();
  const [internalExpanded, _setInternalExpanded] = useState(false);
  const { t } = useTranslation();

  const isControlled = controlledExpanded !== undefined;
  const expanded = isControlled ? controlledExpanded : internalExpanded;

  const computeBounds = () => {
    const dates: Date[] = [];
    items.forEach((it) => {
      if (it.start) dates.push(it.start);
      if (it.finish) dates.push(it.finish);
    });
    milestones.forEach((m) => {
      const d = m?.plannedDate || m?.endDate || m?.date;
      if (d) dates.push(new Date(d));
    });
    if (propForcedStart) dates.push(propForcedStart);
    if (propForcedEnd) dates.push(propForcedEnd);

    if (dates.length === 0) return { start: null, end: null };
    const start = new Date(Math.min(...dates.map((d) => d.getTime())));
    const end = new Date(Math.max(...dates.map((d) => d.getTime())));
    return { start, end };
  };

  const { start: computedStart, end: computedEnd } = computeBounds();
  const forcedStart = propForcedStart || computedStart;
  const forcedEnd = propForcedEnd || computedEnd;

  const hasData = milestones.length > 0 || items.length > 0 || !!(forcedStart && forcedEnd);
  const showEmpty = !hasData;

  if (showEmpty) {
    return (
      <Paper
        elevation={0}
        sx={{
          mb: 3,
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <ScheduleIcon color="action" />
            <Typography variant="h6" fontWeight={600}>
              {title || t('schedule_editor_project_timeline')}
            </Typography>
          </Stack>
        </Box>
        <Box sx={{ p: 6, textAlign: 'center', color: 'text.secondary' }}>
          <CalendarIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
          <Typography variant="body2">{t('no_timeline_data')}</Typography>
        </Box>
      </Paper>
    );
  }

  if (!forcedStart || !forcedEnd) return null;

  const validationWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (!activityMilestoneMap || milestones.length === 0) return warnings;
    const itemByKey = new Map(items.map((it) => [it.key, it]));
    const milestoneByIndex = new Map(milestones.map((m, i) => [i, m]));
    for (const [activityId, milestoneIndex] of Object.entries(activityMilestoneMap)) {
      const item = itemByKey.get(activityId) || itemByKey.get(String(activityId));
      if (!item || !item.finish) continue;
      let milestone: TimelineMilestone | undefined;
      if (typeof milestoneIndex === 'number') {
        milestone = milestoneByIndex.get(milestoneIndex);
      } else {
        const mappedId = String(milestoneIndex);
        if (/^\d+$/.test(mappedId)) {
          milestone = milestoneByIndex.get(Number(mappedId));
        } else {
          milestone = milestones.find((candidate) => String(candidate.id) === mappedId);
        }
      }
      if (!milestone) {
        warnings.push(`Activity ${activityId} is mapped to milestone ${milestoneIndex}, but no matching milestone exists`);
      }
    }
    return warnings;
  }, [activityMilestoneMap, milestones, items]);

  const startMs = forcedStart.getTime();
  const endMs = forcedEnd.getTime();
  const span = Math.max(1, endMs - startMs);

  const timelineDates = useMemo(() => {
    const dates: { date: Date; label: string }[] = [];
    const spanDays = span / (1000 * 60 * 60 * 24);

    let stepDays: number;
    if (spanDays > 180) stepDays = 30;
    else if (spanDays > 90) stepDays = 14;
    else if (spanDays > 30) stepDays = 7;
    else if (spanDays > 14) stepDays = 3;
    else if (spanDays > 7) stepDays = 2;
    else stepDays = 1;

    const current = new Date(forcedStart);
    current.setHours(0, 0, 0, 0);

    while (current.getTime() <= forcedEnd.getTime()) {
      const _isFirst = dates.length === 0;
      const label = toDisplayDate(current, dateFormat);

      dates.push({ date: new Date(current), label });
      current.setDate(current.getDate() + stepDays);
    }

    if (dates.length > 0) {
      const last = dates[dates.length - 1];
      if (last.date.getTime() < forcedEnd.getTime()) {
        dates.push({
          date: new Date(forcedEnd),
          label: toDisplayDate(forcedEnd, dateFormat),
        });
      }
    }

    return dates;
  }, [forcedStart, forcedEnd, span]);

  if (!forcedStart || !forcedEnd || forcedEnd.getTime() < forcedStart.getTime()) return null;

  const pct = (d: Date | string): string => {
    const dd = d instanceof Date ? d : new Date(d);
    const clamped = new Date(Math.min(Math.max(dd.getTime(), startMs), endMs));
    return `${(((clamped.getTime() - startMs) / span) * 100).toFixed(2)}%`;
  };

  const clampDate = (d: Date): Date => {
    return new Date(Math.min(Math.max(d.getTime(), startMs), endMs));
  };

  const nowClamped = clampDate(trackRefDate || new Date());

  const lanes: TimelineItem[][] = [];

  items
  .filter((x) => x.finish)
  .sort((a, b) => a.start.getTime() - b.start.getTime())
  .forEach((it) => {
    lanes.push([it]);
  });

  const milestoneEntries = milestones
    .map((m, i) => ({ m: m || {}, i }))
    .sort((a, b) => {
      const aRaw = a.m.plannedDate || a.m.endDate || a.m.date;
      const bRaw = b.m.plannedDate || b.m.endDate || b.m.date;
      const aT = aRaw ? new Date(aRaw).getTime() : Number.POSITIVE_INFINITY;
      const bT = bRaw ? new Date(bRaw).getTime() : Number.POSITIVE_INFINITY;
      if (aT !== bT) return aT - bT;
      return a.i - b.i;
    });

  const trackHeight = 8;
  const laneHeight = 40;
  const barsHeight = (lanes.length || 0) * laneHeight;
  const topPad = milestones.length > 0 ? 52 : 0;
  const axisHeight = 80;
  const totalHeight = Math.max(220, topPad + barsHeight + trackHeight + axisHeight + 12);

  return (
    <Paper
      elevation={0}
      sx={{
        mb: 3,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          p: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: expanded ? `1px solid ${theme.palette.divider}` : 'none',
          bgcolor: 'background.default',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ flexWrap: 'wrap', gap: 1 }}>
          {title && (
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <ScheduleIcon color="primary" sx={{ fontSize: 22 }} />
              <Typography variant="h6" fontWeight={700} sx={{ fontSize: '1.1rem' }}>
                {title}
              </Typography>
            </Stack>
          )}
        </Stack>
        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
          {canEdit && editing && (
            <>
              <IconButton onClick={onSave} size="small" color="success" title={t("save")}>
                <SaveIcon fontSize="small" />
              </IconButton>
              <IconButton onClick={onCancel} size="small" color="error" title={t("cancel")}>
                <CancelIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </Box>
      </Box>

      {validationWarnings.length > 0 && (
        <Alert severity="warning" sx={{ m: 2, mb: 0, borderRadius: 1 }}>
          <Box component="ul" sx={{ pl: 2, my: 0 }}>
            {validationWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </Box>
        </Alert>
      )}

      <Collapse in={expanded}>
        <Box sx={{ position: 'relative', px: 2, pb: 2, pt: 1.5, overflowX: 'auto' }}>
          <Box sx={{ position: 'relative', minWidth: 600, height: totalHeight }}>
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 16,
                right: 16,
                height: barsHeight,
              }}
            >
              {items
                .filter((x) => x.finish)
                .map((item) => {
                  const leftPct = ((item.start.getTime() - startMs) / span) * 100;
                  const widthPct = ((item.finish!.getTime() - item.start.getTime()) / span) * 100;
                  const laneIdx = lanes.findIndex((lane) => lane.some((it) => it.key === item.key));
                  const topPx = laneIdx >= 0 ? laneIdx * laneHeight : 0;

                  return (
                    <Tooltip
                      key={item.key}
                      title={
                        <Box>
                          <Typography variant="caption" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>
                            {item.title}
                          </Typography>
                          <Typography variant="caption" sx={{ display: 'block', opacity: 0.9 }}>
                            {toDisplayDate(item.start, dateFormat)} — {toDisplayDate(item.finish!, dateFormat)}
                          </Typography>
                          {item.status && (
                            <Typography variant="caption" sx={{ display: 'block', opacity: 0.8, mt: 0.5 }}>
                              {item.status}
                            </Typography>
                          )}
                        </Box>
                      }
                      arrow
                      placement="top"
                    >
                      <Box
                        sx={{
                          position: 'absolute',
                          left: `${leftPct}%`,
                          width: `${Math.max(0.8, widthPct)}%`,
                          top: `${topPx}px`,
                           height: 22,
                          background: `linear-gradient(135deg, ${item.color}18 0%, ${item.color}28 100%)`,
                          border: `1.5px solid ${item.color}`,
                          borderRadius: 1.5,
                          px: 1.5,
                           display: 'flex',
                           alignItems: 'center',
                           fontSize: '0.75rem',
                           fontWeight: 500,
                          color: item.color,
                          cursor: 'pointer',
                          boxShadow: `0 2px 6px ${item.color}20`,
                          transition: 'all 0.2s ease',
                          '&:hover': {
                            transform: 'translateY(-2px)',
                            boxShadow: `0 6px 14px ${item.color}35`,
                            backgroundColor: `${item.color}25`,
                          },
                        }}
                      >
                        {renderBarContent ? renderBarContent(item) : null}
                      </Box>
                    </Tooltip>
                  );
                })}
                {items
                  .filter((x) => x.finish)
                  .map((item) => {
                    const leftPct = ((item.start.getTime() - startMs) / span) * 100;
                    const laneIdx = lanes.findIndex((lane) => lane.some((it) => it.key === item.key));
                    const topPx = laneIdx >= 0 ? laneIdx * laneHeight + 24 : 24;
                    return (
                      <Box
                        key={`lbl-${item.key}`}
                        sx={{
                          position: 'absolute',
                          left: `${leftPct}%`,
                          right: 'auto',
                          top: `${topPx}px`,
                          height: 16,
                          px: 1.5,
                          display: 'flex',
                          alignItems: 'center',
                          fontSize: '0.7rem',
                          color: 'text.secondary',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          pointerEvents: 'none',
                          maxWidth: `calc(100% - ${leftPct}% - 16px)`,
                        }}
                      >
                        {item.title}
                      </Box>
                    );
                  })}
                {items
                  .filter((x) => !x.finish)
                  .map((item) => {
                    const leftPct = ((item.start.getTime() - startMs) / span) * 100;
                    const laneIdx = lanes.findIndex((lane) => lane.some((it) => it.key === item.key));
                    const topPx = laneIdx >= 0 ? laneIdx * laneHeight + 28 : 28;
                    return (
                      <Box
                        key={`lbl-${item.key}`}
                        sx={{
                          position: 'absolute',
                          left: `${leftPct}%`,
                          right: 'auto',
                          top: `${topPx}px`,
                          height: 12,
                          px: 1.5,
                          display: 'flex',
                          alignItems: 'center',
                          fontSize: '0.7rem',
                          color: 'text.secondary',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          pointerEvents: 'none',
                          maxWidth: `calc(100% - ${leftPct}% - 16px)`,
                        }}
                      >
                        {item.title}
                      </Box>
                    );
                  })}
            </Box>

            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: 16,
                right: 16,
                height: barsHeight,
              }}
            >
              {items
                .filter((x) => !x.finish)
                .map((item) => {
                  const leftPct = ((item.start.getTime() - startMs) / span) * 100;
                  const laneIdx = lanes.findIndex((lane) => lane.some((it) => it.key === item.key));
                  const topPx = laneIdx >= 0 ? laneIdx * laneHeight + (laneHeight - 14) / 2 : (laneHeight - 14) / 2;

                  return (
                    <Tooltip
                      key={item.key}
                      title={
                        <Box>
                          <Typography variant="caption" fontWeight={600} sx={{ display: 'block', mb: 0.5 }}>
                            {item.title}
                          </Typography>
                          <Typography variant="caption" sx={{ display: 'block', opacity: 0.9 }}>
                            {toDisplayDate(item.start, dateFormat)}
                          </Typography>
                          {item.status && (
                            <Typography variant="caption" sx={{ display: 'block', opacity: 0.8, mt: 0.5 }}>
                              {item.status}
                            </Typography>
                          )}
                        </Box>
                      }
                      arrow
                      placement="top"
                    >
                      <Box
                        sx={{
                          position: 'absolute',
                          left: `${leftPct}%`,
                          top: `${topPx}px`,
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          backgroundColor: theme.palette.background.paper,
                          border: `3px solid ${item.color}`,
                          transform: 'translateX(-50%)',
                          cursor: 'pointer',
                          boxShadow: `0 0 0 3px ${item.color}20`,
                          transition: 'all 0.2s ease',
                          '&:hover': {
                            transform: 'translateX(-50%) scale(1.3)',
                            boxShadow: `0 0 0 6px ${item.color}20`,
                          },
                        }}
                      />
                    </Tooltip>
                  );
                })}
            </Box>

            <Box
              sx={{
                position: 'absolute',
                top: `${barsHeight + 12}px`,
                left: 16,
                right: 16,
                height: trackHeight,
                backgroundColor: theme.palette.mode === 'dark' ? '#374151' : '#e5e7eb',
                borderRadius: `${trackHeight / 2}px`,
                overflow: 'hidden',
              }}
            >
              <Box
                sx={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: pct(nowClamped),
                  background: theme.palette.mode === 'dark'
                    ? 'linear-gradient(90deg, #16a34a 0%, #22c55e 100%)'
                    : 'linear-gradient(90deg, #86efac 0%, #4ade80 100%)',
                  borderTopLeftRadius: `${trackHeight / 2}px`,
                  borderBottomLeftRadius: `${trackHeight / 2}px`,
                }}
              />
              <Box
                sx={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  bottom: 0,
                  left: pct(nowClamped),
                  background: theme.palette.mode === 'dark'
                    ? 'linear-gradient(90deg, #3b82f6 0%, #60a5fa 100%)'
                    : 'linear-gradient(90deg, #dbeafe 0%, #bfdbfe 100%)',
                  borderTopRightRadius: `${trackHeight / 2}px`,
                  borderBottomRightRadius: `${trackHeight / 2}px`,
                }}
              />
            </Box>

            <Box
              sx={{
                position: 'absolute',
                top: `${barsHeight + 12}px`,
                left: 16,
                right: 16,
                height: 40,
                pointerEvents: 'none',
              }}
            >
              <Box sx={{ position: 'absolute', left: pct(forcedStart), top: 10, bottom: 0, width: '1px', backgroundColor: theme.palette.success.main, opacity: 0.5, pointerEvents: 'auto' }}>
                <Tooltip title={`${startLabel || t('start') || 'Start'}: ${toDisplayDate(forcedStart, dateFormat)}`} arrow placement="top">
                  <Box sx={{ position: 'absolute', top: -6, left: '50%', transform: 'translateX(-50%)', width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.palette.success.main, border: `2px solid ${theme.palette.background.paper}` }} />
                </Tooltip>
              </Box>

              <Box sx={{ position: 'absolute', left: pct(forcedEnd), top: 10, bottom: 0, width: '1px', backgroundColor: theme.palette.error.main, opacity: 0.5, pointerEvents: 'auto' }}>
                <Tooltip title={`${endLabel || t('end') || 'End'}: ${toDisplayDate(forcedEnd, dateFormat)}`} arrow placement="top">
                  <Box sx={{ position: 'absolute', top: -6, left: '50%', transform: 'translateX(-50%)', width: 8, height: 8, borderRadius: '50%', backgroundColor: theme.palette.error.main, border: `2px solid ${theme.palette.background.paper}` }} />
                </Tooltip>
              </Box>

              {milestoneEntries.map(({ m, i }) => {
                const mDate = m?.plannedDate || m?.endDate || m?.date;
                if (!mDate) return null;
                const d = new Date(mDate);
                const label = m.name || m.title || t('milestone') || 'Milestone';
                const leftPos = pct(d);
                return (
                  <Box
                    key={`ms-${i}`}
                    sx={{
                      position: 'absolute',
                      left: leftPos,
                      top: 0,
                      bottom: 0,
                      transform: 'translateX(-50%)',
                      pointerEvents: 'auto',
                      zIndex: 3,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                    }}
                  >
                     <Tooltip title={label} arrow placement="top">
                       <Box sx={{ textAlign: 'center', maxWidth: 100, cursor: 'pointer' }}>
                         <Box
                          sx={{
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            backgroundColor: theme.palette.warning.main,
                            border: `2px solid ${theme.palette.background.paper}`,
                            margin: '0 auto',
                            boxShadow: `0 0 0 2px ${theme.palette.warning.main}30`,
                            transition: 'transform 0.15s ease',
                            '&:hover': { transform: 'scale(1.3)' },
                          }}
                        />
                      </Box>
                    </Tooltip>
                  </Box>
                );
              })}
            </Box>

            <Box
              sx={{
                position: 'absolute',
                left: 16,
                right: 16,
                top: `${barsHeight + 12 + 4}px`,
                height: axisHeight,
                borderTop: `1px solid ${theme.palette.divider}`,
              }}
            >
              <Box sx={{ position: 'absolute', left: pct(nowClamped), top: -5, transform: 'translateX(-50%)', width: 10, height: 10, borderRadius: '50%', backgroundColor: theme.palette.success.main, border: `2px solid ${theme.palette.background.paper}`, boxShadow: `0 0 6px ${theme.palette.success.main}80`, zIndex: 2, pointerEvents: 'auto' }}>
                <Tooltip title={`${t('now') || 'Now'}: ${toDisplayDate(nowClamped, dateFormat)}`} arrow placement="top">
                  <Box sx={{ width: '100%', height: '100%', borderRadius: '50%' }} />
                </Tooltip>
              </Box>

              {timelineDates.map(({ date, label }, idx) => {
                const leftPos = pct(date);
                const isLast = idx === timelineDates.length - 1;
                return (
                  <Box
                    key={`axis-${idx}`}
                    sx={{
                      position: 'absolute',
                      left: leftPos,
                      top: 0,
                      bottom: 0,
                      transform: 'translateX(-50%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{
                        fontSize: '0.65rem',
                        color: 'text.secondary',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        textAlign: 'center',
                        writingMode: 'vertical-rl',
                        transform: isLast ? 'translateX(-100%) rotate(180deg)' : 'none',
                        maxWidth: 120,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        mb: 0.5,
                      }}
                    >
                      {label}
                    </Typography>
                    <Box sx={{ width: '1px', height: 8, backgroundColor: 'divider', opacity: 0.6 }} />
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      </Collapse>
    </Paper>
  );
};

export default Timeline;

