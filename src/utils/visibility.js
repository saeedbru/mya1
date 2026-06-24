// Centralized visibility helpers: keep separate from role/assignment logic

export function normVisibility(v) {
  const x = String(v || "").toLowerCase();
  if (x === "public" || x === "private" || x === "hidden") return x;
  return "private";
}

// Only entity.visibility decides view permission in UI helpers here.
// Server-side auth still applies via API responses.
export function canViewEntity(entity, { isAdmin, viewerEmail } = {}) {
  const vis = normVisibility(entity?.visibility);
  if (vis === "public" || vis === "private") return true;
  if (vis === "hidden") {
    if (isAdmin) return true;
    const email = (viewerEmail || "").toLowerCase();
    // Minimal fallback checks: creator/owner emails may view hidden in UI.
    const ownerEmail = String(entity?.ownerEmail || "").toLowerCase();
    const creatorEmail = String(entity?.creatorEmail || "").toLowerCase();
    if (email && (email === ownerEmail || email === creatorEmail)) return true;
    return false;
  }
  return true;
}

export function canEditEntity(entity, { isAdmin, viewerEmail } = {}) {
  if (isAdmin) return true;
  const email = (viewerEmail || "").toLowerCase();
  const ownerEmail = String(entity?.ownerEmail || "").toLowerCase();
  const creatorEmail = String(entity?.creatorEmail || "").toLowerCase();
  return !!(email && (email === ownerEmail || email === creatorEmail));
}
