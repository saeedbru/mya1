import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Tooltip,
  Paper,
  Stack,
  IconButton,
  Collapse,
  Chip,
  ToggleButton,
  ToggleButtonGroup,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  Save as SaveIcon,
  CloseRounded as CancelIcon,
  CalendarToday as CalendarIcon,
  Schedule as ScheduleIcon,
  ExpandMore as ExpandMoreIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { toDisplayDate, formatDate } from '../../../utils/date';
import { formatNumber } from '../../../utils/number';

export interface TimelineDependency {
  predecessorId: string;
  type?: string;
  lagDays?: number;
}

export interface TimelineItem {
  key: string;
  title: string;
  start: Date;
  finish: Date | null;
  color?: string;
  status?: string;
  /** 0..100 — explicit progress when the source activity provides it. */
  progress?: number;
  actualStart?: Date | null;
  actualFinish?: Date | null;
  /** Secondary line shown in the tooltip (e.g. coordinator name). */
  meta?: string;
  baselineStart?: Date | null;
  baselineFinish?: Date | null;
  dependencies?: TimelineDependency[];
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
  onItemClick?: (item: TimelineItem) => void;
  highlightedKey?: string | null;
  onItemHover?: (key: string | null) => void;
  onItemDateChange?: (item: TimelineItem, start: Date, finish: Date | null) => void;
  onLinkCreate?: (predecessorKey: string, successorKey: string) => void;
  onLinkDelete?: (successorKey: string, predecessorKey: string) => void;
}

type ZoomMode = 'auto' | 'day' | 'week' | 'month';
type DragMode = 'move' | 'start' | 'end';

const DAY_MS = 1000 * 60 * 60 * 24;
const LABEL_WIDTH = 208;
const LABEL_WIDTH_XS = 128;
const ROW_HEIGHT = 40;
const MILESTONE_LANE_HEIGHT = 30;
const AXIS_HEIGHT = 62;

const toDate = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

const milestoneDate = (m: TimelineMilestone): Date | null =>
  toDate(m.plannedDate || m.endDate || m.date || null);

const diffDays = (from: Date, to: Date): number =>
  Math.round((to.getTime() - from.getTime()) / DAY_MS);

const dayFloorMs = (ms: number): number => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

interface ResolvedItem extends TimelineItem {
  progressValue: number;
  completed: boolean;
  overdue: boolean;
}

