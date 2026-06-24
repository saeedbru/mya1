// Privacy helpers for role audience vs content ACL
// Role audience = all participants in the same content so they can see private/masked role names

const lc = (v) => (v == null ? "" : String(v).toLowerCase());

export function buildRoleAudience(entity, { parentProject } = {}) {
  const ids = new Set();
  const push = (v) => {
    if (v == null || v === "") return;
    ids.add(String(v));
    ids.add(lc(v)); // allow id/email/username matching
  };
  const addUserLike = (u) => {
    if (!u) return;
    push(u.id);
    push(u.userId);
    push(u.email);
    push(u.username);
  };

  // Common scalar refs
  ["ownerId", "sellerId", "producerId", "client", "creatorId"].forEach((k) =>
    push(entity?.[k])
  );

  // Include all assignments targets (any role, including Coordinator)
  if (Array.isArray(entity?.assignments)) {
    entity.assignments.forEach((a) => {
      push(a?.targetUserId);
      push(a?.targetEmail);
    });
  }

  // Stakeholders (projects and linked)
  const addStakeholders = (arr) => {
    (Array.isArray(arr) ? arr : []).forEach((s) => {
      push(s?.userId);
      push(s?.assignment?.targetUserId);
      push(s?.email);
      push(s?.assignment?.targetEmail || s?.targetEmail);
    });
  };
  addStakeholders(entity?.stakeholders);
  if (parentProject) addStakeholders(parentProject?.stakeholders);

  // Activities: include task assignees
  const tasks =
    entity?.schedule?.tasks && Array.isArray(entity.schedule?.tasks)
      ? entity.schedule.tasks
      : [];
  tasks.forEach((t) => {
    const arr = Array.isArray(t?.assignees) ? t.assignees : [];
    arr.forEach((ass) => {
      if (ass && typeof ass === "object") {
        addUserLike({
          id: ass.id,
          userId: ass.userId,
          email: ass.email,
          username: ass.username,
        });
      } else {
        push(ass);
      }
    });
  });

  return ids;
}

export function isViewerInRoleAudience(entity, viewer, opts = {}) {
  if (!viewer) return false;
  const aud = buildRoleAudience(entity, opts);
  const probes = [
    String(viewer.id),
    lc(viewer.id),
    lc(viewer.email),
    lc(viewer.username),
  ].filter(Boolean);
  return probes.some((p) => aud.has(p));
}
