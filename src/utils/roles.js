// Centralized role/assignment helpers: do not import or depend on visibility here.

export function normAssignStatus(s) {
  const v = String(s || "").toLowerCase();
  if (v === "accepted") return "public";
  const allowed = ["public", "private", "masked", "pending", "rejected"];
  return allowed.includes(v) ? v : "public";
}

export function stakeholderBelongsToUser(stakeholder, user) {
  if (!stakeholder || !user) return false;
  const meId = String(user?.id || "");
  const meEmail = String(user?.email || "").toLowerCase();
  const uid = String(stakeholder?.userId || "");
  const tUid = String(stakeholder?.assignment?.targetUserId || "");
  const email = String(stakeholder?.email || "").toLowerCase();
  const tEmail = String(
    stakeholder?.assignment?.targetEmail || stakeholder?.targetEmail || ""
  ).toLowerCase();
  return (
    (!!uid && uid === meId) ||
    (!!tUid && tUid === meId) ||
    (!!email && email === meEmail) ||
    (!!tEmail && tEmail === meEmail)
  );
}

// Collect current user's roles in a project with derived pending/rejected flags per role.
export function collectMyRoles(project, user) {
  const items = Array.isArray(project?.stakeholders)
    ? project.stakeholders
    : [];
  const acc = new Map(); // roleLc -> { role, pending, rejected }
  for (const s of items) {
    const role = String(s?.role || "").trim();
    if (!role) continue;
    if (!stakeholderBelongsToUser(s, user)) continue;
    const roleLc = role.toLowerCase();
    const st = normAssignStatus(s?.assignment?.status);
    const next = {
      role,
      pending: st === "pending",
      rejected: st === "rejected",
    };
    const prev = acc.get(roleLc);
    if (!prev) acc.set(roleLc, next);
    else
      acc.set(roleLc, {
        role,
        pending: prev.pending || next.pending,
        rejected: prev.rejected || next.rejected,
      });
  }
  return Array.from(acc.values());
}
