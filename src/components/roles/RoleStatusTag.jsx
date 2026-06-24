import React from "react";
import styles from "./roleBadges.module.css";

export function canViewFullInfo(currentUser, assignment, viewers = []) {
  if (!assignment) return false;

  const masking = String(assignment.masking || "").toLowerCase();

  // If user is not logged in (currentUser null or undefined):
  // Only public status allows viewing
  if (!currentUser) {
    return masking === 'public';
  }

  const role = String(currentUser.role || "").toLowerCase();
  const isAdmin = role === "admin" || String(currentUser.username || "").toLowerCase() === "admin";
  const myId = currentUser.id != null ? String(currentUser.id) : null;
  const myEmail = String(currentUser.email || "").toLowerCase();
  const toId = assignment.targetUserId != null ? String(assignment.targetUserId) : null;
  const toEmail = String(assignment.targetEmail || "").toLowerCase();
  const byId = assignment.assignedById != null ? String(assignment.assignedById) : null;
  const fromEmail = String(assignment.fromEmail || "").toLowerCase();

  const isSelf = (myId && myId === toId) || (myEmail && myEmail === toEmail);
  const isAssigner = (myId && myId === byId) || (myEmail && myEmail === fromEmail);

  switch (masking) {
    case 'public':
      return true;

    case 'private':
      if (isAdmin || isSelf) return true;
      return viewers.some(v =>
        (v.id && myId && String(v.id) === myId) ||
        (v.email && myEmail && String(v.email).toLowerCase() === myEmail)
      );

    case 'pending':
      return isAdmin || isSelf || isAssigner;

    case 'rejected':
      return isAdmin || isSelf;

    case 'masked':
      return isAdmin || isSelf;

    default:
      return isAdmin || isSelf || isAssigner;
  }
}

export function isPrivilegedViewer(currentUser, assignment) {
  if (!currentUser || !assignment) return false;
  const masking = String(assignment.masking || assignment.status || "").toLowerCase();
  if (masking === 'pending' || masking === 'rejected') {
    return canViewFullInfo(currentUser, assignment);
  }
  return false;
}

export default function RoleStatusTag({ assignment, currentUser, viewers = [] }) {
  if (!assignment) return null;
  const masking = String(assignment.masking || assignment.status || "").toLowerCase();

  if (masking !== "pending" && masking !== "rejected") return null;

  const canView = canViewFullInfo(currentUser, assignment, viewers);
  const assigneeName =
    assignment.assignedTo?.displayName ||
    assignment.assignedTo?.name ||
    assignment.assignedTo?.email ||
    assignment.assignedToName ||
    assignment.assignedToEmail ||
    assignment.targetDisplayName ||
    assignment.targetEmail ||
    null;
  const showName = canView && assigneeName;
  const labelBase = masking;
  const label = showName ? `${assigneeName} — ${labelBase}` : labelBase;
  const className = masking === "rejected" ? styles.rejectedPill : styles.pendingPill;
  return (
    <span className={className} aria-live="polite">
      <span className={styles.srOnly}>masking: </span>
      {label}
    </span>
  );
}
