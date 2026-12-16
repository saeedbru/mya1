import { v4 as uuidv4 } from 'uuid';

export interface Task {
  id: string;
  name: string;
  wbsId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  actualDate?: string | null;
  status: string;
  notes?: string;
  assignees?: string[];
}

export interface Milestone {
  id: string;
  name: string;
  wbsId?: string | null;
  plannedDate?: string | null;
  actualDate?: string | null;
  status: string;
  critical?: boolean;
  notes?: string;
  assignees?: string[];
}

export interface Schedule {
  plannedStartDate?: string | null;
  plannedFinishDate?: string | null;
  milestones?: Milestone[];
  tasks?: Task[];
  current?: Record<string, unknown>;
  baseline?: Record<string, unknown>;
  actuals?: Record<string, unknown>;
  lastUpdatedAt?: string;
  activityDateMap?: Record<string, unknown>;
  activityMilestoneMap?: Record<string, unknown>;
  baselineVersion?: number;
  percentComplete?: number;
  spi?: number | null;
  sv?: number | null;
  rootStartDate?: string | null;
  rootFinishDate?: string | null;
}

export interface Activity {
  id: string;
  projectID?: string;
  description?: Record<string, unknown> | string;
  visibility?: 'public' | 'private' | 'hidden';
  status?: string;
  planned_start_date?: string;
  planned_finish_date?: string;
  actual_start_date?: string;
  actual_finish_date?: string;
  parent_activity_id?: string;
  location_lat?: number;
  location_lng?: number;
  location_address?: string;
  cover_image_url?: string;
  createdAt: string;
  updatedAt: string;
  deleted_at?: string;
  start_date?: string;
  finish_date?: string;
  end_date?: string;
  date?: string;
  coordinator?: string;
  coordinator_id?: string;
  image_album?: (string | { url?: string })[];
  documents?: Record<string, unknown>[];
  acl?: { view?: string[]; edit?: string[]; delete?: string[] };
  assignments?: unknown[];
  schedule?: Schedule;
}

export interface Project {
  id: string;
  projectname?: string;
  schedule?: Schedule;
  startDate?: string;
  finishDate?: string;
  endDate?: string;
  plannedDate?: string;
}

function defaultSchedule(): Schedule {
  return {
    plannedStartDate: null,
    plannedFinishDate: null,
    milestones: [],
    tasks: [],
  };
}

export function ensureSchedule<T extends { schedule?: Schedule }>(entity: T): T {
  if (!entity) return entity;
  const incoming =
    entity.schedule && typeof entity.schedule === 'object'
      ? entity.schedule
      : {};
  const schedule: Schedule = { ...defaultSchedule(), ...incoming };

  const normTask = (it: Partial<Task & Milestone>): Task | null => {
    if (!it || typeof it !== 'object') return null;
    return {
      id: it.id || uuidv4(),
      name: it.name || '',
      wbsId: it.wbsId || null,
      startDate: it.startDate || null,
      endDate: it.endDate || it.plannedDate || null,
      actualDate: it.actualDate || null,
      status: it.status || 'planned',
      notes: it.notes || '',
      assignees: Array.isArray(it.assignees)
        ? it.assignees
            .filter((a: unknown) => typeof a === 'string' && a.trim())
            .map((a: string) => a.trim())
        : [],
    };
  };

  const normMilestone = (it: Partial<Task & Milestone>): Milestone | null => {
    if (!it || typeof it !== 'object') return null;
    return {
      id: it.id || uuidv4(),
      name: it.name || '',
      wbsId: it.wbsId || null,
      plannedDate: it.plannedDate || it.endDate || it.startDate || null,
      actualDate: it.actualDate || null,
      status: it.status || 'planned',
      critical: false,
      notes: it.notes || '',
      assignees: Array.isArray(it.assignees)
        ? it.assignees
            .filter((a: unknown) => typeof a === 'string' && a.trim())
            .map((a: string) => a.trim())
        : [],
    };
  };

  const hasMilestones =
    Array.isArray(schedule.milestones) && schedule.milestones.length > 0;
  const hasTasks = Array.isArray(schedule.tasks) && schedule.tasks.length > 0;

  if (hasMilestones) {
    schedule.milestones = (schedule.milestones || [])
      .map(normMilestone)
      .filter(Boolean) as Milestone[];
  } else {
    schedule.milestones = [];
  }

  if (hasTasks) {
    schedule.tasks = (schedule.tasks || []).map(normTask).filter(Boolean) as Task[];
  } else {
    schedule.tasks = [];
  }

  entity.schedule = schedule;
  return entity;
}

export function adjustActivityRootFinishFromTasks(activity: Activity): boolean {
  if (!activity) return false;
  ensureSchedule(activity);
  const tasks = Array.isArray(activity.schedule?.tasks)
    ? activity.schedule.tasks
    : [];
  let maxTs: number | null = null;
  for (const t of tasks) {
    const ed = t && t.endDate ? new Date(t.endDate) : null;
    if (ed && ed.toString() !== 'Invalid Date') {
      const ts = ed.getTime();
      if (maxTs === null || ts > maxTs) maxTs = ts;
    }
  }
  if (maxTs == null) return false;
  const curFinishRaw = activity.finish_date || activity.end_date;
  let curFinishTs: number | null = null;
  if (curFinishRaw) {
    const d = new Date(curFinishRaw);
    if (d.toString() !== 'Invalid Date') curFinishTs = d.getTime();
  }
  let changed = false;
  if (curFinishTs == null || curFinishTs < maxTs) {
    const iso = new Date(maxTs).toISOString().slice(0, 10);
    activity.finish_date = iso;
    activity.end_date = iso;
    changed = true;
  }
  if (activity.schedule) {
    const pfRaw = activity.schedule.plannedFinishDate;
    let pfTs: number | null = null;
    if (pfRaw) {
      const d = new Date(pfRaw);
      if (d.toString() !== 'Invalid Date') pfTs = d.getTime();
    }
    if (pfTs == null || pfTs < maxTs) {
      const iso = new Date(maxTs).toISOString().slice(0, 10);
      activity.schedule.plannedFinishDate = iso;
      changed = true;
    }
  }
  return changed;
}