const LegendSwatch: React.FC<{ children: React.ReactNode; label: string }> = ({
  children,
  label,
}) => (
  <Stack direction="row" alignItems="center" spacing={0.75}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 18 }}>
      {children}
    </Box>
    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
      {label}
    </Typography>
  </Stack>
);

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
  expanded: controlledExpanded,
  dateFormat,
  onItemClick,
  highlightedKey,
  onItemHover,
  onItemDateChange,
  onLinkCreate,
  onLinkDelete,
}) => {
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down('sm'));
  const isCoarsePointer = useMediaQuery('(pointer: coarse)');
  const labelWidth = isSmDown ? LABEL_WIDTH_XS : LABEL_WIDTH;
  const { t } = useTranslation();
  const [internalExpanded, setInternalExpanded] = useState(true);
  const [zoom, setZoom] = useState<ZoomMode>('auto');
  const [dragPreview, setDragPreview] = useState<{
    key: string;
    startMs: number;
    finishMs: number | null;
  } | null>(null);
  const [linkPreview, setLinkPreview] = useState<{
    fromKey: string;
    xPct: number;
    yContent: number;
  } | null>(null);
  const chartColRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(0);
  const expanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;

  const fmtNum = (n: number) => formatNumber(n);

  const bounds = useMemo(() => {
    const dates: Date[] = [];
    items.forEach((it) => {
      if (it.start) dates.push(it.start);
      if (it.finish) dates.push(it.finish);
      if (it.baselineStart) dates.push(it.baselineStart);
      if (it.baselineFinish) dates.push(it.baselineFinish);
    });
    milestones.forEach((m) => {
      const d = milestoneDate(m);
      if (d) dates.push(d);
    });
    if (propForcedStart) dates.push(propForcedStart);
    if (propForcedEnd) dates.push(propForcedEnd);
    if (dates.length === 0) return null;
    let startMs = Math.min(...dates.map((d) => d.getTime()));
    let endMs = Math.max(...dates.map((d) => d.getTime()));
    if (endMs - startMs < DAY_MS) endMs = startMs + DAY_MS;
    const padMs = Math.max(DAY_MS * 0.5, (endMs - startMs) * 0.02);
    startMs -= padMs;
    endMs += padMs;
    return { startMs, endMs, spanMs: endMs - startMs };
  }, [items, milestones, propForcedStart, propForcedEnd]);

  const ticks = useMemo(() => {
    if (!bounds) return [];
    const spanDays = bounds.spanMs / DAY_MS;
    let stepDays: number;
    if (zoom === 'day') stepDays = 1;
    else if (zoom === 'week') stepDays = 7;
    else if (zoom === 'month') stepDays = 30;
    else if (spanDays <= 14) stepDays = 1;
    else if (spanDays <= 60) stepDays = 7;
    else if (spanDays <= 120) stepDays = 14;
    else if (spanDays <= 240) stepDays = 30;
    else if (spanDays <= 720) stepDays = 90;
    else stepDays = 180;

    const result: { pct: number; label: string }[] = [];
    const cursor = new Date(bounds.startMs);
    cursor.setHours(0, 0, 0, 0);
    if (cursor.getTime() < bounds.startMs) cursor.setDate(cursor.getDate() + 1);
    while (cursor.getTime() <= bounds.endMs) {
      result.push({
        pct: ((cursor.getTime() - bounds.startMs) / bounds.spanMs) * 100,
        label: formatDate(cursor, 'short', dateFormat),
      });
      cursor.setDate(cursor.getDate() + stepDays);
    }
    // Thin out dense ticks so labels don't overlap (keep first/last).
    const minGapPct = zoom === 'day' ? 4.5 : zoom === 'week' ? 6 : 8;
    const thinned: { pct: number; label: string }[] = [];
    result.forEach((tick, idx) => {
      if (idx === 0 || idx === result.length - 1) {
        thinned.push(tick);
        return;
      }
      const prev = thinned[thinned.length - 1];
      const next = result[result.length - 1];
      if (tick.pct - prev.pct < minGapPct) return;
      if (next.pct - tick.pct < minGapPct * 0.6) return;
      thinned.push(tick);
    });
    return thinned;
  }, [bounds, dateFormat, zoom]);

  const resolvedItems: ResolvedItem[] = useMemo(() => {
    const now = trackRefDate || new Date();
    return [...items]
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((item) => {
        const completed =
          item.status === 'completed' || item.progress !== undefined && item.progress >= 100 || !!item.actualFinish;
        let progressValue: number;
        if (item.progress !== undefined && item.progress !== null) {
          progressValue = Math.min(100, Math.max(0, item.progress));
        } else if (completed) {
          progressValue = 100;
        } else if (!item.finish) {
          progressValue = now.getTime() > item.start.getTime() ? 100 : 0;
        } else if (now.getTime() <= item.start.getTime()) {
          progressValue = 0;
        } else if (now.getTime() >= item.finish.getTime()) {
          progressValue = 100;
        } else {
          progressValue = ((now.getTime() - item.start.getTime()) / (item.finish.getTime() - item.start.getTime())) * 100;
        }
        const overdue = !!item.finish && !completed && item.finish.getTime() < now.getTime();
        return { ...item, progressValue, completed, overdue };
      });
  }, [items, trackRefDate]);

  const resolvedMilestones = useMemo(
    () =>
      milestones
        .map((m, i) => ({ m, i, date: milestoneDate(m) }))
        .filter((x) => x.date !== null)
        .sort((a, b) => a.date!.getTime() - b.date!.getTime() || a.i - b.i),
    [milestones]
  );

  // Critical path (CPM forward/backward pass over FS dependencies)
  const criticalInfo = useMemo(() => {
    const empty = { criticalKeys: new Set<string>(), criticalEdges: new Set<string>() };
    const byKey = new Map(resolvedItems.map((i) => [i.key, i]));
    const edges: { pred: string; succ: string; lag: number }[] = [];
    resolvedItems.forEach((succ) => {
      (succ.dependencies || []).forEach((dep) => {
        if ((dep.type || 'FS').toUpperCase() !== 'FS') return;
        const pred = byKey.get(dep.predecessorId);
        if (!pred || pred.key === succ.key || !pred.finish || !succ.finish) return;
        edges.push({ pred: pred.key, succ: succ.key, lag: dep.lagDays || 0 });
      });
    });
    if (edges.length === 0) return empty;

    const durOf = (k: string): number => {
      const it = byKey.get(k)!;
      return it.finish ? Math.max(1, diffDays(it.start, it.finish) + 1) : 1;
    };
    const succs = new Map<string, string[]>();
    const preds = new Map<string, string[]>();
    const indeg = new Map<string, number>(resolvedItems.map((i) => [i.key, 0]));
    edges.forEach((e) => {
      succs.set(e.pred, [...(succs.get(e.pred) || []), e.succ]);
      preds.set(e.succ, [...(preds.get(e.succ) || []), e.pred]);
      indeg.set(e.succ, (indeg.get(e.succ) || 0) + 1);
    });
    const queue = resolvedItems.filter((i) => (indeg.get(i.key) || 0) === 0).map((i) => i.key);
    const topo: string[] = [];
    while (queue.length > 0) {
      const k = queue.shift()!;
      topo.push(k);
      (succs.get(k) || []).forEach((s) => {
        indeg.set(s, (indeg.get(s) || 0) - 1);
        if ((indeg.get(s) || 0) === 0) queue.push(s);
      });
    }
    if (topo.length !== resolvedItems.length) return empty;

    const ES = new Map<string, number>(resolvedItems.map((i) => [i.key, 0]));
    topo.forEach((k) => {
      (succs.get(k) || []).forEach((s) => {
        const e = edges.find((x) => x.pred === k && x.succ === s)!;
        ES.set(s, Math.max(ES.get(s) || 0, (ES.get(k) || 0) + durOf(k) + e.lag));
      });
    });
    const projectDur = Math.max(...resolvedItems.map((i) => (ES.get(i.key) || 0) + durOf(i.key)));
    const LF = new Map<string, number>(resolvedItems.map((i) => [i.key, projectDur]));
    [...topo].reverse().forEach((k) => {
      (preds.get(k) || []).forEach((p) => {
        const e = edges.find((x) => x.pred === p && x.succ === k)!;
        LF.set(p, Math.min(LF.get(p)!, LF.get(k)! - durOf(k) - e.lag));
      });
    });
    const criticalKeys = new Set<string>();
    resolvedItems.forEach((i) => {
      const ls = (LF.get(i.key) ?? projectDur) - durOf(i.key);
      if (ls - (ES.get(i.key) || 0) <= 0) criticalKeys.add(i.key);
    });
    const criticalEdges = new Set<string>();
    edges.forEach((e) => {
      if (criticalKeys.has(e.pred) && criticalKeys.has(e.succ)) {
        criticalEdges.add(`${e.pred}->${e.succ}`);
      }
    });
    return { criticalKeys, criticalEdges };
  }, [resolvedItems]);

  if (!bounds || (resolvedItems.length === 0 && resolvedMilestones.length === 0)) {
    return (
      <Paper
        elevation={0}
        sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 2, overflow: 'hidden' }}
      >
        {title && (
          <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <ScheduleIcon color="primary" sx={{ fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                {title}
              </Typography>
            </Stack>
          </Box>
        )}
        <Box sx={{ px: 3, py: 6, textAlign: 'center', color: 'text.secondary' }}>
          <CalendarIcon sx={{ fontSize: 48, opacity: 0.3, mb: 1 }} />
          <Typography variant="body2">{t('no_timeline_data')}</Typography>
        </Box>
      </Paper>
    );
  }

  const { startMs, endMs, spanMs } = bounds;
  const pctOf = (d: Date) =>
    Math.min(100, Math.max(0, ((d.getTime() - startMs) / spanMs) * 100));
  const now = trackRefDate || new Date();
  const nowPct = now.getTime() >= startMs && now.getTime() <= endMs ? pctOf(now) : null;
  const spanDays = spanMs / DAY_MS;
  const chartMinWidth =
    zoom === 'auto'
      ? Math.min(1400, Math.max(isSmDown ? 420 : 540, ticks.length * (isSmDown ? 64 : 86)))
      : Math.min(6000, Math.max(isSmDown ? 420 : 540, Math.round(spanDays * (zoom === 'day' ? (isSmDown ? 24 : 30) : zoom === 'week' ? (isSmDown ? 5 : 6) : 1.4))));
  const headerHeight = MILESTONE_LANE_HEIGHT + AXIS_HEIGHT;
  const totalContentHeight = headerHeight + resolvedItems.length * ROW_HEIGHT;
  // On touch/coarse-pointer devices, bar-drag conflicts with horizontal scrolling.
  const canDrag = !!onItemDateChange && !isCoarsePointer;
  const canLink = !!onLinkCreate && !isCoarsePointer;
  const anyBaseline = resolvedItems.some((i) => i.baselineStart && i.baselineFinish);
  const anyCritical = criticalInfo.criticalKeys.size > 0;

  const barColor = (item: ResolvedItem) =>
    item.color || (item.overdue
      ? theme.palette.error.main
      : item.completed
        ? theme.palette.success.main
        : theme.palette.primary.main);

  const varianceText = (actual: Date, base: Date): string => {
    const diff = diffDays(base, actual);
    if (diff > 0) return t('pmp_days_late', { count: diff });
    if (diff < 0) return t('pmp_days_early', { count: -diff });
    return t('pmp_on_time');
  };

  const tooltipFor = (item: ResolvedItem) => (
    <Box>
      <Typography variant="caption" fontWeight={700} sx={{ display: 'block', mb: 0.5 }}>
        {item.title}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', opacity: 0.9 }}>
        {toDisplayDate(item.start, dateFormat)}
        {item.finish ? ` — ${toDisplayDate(item.finish, dateFormat)}` : ''}
      </Typography>
      {item.finish && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('duration')}: {t('pmp_days', { count: Math.max(1, diffDays(item.start, item.finish) + 1) })}
        </Typography>
      )}
      {item.progress !== undefined && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('progress')}: {fmtNum(Math.round(item.progress))}%
        </Typography>
      )}
      {item.baselineStart && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('pmp_variance_start')}: {varianceText(item.start, item.baselineStart)}
        </Typography>
      )}
      {item.finish && item.baselineFinish && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('pmp_variance_finish')}: {varianceText(item.finish, item.baselineFinish)}
        </Typography>
      )}
      {item.overdue && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('schedule_editor_delayed')}
        </Typography>
      )}
      {criticalInfo.criticalKeys.has(item.key) && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8 }}>
          {t('pmp_legend_critical')}
        </Typography>
      )}
      {item.meta && (
        <Typography variant="caption" sx={{ display: 'block', opacity: 0.8, mt: 0.5 }}>
          {item.meta}
        </Typography>
      )}
    </Box>
  );

  const handleItemActivate = (item: ResolvedItem) => () => {
    if (Date.now() < suppressClickRef.current) return;
    onItemClick?.(item);
  };

  const getChartRect = () => chartColRef.current?.getBoundingClientRect() || null;

  const beginBarDrag = (e: React.PointerEvent, item: ResolvedItem, mode: DragMode) => {
    if (!onItemDateChange || e.button !== 0) return;
    const rect = getChartRect();
    if (!rect) return;
    e.preventDefault();
    e.stopPropagation();
    const startClientX = e.clientX;
    const origStart = item.start.getTime();
    const origFinish = item.finish ? item.finish.getTime() : null;
    const msPerPx = spanMs / Math.max(1, rect.width);
    let lastPreview: { startMs: number; finishMs: number | null } | null = null;
    const onMove = (ev: PointerEvent) => {
      const dMs = Math.round(((ev.clientX - startClientX) * msPerPx) / DAY_MS) * DAY_MS;
      let ns = origStart;
      let nf = origFinish;
      if (mode === 'move') {
        ns = origStart + dMs;
        if (origFinish) nf = origFinish + dMs;
      } else if (mode === 'start') {
        ns = origStart + dMs;
        if (origFinish) ns = Math.min(ns, origFinish);
      } else if (mode === 'end' && origFinish) {
        nf = Math.max(origStart, origFinish + dMs);
      }
      lastPreview = { startMs: ns, finishMs: nf };
      setDragPreview({ key: item.key, startMs: ns, finishMs: nf });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      setDragPreview(null);
      if (lastPreview) {
        suppressClickRef.current = Date.now() + 300;
        onItemDateChange(
          item,
          new Date(dayFloorMs(lastPreview.startMs)),
          lastPreview.finishMs ? new Date(dayFloorMs(lastPreview.finishMs)) : null
        );
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  };

  const onBarPointerDown = (e: React.PointerEvent, item: ResolvedItem) => {
    if (!canDrag || e.button !== 0) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const rel = (e.clientX - r.left) / Math.max(1, r.width);
    const mode: DragMode = rel < 0.14 ? 'start' : rel > 0.86 && item.finish ? 'end' : 'move';
    beginBarDrag(e, item, mode);
  };

  const beginLinkDrag = (e: React.PointerEvent, item: ResolvedItem) => {
    if (!onLinkCreate || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const update = (ev: PointerEvent) => {
      const rect = getChartRect();
      if (!rect) return;
      const xPct = Math.min(100, Math.max(0, ((ev.clientX - rect.left) / rect.width) * 100));
      const yContent = Math.min(
        totalContentHeight,
        Math.max(0, ((ev.clientY - rect.top) / rect.height) * totalContentHeight)
      );
      setLinkPreview({ fromKey: item.key, xPct, yContent });
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', update);
      setLinkPreview(null);
      const rect = getChartRect();
      if (!rect) return;
      const yContent = ((ev.clientY - rect.top) / rect.height) * totalContentHeight;
      const idx = Math.floor((yContent - headerHeight) / ROW_HEIGHT);
      if (idx >= 0 && idx < resolvedItems.length) {
        const target = resolvedItems[idx];
        if (target.key !== item.key) {
          const already = (target.dependencies || []).some((d) => d.predecessorId === item.key);
          if (!already) {
            suppressClickRef.current = Date.now() + 300;
            onLinkCreate(item.key, target.key);
          }
        }
      }
    };
    window.addEventListener('pointermove', update);
    window.addEventListener('pointerup', onUp, { once: true });
  };

  const onBarKeyDown = (e: React.KeyboardEvent, item: ResolvedItem) => {
    if (canDrag && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const delta = (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 7 : 1) * DAY_MS;
      onItemDateChange(
        item,
        new Date(dayFloorMs(item.start.getTime() + delta)),
        item.finish ? new Date(dayFloorMs(item.finish.getTime() + delta)) : null
      );
      return;
    }
    if (onItemClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleItemActivate(item)();
    }
  };

  const renderLinkHandle = (item: ResolvedItem, style: React.CSSProperties) => {
    if (!canLink) return null;
    return (
      <Box
        className="gantt-link-handle"
        onPointerDown={(e) => beginLinkDrag(e, item)}
        title={t('pmp_legend_dependency')}
        sx={{
          position: 'absolute',
          width: 18,
          height: 18,
          borderRadius: '50%',
          bgcolor: 'background.paper',
          border: `1.5px solid ${theme.palette.primary.main}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0,
          transition: 'opacity 120ms ease',
          cursor: 'grab',
          zIndex: 6,
          '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.15) },
          ...style,
        }}
      >
        <LinkIcon sx={{ fontSize: 11, color: 'primary.main' }} />
      </Box>
    );
  };

  // Dependency arrows (SVG overlay in chart coordinates: 1000 x totalContentHeight)
  const rowCenterY = (idx: number) => headerHeight + idx * ROW_HEIGHT + ROW_HEIGHT / 2;
  const elbowPath = (x1: number, y1: number, x2: number, y2: number): string => {
    if (Math.abs(y1 - y2) < 0.5) return `M ${x1} ${y1} H ${x2}`;
    const midX = x2 >= x1 ? (x1 + x2) / 2 : x1 + 18;
    return `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`;
  };
  const drawnEdges: {
    key: string;
    predKey: string;
    succKey: string;
    d: string;
    critical: boolean;
  }[] = [];
  resolvedItems.forEach((succ, succIdx) => {
    (succ.dependencies || []).forEach((dep) => {
      const predIdx = resolvedItems.findIndex((i) => i.key === dep.predecessorId);
      if (predIdx < 0) return;
      const pred = resolvedItems[predIdx];
      const type = (dep.type || 'FS').toUpperCase();
      const fromDate =
        type === 'SS' || type === 'SF' ? pred.start : pred.finish || pred.start;
      const toDate = type === 'FF' || type === 'SF' ? succ.finish || succ.start : succ.start;
      const isCritical =
        type === 'FS' && criticalInfo.criticalEdges.has(`${pred.key}->${succ.key}`);
      drawnEdges.push({
        key: `${pred.key}->${succ.key}:${type}`,
        predKey: pred.key,
        succKey: succ.key,
        d: elbowPath(pctOf(fromDate) * 10, rowCenterY(predIdx), pctOf(toDate) * 10, rowCenterY(succIdx)),
        critical: isCritical,
      });
    });
  });
  const linkFromItem = linkPreview
    ? resolvedItems.find((i) => i.key === linkPreview.fromKey)
    : undefined;
  const linkFromIdx = linkPreview
    ? resolvedItems.findIndex((i) => i.key === linkPreview.fromKey)
    : -1;

  return (
    <Paper
      elevation={0}
      sx={{
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          px: 2,
          py: 1.5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1.5,
          borderBottom: expanded ? `1px solid ${theme.palette.divider}` : 'none',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 1.5,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
            }}
          >
            <ScheduleIcon color="primary" sx={{ fontSize: 19 }} />
          </Box>
          {title && (
            <Typography variant="subtitle1" fontWeight={700}>
              {title}
            </Typography>
          )}
          {canEdit && editing && (
            <>
              <IconButton onClick={onSave} size="small" color="success" title={t('save')}>
                <SaveIcon fontSize="small" />
              </IconButton>
              <IconButton onClick={onCancel} size="small" color="error" title={t('cancel')}>
                <CancelIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </Stack>

        <Stack direction="row" alignItems="center" spacing={{ xs: 1, sm: 2 }} flexWrap="wrap" useFlexGap>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={zoom}
            onChange={(_, v: ZoomMode | null) => {
              if (v) setZoom(v);
            }}
            aria-label={t('pmp_zoom_auto')}
            sx={{ '& .MuiToggleButton-root': { height: 26, px: { xs: 0.75, sm: 1 }, fontSize: { xs: '0.62rem', sm: '0.68rem' }, fontWeight: 600, minWidth: 0 } }}
          >
            <ToggleButton value="auto">{t('pmp_zoom_auto')}</ToggleButton>
            <ToggleButton value="day">{t('pmp_zoom_day')}</ToggleButton>
            <ToggleButton value="week">{t('pmp_zoom_week')}</ToggleButton>
            <ToggleButton value="month">{t('pmp_zoom_month')}</ToggleButton>
          </ToggleButtonGroup>
          <LegendSwatch label={t('pmp_legend_planned') || t('schedule_editor_planned_start_date')}>
            <Box
              sx={{
                position: 'relative',
                width: 34,
                height: 10,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.primary.main, 0.16),
                border: `1px solid ${alpha(theme.palette.primary.main, 0.55)}`,
                overflow: 'hidden',
              }}
            >
              <Box sx={{ position: 'absolute', inset: 0, right: 'auto', width: '55%', bgcolor: 'primary.main' }} />
            </Box>
          </LegendSwatch>
          <LegendSwatch label={t('pmp_legend_overdue') || t('schedule_editor_delayed')}>
            <Box sx={{ width: 34, height: 10, borderRadius: 1, bgcolor: 'error.main' }} />
          </LegendSwatch>
          {anyBaseline && (
            <LegendSwatch label={t('pmp_legend_baseline')}>
              <Box sx={{ width: 34, height: 5, borderRadius: 3, bgcolor: alpha(theme.palette.text.disabled, 0.8) }} />
            </LegendSwatch>
          )}
          {drawnEdges.length > 0 && (
            <LegendSwatch label={t('pmp_legend_dependency')}>
              <Box sx={{ width: 30, borderTop: `2px solid ${theme.palette.primary.main}` }} />
            </LegendSwatch>
          )}
          {anyCritical && (
            <LegendSwatch label={t('pmp_legend_critical')}>
              <Box sx={{ width: 30, borderTop: `3px solid ${theme.palette.error.main}` }} />
            </LegendSwatch>
          )}
          <LegendSwatch label={t('milestone')}>
            <Box
              sx={{
                width: 10,
                height: 10,
                bgcolor: 'warning.main',
                transform: 'rotate(45deg)',
                borderRadius: '2px',
              }}
            />
          </LegendSwatch>
          <LegendSwatch label={t('date_today') || t('now')}>
            <Box sx={{ width: 2, height: 14, borderLeft: `2px dashed ${theme.palette.error.main}` }} />
          </LegendSwatch>
          {controlledExpanded === undefined && (
            <IconButton
              size="small"
              onClick={() => setInternalExpanded((v) => !v)}
              aria-expanded={expanded}
              sx={{
                transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
                transition: 'transform 150ms ease',
              }}
            >
              <ExpandMoreIcon fontSize="small" />
            </IconButton>
          )}
        </Stack>
      </Box>

      {(canDrag || canLink) && expanded && (
        <Box sx={{ px: 2, py: 0.75, bgcolor: 'action.hover', borderBottom: `1px solid ${theme.palette.divider}` }}>
          <Typography variant="caption" color="text.secondary">
            {t('pmp_drag_hint')}
          </Typography>
        </Box>
      )}

      <Collapse in={expanded}>
        <Box sx={{ overflowX: 'auto', overflowY: 'hidden', WebkitOverflowScrolling: 'touch', overscrollBehaviorX: 'contain' }}>
          <Box
            dir="ltr"
            onMouseLeave={() => onItemHover?.(null)}
            sx={{ display: 'flex', minWidth: labelWidth + chartMinWidth }}
          >
            <Box
              sx={{
                width: labelWidth,
                minWidth: labelWidth,
                flexShrink: 0,
                position: 'sticky',
                left: 0,
                zIndex: 4,
                bgcolor: 'background.paper',
                borderInlineEnd: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
              }}
            >
              <Box
                sx={{
                  height: headerHeight,
                  borderBottom: `1px solid ${theme.palette.divider}`,
                  borderInlineEnd: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
                }}
              />
              {resolvedItems.map((item) => (
                <Box
                  key={`label-${item.key}`}
                  onMouseEnter={() => onItemHover?.(item.key)}
                  sx={{
                    height: ROW_HEIGHT,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: { xs: 1, sm: 2 },
                    borderBottom: `1px solid ${alpha(theme.palette.divider, 0.55)}`,
                    bgcolor:
                      highlightedKey === item.key
                        ? alpha(theme.palette.primary.main, 0.08)
                        : 'transparent',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Typography
                    variant="body2"
                    fontWeight={500}
                    noWrap
                    sx={{ flex: 1, minWidth: 0, fontSize: { xs: '0.75rem', sm: '0.875rem' } }}
                    title={item.title}
                  >
                    {item.title}
                  </Typography>
                  {item.overdue && (
                    <Chip
                      size="small"
                      color="error"
                      variant="outlined"
                      label={t('schedule_editor_delayed')}
                      sx={{ height: 18, fontSize: '0.62rem', flexShrink: 0, '& .MuiChip-label': { px: 0.75 } }}
                    />
                  )}
                </Box>
              ))}
            </Box>

            <Box ref={chartColRef} sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
              {ticks.map((tick, idx) => (
                <Box
                  key={`grid-${idx}`}
                  sx={{
                    position: 'absolute',
                    left: `${tick.pct}%`,
                    top: MILESTONE_LANE_HEIGHT,
                    bottom: 0,
                    borderLeft: `1px dashed ${alpha(theme.palette.divider, 0.65)}`,
                    zIndex: 0,
                  }}
                />
              ))}

              {resolvedMilestones.map(({ m, i, date }) => (
                <Box
                  key={`ms-line-${m.id || i}`}
                  sx={{
                    position: 'absolute',
                    left: `${pctOf(date!)}%`,
                    top: MILESTONE_LANE_HEIGHT,
                    bottom: 0,
                    borderLeft: `1px dashed ${alpha(theme.palette.warning.main, 0.45)}`,
                    zIndex: 1,
                  }}
                />
              ))}

              {nowPct !== null && (
                <Box
                  sx={{
                    position: 'absolute',
                    left: `${nowPct}%`,
                    top: MILESTONE_LANE_HEIGHT,
                    bottom: 0,
                    borderLeft: `2px dashed ${alpha(theme.palette.error.main, 0.7)}`,
                    zIndex: 3,
                  }}
                />
              )}

              <Box sx={{ position: 'relative', height: MILESTONE_LANE_HEIGHT }}>
                {(() => {
                  let lastLabeledPct = -999;
                  return resolvedMilestones.map(({ m, i, date }) => {
                    const pct = pctOf(date!);
                    const label = m.name || m.title || t('milestone');
                    const showLabel = pct - lastLabeledPct >= (isSmDown ? 18 : 12);
                    if (showLabel) lastLabeledPct = pct;
                    return { m, i, date, pct, label, showLabel };
                  });
                })().map(({ m, i, date, pct, label, showLabel }) => {
                  return (
                    <Tooltip
                      key={`ms-${m.id || i}`}
                      title={`${label} — ${toDisplayDate(date!, dateFormat)}`}
                      arrow
                      placement="top"
                    >
                      <Box
                        sx={{
                          position: 'absolute',
                          left: `${pct}%`,
                          top: '50%',
                          transform:
                            pct > 82
                              ? 'translate(calc(-100% + 10px), -50%)'
                              : pct < 8
                                ? 'translate(-6px, -50%)'
                                : 'translate(-50%, -50%)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.75,
                          zIndex: 2,
                          cursor: 'default',
                          ...(pct > 82 ? { flexDirection: 'row-reverse' } : {}),
                        }}
                      >
                        <Box
                          sx={{
                            width: 11,
                            height: 11,
                            flexShrink: 0,
                            bgcolor: 'warning.main',
                            border: `2px solid ${theme.palette.background.paper}`,
                            boxShadow: `0 0 0 2px ${alpha(theme.palette.warning.main, 0.35)}`,
                            transform: 'rotate(45deg)',
                            borderRadius: '2px',
                          }}
                        />
                        {showLabel && (
                          <Typography
                            variant="caption"
                            fontWeight={600}
                            noWrap
                            sx={{ maxWidth: { xs: 96, sm: 160 }, color: 'text.primary', fontSize: { xs: '0.62rem', sm: '0.75rem' } }}
                          >
                            {label}
                          </Typography>
                        )}
                      </Box>
                    </Tooltip>
                  );
                })}
              </Box>

              <Box
                sx={{
                  position: 'relative',
                  height: AXIS_HEIGHT,
                  borderBottom: `1px solid ${theme.palette.divider}`,
                }}
              >
                {nowPct !== null && (
                  <Chip
                    size="small"
                    color="error"
                    label={`${t('date_today') || t('now')}: ${formatDate(now, 'short', dateFormat)}`}
                    sx={{
                      position: 'absolute',
                      left: `${Math.min(92, Math.max(8, nowPct))}%`,
                      top: 2,
                      transform: 'translateX(-50%)',
                      zIndex: 2,
                      height: 20,
                      fontSize: { xs: '0.6rem', sm: '0.65rem' },
                      fontWeight: 600,
                      maxWidth: { xs: 140, sm: 'none' },
                      '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
                    }}
                  />
                )}
                {ticks.map((tick, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === ticks.length - 1;
                  return (
                    <Box
                      key={`tick-${idx}`}
                      sx={{
                        position: 'absolute',
                        left: `${tick.pct}%`,
                        bottom: 0,
                        transform: isFirst ? 'translateX(2px)' : isLast ? 'translateX(calc(-100% - 2px))' : 'translateX(-50%)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isFirst ? 'flex-start' : isLast ? 'flex-end' : 'center',
                      }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontSize: { xs: '0.6rem', sm: '0.66rem' }, fontWeight: 600, whiteSpace: 'nowrap', mb: 0.5, lineHeight: 1.2 }}
                      >
                        {tick.label}
                      </Typography>
                      <Box sx={{ width: 1, height: 7, bgcolor: 'divider' }} />
                    </Box>
                  );
                })}
              </Box>

              {resolvedItems.map((item) => {
                const main = barColor(item);
                const isPreviewThis = dragPreview?.key === item.key;
                const effStartMs = isPreviewThis ? dragPreview.startMs : item.start.getTime();
                const effFinishMs = isPreviewThis
                  ? dragPreview.finishMs
                  : item.finish
                    ? item.finish.getTime()
                    : null;
                const startPct = pctOf(new Date(effStartMs));
                const finishPct = effFinishMs !== null ? pctOf(new Date(effFinishMs)) : null;
                const widthPct = finishPct !== null ? Math.max(finishPct - startPct, 0) : 0;
                const isHighlighted = highlightedKey === item.key;
                const isCritical = criticalInfo.criticalKeys.has(item.key);
                const interactive = !!onItemClick || canDrag;
                return (
                  <Box
                    key={`row-${item.key}`}
                    onMouseEnter={() => onItemHover?.(item.key)}
                    sx={{
                      position: 'relative',
                      height: ROW_HEIGHT,
                      borderBottom: `1px solid ${alpha(theme.palette.divider, 0.55)}`,
                      bgcolor: isHighlighted ? alpha(theme.palette.primary.main, 0.08) : 'transparent',
                      '&:hover': { bgcolor: 'action.hover' },
                      '& .gantt-link-handle': { opacity: 0 },
                      '&:hover .gantt-link-handle': { opacity: 1 },
                    }}
                  >
                    {item.baselineStart && item.baselineFinish && (
                      <Box
                        sx={{
                          position: 'absolute',
                          left: `${pctOf(item.baselineStart)}%`,
                          width: `${Math.max(pctOf(item.baselineFinish) - pctOf(item.baselineStart), 0.8)}%`,
                          minWidth: 10,
                          top: 5,
                          height: 5,
                          borderRadius: 3,
                          bgcolor: alpha(theme.palette.text.disabled, 0.65),
                          zIndex: 1,
                        }}
                      />
                    )}
                    {item.finish ? (
                      <Tooltip title={isPreviewThis ? '' : tooltipFor(item)} arrow placement="top">
                        <Box
                          role={interactive ? 'button' : undefined}
                          tabIndex={interactive ? 0 : undefined}
                          aria-label={item.title}
                          onClick={interactive ? handleItemActivate(item) : undefined}
                          onKeyDown={interactive ? (e) => onBarKeyDown(e, item) : undefined}
                          onPointerDown={(e) => onBarPointerDown(e, item)}
                          sx={{
                            position: 'absolute',
                            left: `${startPct}%`,
                            width: `${Math.max(widthPct, 1)}%`,
                            minWidth: 14,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            height: 18,
                            borderRadius: 1.5,
                            bgcolor: alpha(main, 0.16),
                            border: `1px solid ${alpha(main, item.overdue ? 0.85 : 0.55)}`,
                            zIndex: 2,
                            cursor: canDrag ? 'grab' : onItemClick ? 'pointer' : 'default',
                            outline: 'none',
                            boxShadow: isHighlighted
                              ? `0 0 0 2px ${alpha(main, 0.55)}`
                              : isCritical
                                ? `0 0 0 1.5px ${alpha(theme.palette.error.main, 0.65)}`
                                : undefined,
                            '&:focus-visible': { boxShadow: `0 0 0 3px ${alpha(main, 0.35)}` },
                            '&:hover': { boxShadow: `0 2px 8px ${alpha(main, 0.35)}` },
                            transition: 'box-shadow 150ms ease',
                            '& .gantt-link-handle': { opacity: 0 },
                            '&:hover .gantt-link-handle': { opacity: 1 },
                          }}
                        >
                          <Box
                            sx={{
                              position: 'absolute',
                              inset: 0,
                              overflow: 'hidden',
                              borderRadius: 1.5,
                            }}
                          >
                            <Box
                              sx={{
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                bottom: 0,
                                width: `${item.progressValue}%`,
                                bgcolor: main,
                                opacity: 0.92,
                              }}
                            />
                            {renderBarContent ? (
                              renderBarContent(item)
                            ) : item.progress !== undefined && widthPct >= 7 ? (
                              <Typography
                                sx={{
                                  position: 'absolute',
                                  left: 6,
                                  top: '50%',
                                  transform: 'translateY(-50%)',
                                  fontSize: '0.62rem',
                                  fontWeight: 700,
                                  lineHeight: 1,
                                  color: item.progressValue >= 38 ? '#fff' : main,
                                  whiteSpace: 'nowrap',
                                  pointerEvents: 'none',
                                }}
                              >
                                {fmtNum(Math.round(item.progress))}%
                              </Typography>
                            ) : null}
                          </Box>
                          {canDrag && (
                            <>
                              <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 10, cursor: 'ew-resize', zIndex: 2 }} />
                              <Box sx={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 10, cursor: 'ew-resize', zIndex: 2 }} />
                            </>
                          )}
                          {renderLinkHandle(item, {
                            right: -10,
                            top: '50%',
                            transform: 'translateY(-50%)',
                          })}
                        </Box>
                      </Tooltip>
                    ) : (
                      <>
                        {nowPct !== null && pctOf(item.start) < nowPct && (
                          <Box
                            sx={{
                              position: 'absolute',
                              left: `${startPct}%`,
                              right: `${100 - nowPct}%`,
                              top: '50%',
                              borderTop: `2px dashed ${alpha(main, 0.5)}`,
                              zIndex: 1,
                            }}
                          />
                        )}
                        <Tooltip title={isPreviewThis ? '' : tooltipFor(item)} arrow placement="top">
                          <Box
                            role={interactive ? 'button' : undefined}
                            tabIndex={interactive ? 0 : undefined}
                            aria-label={item.title}
                            onClick={interactive ? handleItemActivate(item) : undefined}
                            onKeyDown={interactive ? (e) => onBarKeyDown(e, item) : undefined}
                            onPointerDown={(e) => onBarPointerDown(e, item)}
                            sx={{
                              position: 'absolute',
                              left: `${startPct}%`,
                              top: '50%',
                              width: 13,
                              height: 13,
                              borderRadius: '50%',
                              bgcolor: 'background.paper',
                              border: `3px solid ${main}`,
                              transform: 'translate(-50%, -50%)',
                              zIndex: 2,
                              cursor: canDrag ? 'grab' : onItemClick ? 'pointer' : 'default',
                              outline: 'none',
                              boxShadow: isHighlighted
                                ? `0 0 0 4px ${alpha(main, 0.4)}`
                                : isCritical
                                  ? `0 0 0 3px ${alpha(theme.palette.error.main, 0.5)}`
                                  : undefined,
                              '&:focus-visible': { boxShadow: `0 0 0 4px ${alpha(main, 0.3)}` },
                            }}
                          />
                        </Tooltip>
                        {renderLinkHandle(item, {
                          left: `calc(${startPct}% + 6px)`,
                          top: '50%',
                          transform: 'translateY(-50%)',
                        })}
                      </>
                    )}
                  </Box>
                );
              })}

              {/* Dependency arrows + link-drag preview */}
              {(drawnEdges.length > 0 || linkPreview) && (
                <svg
                  width="100%"
                  height="100%"
                  viewBox={`0 0 1000 ${totalContentHeight}`}
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    pointerEvents: 'none',
                    zIndex: 4,
                    overflow: 'visible',
                  }}
                >
                  <defs>
                    <marker id="gantt-arrow" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto" markerUnits="userSpaceOnUse">
                      <path d="M 0 0 L 8 3 L 0 6 z" fill={theme.palette.primary.main} />
                    </marker>
                    <marker id="gantt-arrow-critical" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto" markerUnits="userSpaceOnUse">
                      <path d="M 0 0 L 8 3 L 0 6 z" fill={theme.palette.error.main} />
                    </marker>
                  </defs>
                  {drawnEdges.map((edge) => (
                    <g key={edge.key}>
                      <path
                        d={edge.d}
                        fill="none"
                        stroke={edge.critical ? theme.palette.error.main : theme.palette.primary.main}
                        strokeWidth={edge.critical ? 3 : 2}
                        strokeDasharray={edge.critical ? undefined : '5 3'}
                        opacity={edge.critical ? 0.95 : 0.7}
                        markerEnd={edge.critical ? 'url(#gantt-arrow-critical)' : 'url(#gantt-arrow)'}
                      />
                      {onLinkDelete && (
                        <path
                          d={edge.d}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={12}
                          style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                          onClick={() => {
                            if (window.confirm(t('pmp_delete_dependency'))) {
                              onLinkDelete(edge.succKey, edge.predKey);
                            }
                          }}
                        >
                          <title>{`${edge.predKey} ? ${edge.succKey}`}</title>
                        </path>
                      )}
                    </g>
                  ))}
                  {linkPreview && linkFromItem && linkFromIdx >= 0 && (
                    <path
                      d={elbowPath(
                        pctOf(linkFromItem.finish || linkFromItem.start) * 10,
                        rowCenterY(linkFromIdx),
                        linkPreview.xPct * 10,
                        linkPreview.yContent
                      )}
                      fill="none"
                      stroke={theme.palette.primary.main}
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      markerEnd="url(#gantt-arrow)"
                    />
                  )}
                </svg>
              )}
            </Box>
          </Box>
        </Box>
      </Collapse>
    </Paper>
  );
};

export default Timeline;
