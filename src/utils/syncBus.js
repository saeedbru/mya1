// Simple localStorage-based event bus for cross-tab/page sync.
// Emits storage events when setting specific keys; listeners can update UI state immediately.

export const SYNC_KEYS = {
  ACTIVITY_SCHEDULE_UPDATED: "sync:activityScheduleUpdated", // payload: { activityId, projectId, plannedStartDate, plannedFinishDate }
  PROJECT_ACTIVITIES_SCHEDULE_BULK_UPDATED:
    "sync:projectActivitiesScheduleBulkUpdated", // payload: { projectId, updates: [{ activityId, plannedStartDate, plannedFinishDate }] }
  // New unified sync events
  ASSIGNMENT_CHANGED: "sync:assignmentChanged", // payload: { collection: 'activitys'|'materials'|'tools'|'projects', entityId, role?, status?, visibility?, targetUserId?, targetEmail? }
  INBOX_CHANGED: "sync:inboxChanged", // payload: { action: 'accept'|'reject'|'update'|'delete', itemId, type, item, entity: { collection, id }, assignmentPatch? }
};

export function publish(key, payload) {
  try {
    const envelope = { t: Date.now(), payload };
    // Intra-document broadcast (SPA components in same tab)
    try {
      window.dispatchEvent(new CustomEvent(key, { detail: envelope }));
    } catch (_) {}
    // Cross-tab broadcast
    localStorage.setItem(key, JSON.stringify(envelope));
  } catch (_) {
    // no-op
  }
}

export function subscribe(key, handler) {
  const onStorage = (e) => {
    if (e.key !== key || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue);
      handler(parsed?.payload, parsed?.t);
    } catch (_) {
      // ignore
    }
  };
  const onCustom = (e) => {
    if (!e || !e.detail) return;
    try {
      const { payload, t } = e.detail || {};
      handler(payload, t);
    } catch (_) {}
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(key, onCustom);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(key, onCustom);
  };
}
