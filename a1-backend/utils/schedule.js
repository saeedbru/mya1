import { v4 as uuidv4 } from "uuid";

function defaultSchedule() {
  return {
    plannedStartDate: null,
    plannedFinishDate: null,
    milestones: [],
    tasks: [],
  };
}

// Ensure project's plannedFinishDate is >= latest activity finish; auto-correct if needed.
export function adjustProjectPlannedFinishToLatestActivity(
  project,
  allActivities
) {
  if (!project) return false;
  ensureSchedule(project);
  const sched = project.schedule;
  const acts = Array.isArray(allActivities) ? allActivities : [];
  const finishes = acts
    .map(
      (a) =>
        a.finishDate ||
        a.endDate ||
        (a.schedule &&
          (a.schedule.actualFinishDate || a.schedule.plannedFinishDate))
    )
    .filter(Boolean)
    .map((d) => new Date(d).getTime())
    .filter((t) => !isNaN(t));
  if (!finishes.length) return false;
  const maxE = Math.max(...finishes);
  const current = sched.plannedFinishDate
    ? new Date(sched.plannedFinishDate)
    : null;
  if (
    !current ||
    current.toString() === "Invalid Date" ||
    current.getTime() < maxE
  ) {
    sched.plannedFinishDate = new Date(maxE).toISOString().slice(0, 10);
    return true;
  }
  return false;
}