export function adjustProjectPlannedFinishToLatestActivity(
  project: Project,
  allActivities: Activity[]
): boolean {
  if (!project) return false;
  ensureSchedule(project);
  const sched = project.schedule;
  const acts = Array.isArray(allActivities) ? allActivities : [];
  const finishes = acts
    .map(
      (a) =>
        a.finish_date ||
        a.end_date ||
        (a.schedule &&
          ((a.schedule.actuals && (a.schedule.actuals.finishDate as string)) || a.schedule.plannedFinishDate))
    )
    .filter(Boolean)
    .map((d) => new Date(d as string).getTime())
    .filter((t) => !isNaN(t));
  if (!finishes.length) return false;
  const maxE = Math.max(...finishes);
  const current = sched?.plannedFinishDate
    ? new Date(sched.plannedFinishDate)
    : null;
  if (
    !current ||
    current.toString() === 'Invalid Date' ||
    current.getTime() < maxE
  ) {
    if (sched) {
      sched.plannedFinishDate = new Date(maxE).toISOString().slice(0, 10);
    }
    return true;
  }
  return false;
}

export function adjustProjectPlannedStartToEarliestActivity(
  project: Project,
  allActivities: Activity[]
): boolean {
  try {
    if (!project) return false;
    const acts = Array.isArray(allActivities) ? allActivities : [];
    const valid = acts
      .map((a) => {
        const d = a && (a.start_date || a.planned_start_date);
        if (!d) return null;
        const date = new Date(d);
        return date && date.toString() !== 'Invalid Date'
          ? date.getTime()
          : null;
      })
      .filter((t) => t != null);
    if (!valid.length) return false;
    const earliestTs = Math.min(...valid);
    const curRaw = project?.schedule?.plannedStartDate || project?.startDate;
    let curTs: number | null = null;
    if (curRaw) {
      const d = new Date(curRaw);
      if (d.toString() !== 'Invalid Date') curTs = d.getTime();
    }
    if (curTs == null || curTs > earliestTs) {
      const iso = new Date(earliestTs).toISOString().slice(0, 10);
      if (!project.schedule) project.schedule = defaultSchedule();
      project.schedule.plannedStartDate = iso;
      project.startDate = project.startDate || iso;
      return true;
    }
    return false;
  } catch (e) {
    console.error('adjustProjectPlannedStartToEarliestActivity failed', e);
    return false;
  }
}

export function recomputeMilestoneDatesForProject(
  project: Project,
  allActivities: Activity[]
): Project {
  if (!project || !project.schedule) return project;
  ensureSchedule(project);
  const sched = project.schedule;
  const map =
    sched.activityMilestoneMap && typeof sched.activityMilestoneMap === 'object'
      ? sched.activityMilestoneMap
      : {};
  const milestones = Array.isArray(sched.milestones) ? sched.milestones : [];
  if (!milestones.length || !map || Object.keys(map).length === 0)
    return project;
  const acts = Array.isArray(allActivities) ? allActivities : [];

  const latestMap: Record<string, number> = {}; // milestoneId -> latestTime (ms)
  for (const [activityKey, mapped] of Object.entries(map)) {
    if (mapped === null || mapped === undefined || mapped === '') continue;
    // Resolve milestone id: mapping may be milestone id or milestone index
    let milestoneId: string | null = null;
    if (typeof mapped === 'number') {
      milestoneId = milestones[mapped] ? milestones[mapped].id : null;
    } else {
      const mappedStr = String(mapped);
      if (/^\d+$/.test(mappedStr)) {
        const idx = Number(mappedStr);
        milestoneId = milestones[idx] ? milestones[idx].id : null;
      } else {
        const mObj = milestones.find((m) => String(m.id) === mappedStr);
        milestoneId = mObj ? mObj.id : null;
      }
    }
    if (!milestoneId) continue;
    const a = acts.find((x) => String(x.id) === String(activityKey));
    if (!a) continue;
    const finishCandidate =
      a.finish_date ||
      a.end_date ||
      (a.schedule &&
        ((a.schedule.actuals && (a.schedule.actuals.finishDate as string)) || a.schedule.plannedFinishDate)) ||
      null;
    if (!finishCandidate) continue;
    const ts = new Date(finishCandidate).getTime();
    if (isNaN(ts)) continue;
    if (!latestMap[milestoneId] || ts > latestMap[milestoneId]) {
      latestMap[milestoneId] = ts;
    }
  }

  // Apply to milestones and mirror to tasks
  let changed = false;
  const nextMilestones = milestones.map((m) => {
    const latestTs = latestMap[m.id];
    if (!latestTs) return m;
    const requiredIso = new Date(latestTs).toISOString();
    if (!m.plannedDate) {
      changed = true;
      return { ...m, plannedDate: requiredIso };
    }
    const currentDay = (() => {
      try {
        return new Date(m.plannedDate).toISOString();
      } catch (_) {
        return null;
      }
    })();
    if (!currentDay) {
      changed = true;
      return { ...m, plannedDate: requiredIso };
    }
    if (new Date(m.plannedDate).getTime() < latestTs) {
      changed = true;
      return { ...m, plannedDate: requiredIso };
    }
    return m;
  });
  if (changed) {
    sched.milestones = nextMilestones;
  }
  return project;
}
