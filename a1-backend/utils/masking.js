// Shared masking utility for entities
// Masking Rules Table:
// Status       | Creator | Target | Admin | ACL Member | Others
// -------------|---------|--------|-------|------------|--------
// public       | ✓ View  | ✓ View | ✓ View| ✓ View     | ✓ View
// pending      | ✓ View  | ✓ View | ✓ View| ✗ Hidden   | ✗ Hidden
// private      | ✓ View  | ✓ View | ✓ View| ✓ View     | ✗ Hidden
// masked       | ✗ Hidden| ✓ View | ✓ View| ✗ Hidden   | ✗ Hidden
// rejected     | ✗ Hidden| ✗ Hidden| ✓ View| ✗ Hidden   | ✗ Hidden
import { getMaskingSettings } from "./settings.js";

/**
 * Normalize status/masking values to standard format
 */
function normalizeStatus(status) {
  const normalized = String(status || "public")
    .toLowerCase()
    .trim();

  // Handle legacy status mappings
  if (normalized === "accepted") return "public";
  if (normalized === "hidden") return "masked";

  // Valid statuses
  const validStatuses = ["public", "pending", "private", "masked", "rejected"];
  return validStatuses.includes(normalized) ? normalized : "public";
}

/**
 * Determine if the viewer can see the role assignment based on masking rules
 */
function canViewRole(assignment, viewerContext) {
  const {
    viewerUserId,
    viewerIsAdmin,
    creatorId,
    acl = { view: [], edit: [] },
  } = viewerContext;

  // Get status from assignment (either status or legacy masking field)
  // The status field takes precedence over masking for backward compatibility
  const rawStatus = assignment?.status || assignment?.masking;
  const status = normalizeStatus(rawStatus);
  const targetUserId = assignment?.targetUserId;

  // Authentication check (viewer must have valid userId):
  // Only authenticated users can view non-public roles
  const isAuthenticated = viewerUserId != null;

  // Permission checks
  const isCreator = creatorId && viewerUserId === creatorId;
  const isTarget = targetUserId && viewerUserId === targetUserId;
  const isInACL =
    acl.view?.includes(viewerUserId) || acl.edit?.includes(viewerUserId);

  // Apply access control rules based on status
  switch (status) {
    case "public":
      return true; // Everyone can view

    case "pending":
      // Only authenticated users with special permissions can view
      if (!isAuthenticated) return false;
      return isCreator || isTarget || viewerIsAdmin;

    case "private":
      // Only authenticated users with special permissions can view
      if (!isAuthenticated) return false;
      return isCreator || isTarget || viewerIsAdmin || isInACL;

    case "masked":
      // Only authenticated users with special permissions can view
      if (!isAuthenticated) return false;
      return isTarget || viewerIsAdmin; // Only target user & admin

    case "rejected":
      // Only authenticated users with special permissions can view
      if (!isAuthenticated) return false;
      return viewerIsAdmin; // Only admin

    default:
      return true; // Default: public
  }
}

/**
 * Get user display name from user ID
 */
function getUserDisplayName(userId, users) {
  if (!userId || !users || users.length === 0) {
    return null;
  }

  const user = users.find((u) => String(u?.id) === String(userId));
  if (!user) return null;

  // Priority: name > username > email
  return user.name || user.username || user.email || null;
}

/**
 * Find assignment by role name in entity
 */
function findAssignmentByRole(entity, roleName) {
  const assignments = entity?.assignments;
  if (!Array.isArray(assignments) || !roleName) {
    return null;
  }

  const roleNormalized = String(roleName).toLowerCase();
  return assignments.find(
    (a) => String(a?.role || "").toLowerCase() === roleNormalized
  );
}

/**
 * Apply masking rules to an entity
 */
export function applyMasking(
  entity,
  type,
  {
    viewerUserId = null,
    publicView = false,
    viewerIsAdmin = false,
    users = [],
  } = {}
) {
  if (!entity) return entity;

  // Get masking configuration settings
  const settings = getMaskingSettings();
  const enabled = settings?.enabled !== false;

  if (!enabled) {
    // If masking is disabled, just enrich with user names and return
    return enrichWithNames(entity, type, users);
  }

  // Create a copy of the entity to modify
  const result = { ...entity };

  // Get role configuration for this entity type
  const roleConfig = settings?.roleConfig || {};
  const roles = roleConfig[type] || [];

  // Create viewer context for permission checks
  const viewerContext = {
    viewerUserId,
    viewerIsAdmin,
    creatorId: entity.creatorId,
    acl: entity.acl || { view: [], edit: [] },
  };

  // Apply masking rules for each role
  for (const role of roles) {
    const assignment = findAssignmentByRole(entity, role);

    if (!assignment) {
      // No assignment found, treat as pending
      result[`${role}Masked`] = true;
      result[`${role}DisplayName`] = null;
      result[`${role}MaskingState`] = "pending";
      result[role] = null;
      continue;
    }

    const rawStatus = assignment.status || assignment.masking;
    const status = normalizeStatus(rawStatus);

    const canView = publicView
      ? status === "public"
      : canViewRole(assignment, viewerContext);

    if (canView) {
      // User can view this role
      const displayName = getUserDisplayName(assignment.targetUserId, users);
      result[`${role}DisplayName`] = displayName || "User";
      result[`${role}MaskingState`] = status;
      result[`${role}Masked`] = false;

      // Include targetUserId if available for internal use
      if (assignment.targetUserId) {
        result[role] = assignment.targetUserId;
      }
    } else {
      // Role is masked from this user
      result[`${role}Masked`] = true;
      result[`${role}MaskingState`] = status;

      // Set placeholder name based on status
      switch (status) {
        case "pending":
          result[`${role}DisplayName`] = "pending";
          break;
        case "rejected":
          result[`${role}DisplayName`] = "Rejected";
          break;
        default:
          result[`${role}DisplayName`] = "masked";
      }

      // Hide the actual user ID
      result[role] = null;
    }
  }

  return result;
}

/**
 * Enrich entity with user display names without applying masking (when masking is disabled)
 */
function enrichWithNames(entity, entityType, users) {
  const result = { ...entity };
  const settings = getMaskingSettings();
  const roleConfig = settings?.roleConfig || {};
  const roles = roleConfig[entityType] || [];

  for (const role of roles) {
    const assignment = findAssignmentByRole(entity, role);
    if (assignment?.targetUserId) {
      const displayName = getUserDisplayName(assignment.targetUserId, users);
      result[`${role}DisplayName`] = displayName || "User";
      result[`${role}MaskingState`] = "public";
    }
  }

  return result;
}