// Recompute milestone dates from assigned activities (forward-only push).
export function recomputeMilestoneDatesForProject(project, allActivities) {
  if (!project || !project.schedule) return project;
  ensureSchedule(project);
  const sched = project.schedule;
  const map =
    sched.activityMilestoneMap && typeof sched.activityMilestoneMap === "object"
      ? sched.activityMilestoneMap
      : {};
  const milestones = Array.isArray(sched.milestones) ? sched.milestones : [];
  if (!milestones.length || !map || Object.keys(map).length === 0)
    return project;
  const acts = Array.isArray(allActivities) ? allActivities : [];

  const latestMap = {}; // milestoneId -> latestTime (ms)
  for (const [activityKey, mapped] of Object.entries(map)) {
    if (mapped === null || mapped === undefined || mapped === "") continue;
    // Resolve milestone id: mapping may be milestone id or milestone index
    let milestoneId = null;
    if (typeof mapped === "number") {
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
      a.finishDate ||
      a.endDate ||
      (a.schedule &&
        (a.schedule.actualFinishDate || a.schedule.plannedFinishDate)) ||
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
    sched.tasks = (sched.milestones || [])
      .map(mapMilestoneToTask)
      .filter(Boolean);
  }
  return project;
}

export function mapTaskToMilestone(t) {
  if (!t || typeof t !== "object") return null;
  return {
    id: t.id || uuidv4(),
    name: t.name || "",
    wbsId: t.wbsId || null,
    plannedDate: t.endDate || t.startDate || null,
    actualDate: t.actualDate || null,
    status: t.status || "planned",
    critical: false,
    notes: t.notes || "",
    assignees: Array.isArray(t.assignees)
      ? t.assignees
          .filter((a) => typeof a === "string" && a.trim())
          .map((a) => a.trim())
      : [],
  };
}
export function mapMilestoneToTask(m) {
  if (!m || typeof m !== "object") return null;
  return {
    id: m.id || uuidv4(),
    name: m.name || "",
    wbsId: m.wbsId || null,
    startDate: m.plannedDate || null,
    endDate: m.plannedDate || null,
    actualDate: m.actualDate || null,
    status: m.status || "planned",
    notes: m.notes || "",
    // Preserve assignees if milestone previously came from a task
    assignees: Array.isArray(m.assignees)
      ? m.assignees
          .filter((a) => typeof a === "string" && a.trim())
          .map((a) => a.trim())
      : [],
  };
}

export function ensureSchedule(entity) {
  if (!entity) return entity;
  const incoming =
    entity.schedule && typeof entity.schedule === "object"
      ? entity.schedule
      : {};
  const schedule = { ...defaultSchedule(), ...incoming };

  const normTask = (it) => {
    if (!it || typeof it !== "object") return null;
    return {
      id: it.id || uuidv4(),
      name: it.name || "",
      wbsId: it.wbsId || null,
      startDate: it.startDate || null,
      endDate: it.endDate || it.plannedDate || null,
      actualDate: it.actualDate || null,
      status: it.status || "planned",
      notes: it.notes || "",
      assignees: Array.isArray(it.assignees)
        ? it.assignees
            .filter((a) => typeof a === "string" && a.trim())
            .map((a) => a.trim())
        : [],
    };
  };
  const normMilestone = (it) => {
    if (!it || typeof it !== "object") return null;
    return {
      id: it.id || uuidv4(),
      name: it.name || "",
      wbsId: it.wbsId || null,
      plannedDate: it.plannedDate || it.endDate || it.startDate || null,
      actualDate: it.actualDate || null,
      status: it.status || "planned",
      critical: false,
      notes: it.notes || "",
      assignees: Array.isArray(it.assignees)
        ? it.assignees
            .filter((a) => typeof a === "string" && a.trim())
            .map((a) => a.trim())
        : [],
    };
  };

  const hasMilestones =
    Array.isArray(schedule.milestones) && schedule.milestones.length > 0;
  const hasTasks = Array.isArray(schedule.tasks) && schedule.tasks.length > 0;
  if (hasTasks) {
    schedule.tasks = (schedule.tasks || []).map(normTask).filter(Boolean);
    schedule.milestones = schedule.tasks
      .map(mapTaskToMilestone)
      .filter(Boolean);
  } else if (hasMilestones) {
    schedule.milestones = (schedule.milestones || [])
      .map(normMilestone)
      .filter(Boolean);
    schedule.tasks = schedule.milestones
      .map(mapMilestoneToTask)
      .filter(Boolean);
  } else {
    schedule.milestones = [];
    schedule.tasks = [];
  }

  entity.schedule = schedule;
  return entity;
}

export function adjustActivityRootFinishFromTasks(activity) {
  if (!activity) return false;
  ensureSchedule(activity);
  const tasks = Array.isArray(activity.schedule?.tasks)
    ? activity.schedule.tasks
    : [];
  let maxTs = null;
  for (const t of tasks) {
    const ed = t && t.endDate ? new Date(t.endDate) : null;
    if (ed && ed.toString() !== "Invalid Date") {
      const ts = ed.getTime();
      if (maxTs === null || ts > maxTs) maxTs = ts;
    }
  }
  if (maxTs == null) return false;
  const curFinishRaw = activity.finishDate || activity.endDate;
  let curFinishTs = null;
  if (curFinishRaw) {
    const d = new Date(curFinishRaw);
    if (d.toString() !== "Invalid Date") curFinishTs = d.getTime();
  }
  let changed = false;
  if (curFinishTs == null || curFinishTs < maxTs) {
    const iso = new Date(maxTs).toISOString().slice(0, 10);
    activity.finishDate = iso;
    activity.endDate = iso;
    changed = true;
  }
  if (activity.schedule) {
    const pfRaw = activity.schedule.plannedFinishDate;
    let pfTs = null;
    if (pfRaw) {
      const d = new Date(pfRaw);
      if (d.toString() !== "Invalid Date") pfTs = d.getTime();
    }
    if (pfTs == null || pfTs < maxTs) {
      const iso = new Date(maxTs).toISOString().slice(0, 10);
      activity.schedule.plannedFinishDate = iso;
      changed = true;
    }
  }
  return changed;
}

export function adjustProjectPlannedStartToEarliestActivity(
  project,
  allActivities
) {
  try {
    if (!project) return false;
    const acts = Array.isArray(allActivities) ? allActivities : [];
    const valid = acts
      .map((a) => {
        const d = a && (a.startDate || a.planDate || a.plannedDate);
        if (!d) return null;
        const date = new Date(d);
        return date && date.toString() !== "Invalid Date"
          ? date.getTime()
          : null;
      })
      .filter((t) => t != null);
    if (!valid.length) return false;
    const earliestTs = Math.min(...valid);
    const curRaw = project?.schedule?.plannedStartDate || project?.startDate;
    let curTs = null;
    if (curRaw) {
      const d = new Date(curRaw);
      if (d.toString() !== "Invalid Date") curTs = d.getTime();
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
    console.error("adjustProjectPlannedStartToEarliestActivity failed", e);
    return false;
  }
}
