import { apiFetch, withJson } from "../../utils/api";

export type RoleStatus = "pending" | "accepted" | "rejected" | "public" | "private" | "masked";

// Minimal API wrapper for role assignment status changes
export async function updateRoleStatus(assignmentId: string, nextStatus: RoleStatus, currentUserId?: string) {
  if (!assignmentId) throw new Error("assignmentId required");
  if (!nextStatus) throw new Error("nextStatus required");
  const res = await apiFetch(`/roles/${assignmentId}/status`, {
    method: "PATCH",
    ...withJson({ status: nextStatus, actorId: currentUserId }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Failed to update role status (${res.status})`);
  }
  return res.json();
}

export async function rejectRole(assignmentId: string, currentUserId?: string) {
  return updateRoleStatus(assignmentId, "rejected", currentUserId);
}

export async function acceptRole(assignmentId: string, currentUserId?: string) {
  return updateRoleStatus(assignmentId, "accepted", currentUserId);
}

export async function pendRole(assignmentId: string, currentUserId?: string) {
  return updateRoleStatus(assignmentId, "pending", currentUserId);
}
