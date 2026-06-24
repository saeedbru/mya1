import express from "express";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import authenticateToken from "../middleware/authenticate.js";
import {
  projectsFilePath,
  activitysFilePath,
  resourcesFilePath,
  usersFilePath,
} from "../utils/paths.js";
import { getMaskingSettings } from "../utils/settings.js";
import { readInbox, writeInbox, sendInboxEmail, syncProjectAssignmentMasking } from "../utils/inbox.js";

const router = express.Router({ mergeParams: true });

const ENTITIES = {
  projects: { file: () => projectsFilePath, type: "project" },
  activitys: { file: () => activitysFilePath, type: "activity" },
  resources: { file: () => resourcesFilePath, type: "resource" },
};

function isAdmin(user) {
  return (user?.role || "").toLowerCase() === "admin";
}

function isOwnerLike(user, entity) {
  const email = user?.email || null;
  return (
    (email && entity?.creatorEmail && entity.creatorEmail === email) ||
    (email && entity?.ownerEmail && entity.ownerEmail === email) ||
    (email && entity?.owner && entity.owner === email)
  );
}

function canEditAssignment(user, entity) {
  return isAdmin(user) || isOwnerLike(user, entity);
}

function ensureAssignmentsArray(entity) {
  if (!Array.isArray(entity.assignments)) entity.assignments = [];
  return entity.assignments;
}

function normStatus(s) {
  const v = (s || "").toLowerCase();
  if (v === "accepted") return "public";
  if (["pending", "rejected", "public", "private", "masked"].includes(v))
    return v;
  return undefined;
}

function findAssignmentIndex(assignments, role, targetUserId, targetEmail) {
  const rl = String(role || "").toLowerCase();
  const tu = targetUserId != null ? String(targetUserId) : undefined;
  const te =
    targetEmail != null ? String(targetEmail).toLowerCase() : undefined;
  // Prefer exact match on role + target (userId or email)
  const idx = assignments.findIndex((a) => {
    const aRole = String(a?.role || "").toLowerCase();
    if (aRole !== rl) return false;
    const aUid = a?.targetUserId != null ? String(a.targetUserId) : undefined;
    const aEmail =
      a?.targetEmail != null ? String(a.targetEmail).toLowerCase() : undefined;
    if (tu !== undefined && aUid !== undefined) return aUid === tu;
    if (te !== undefined && aEmail !== undefined) return aEmail === te;
    // If no target provided, or assignment lacks target info, treat role match as candidate
    if (tu === undefined && te === undefined) return true;
    return false;
  });
  return idx;
}

// GET /:collection/:id/assignments
router.get(
  "/:collection/:id/assignments",
  authenticateToken,
  async (req, res) => {
    try {
      const { collection, id } = req.params;
      if (!ENTITIES[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      const filePath = ENTITIES[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const entity = list.find((e) => e.id === id);
      if (!entity) return res.status(404).json({ error: "entity_not_found" });
      const assignments = Array.isArray(entity.assignments)
        ? entity.assignments
        : [];
      return res.json({ entityId: id, assignments });
    } catch (e) {
      console.error("GET assignments error", e);
      return res.status(500).json({ error: "internal_error" });
    }
  }
);

// PUT /:collection/:id/assignments (upsert by role)
router.put(
  "/:collection/:id/assignments",
  authenticateToken,
  async (req, res) => {
    try {
      const { collection, id } = req.params;
      const {
        role,
        targetUserId: bodyTargetUserId = null,
        targetEmail: bodyTargetEmail = null,
        masking = undefined,
      } = req.body || {};
      if (!ENTITIES[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      if (!role || typeof role !== "string")
        return res.status(400).json({ error: "role_required" });
      // Resolve target: allow callers to omit target and reuse existing assignment's target
      let targetUserId = bodyTargetUserId;
      let targetEmail = bodyTargetEmail;
      if (collection === "projects") {
        return res
          .status(405)
          .json({ error: "use_stakeholder_assignment_endpoints" });
      }
      const ns = masking === undefined ? undefined : normStatus(masking);
      if (masking !== undefined && !ns)
        return res.status(400).json({ error: "invalid_masking" });

      const filePath = ENTITIES[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      const entity = list[idx];
      if (!canEditAssignment(req.user, entity))
        return res.status(403).json({ error: "forbidden" });
      const arr = ensureAssignmentsArray(entity);
      if (!targetUserId && !targetEmail) {
        const roleLower = String(role || "").toLowerCase();
        const existing = arr.find(
          (a) => String(a?.role || "").toLowerCase() === roleLower
        );
        if (existing?.targetUserId || existing?.targetEmail) {
          targetUserId = existing.targetUserId || null;
          targetEmail = existing.targetEmail || null;
        } else {
          return res.status(400).json({ error: "target_required" });
        }
      }
      const aIdx = findAssignmentIndex(arr, role, targetUserId, targetEmail);
      const now = new Date().toISOString();
      let created = false;
      let prevAssignment = null;
      if (aIdx === -1) {
        // No exact match (role+target). To prevent duplicate assignments per role,
        // replace any existing assignment for the same role.
        const roleLower = String(role || "").toLowerCase();
        const existingRoleIdx = arr.findIndex(
          (a) => String(a?.role || "").toLowerCase() === roleLower
        );
        const assignment = {
          role: String(role),
          masking: ns || "pending",
          targetUserId: targetUserId || null,
          createdAt: now,
          updatedAt: now,
        };
        // Only add optional fields if they exist
        if (targetEmail) assignment.targetEmail = targetEmail;
        if (req.user?.id) assignment.assignedByUserId = req.user.id;
        if (req.user?.username || req.user?.email) {
          assignment.assignedByName = req.user.username || req.user.email;
        }
        if (existingRoleIdx !== -1) {
          prevAssignment = { ...arr[existingRoleIdx] };
          arr[existingRoleIdx] = assignment;
        } else {
          arr.push(assignment);
          created = true;
        }
      } else {
        const cur = arr[aIdx] || {};
        prevAssignment = { ...cur };
        arr[aIdx] = {
          ...cur,
          role: String(role),
          ...(ns ? { masking: ns } : {}),
          ...(targetUserId !== undefined && { targetUserId }),
          ...(targetEmail !== undefined && { targetEmail }),
          updatedAt: now,
        };
      }
      entity.assignments = arr;
      entity.updatedAt = now;
      list[idx] = entity;
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));

      // If we just CREATED a new assignment or reassigned to a different target,
      // enqueue an inbox item for target user (non-project entities)
      const newAssignment =
        arr[findAssignmentIndex(arr, role, targetUserId, targetEmail)];
      const targetChanged = prevAssignment
        ? String(prevAssignment.targetUserId || "") !==
            String(newAssignment?.targetUserId || "") ||
          String((prevAssignment.targetEmail || "").toLowerCase()) !==
            String((newAssignment?.targetEmail || "").toLowerCase())
        : false;
      const maskingChanged = prevAssignment
        ? String((prevAssignment.masking || "").toLowerCase()) !==
          String(((ns || prevAssignment.masking || "") + "").toLowerCase())
        : false;
      if (created || targetChanged || maskingChanged) {
        try {
          // Resolve target email if only targetUserId was provided
          let toEmail = newAssignment?.targetEmail || targetEmail || null;
          let toUid = newAssignment?.targetUserId || targetUserId || null;
          if (!toEmail && toUid != null) {
            try {
              const usersRaw = fs.readFileSync(usersFilePath, "utf8");
              const users = usersRaw ? JSON.parse(usersRaw) : [];
              const u = users.find((x) => String(x.id) === String(toUid));
              if (u && u.email) toEmail = u.email;
            } catch (_) {}
          }
          if (toEmail) {
            // Build message for inbox notification
            const entityName = entity.resourcename || entity.activityname || entity.name || "Item";
            const assignerName = req.user?.username || req.user?.email || "Someone";
            const message = `You were assigned as '${String(role)}' to ${ENTITIES[collection].type}: '${entityName}' by '${assignerName}'`;
            
            // Skip inbox notification for creator role (they created it themselves)
            if (String(role).toLowerCase() === "creator") {
            } else {
              const inboxItems = readInbox();
              const newItem = {
                id: uuidv4(),
                toEmail,
                toUserId: toUid || null, // Add toUserId for proper matching in syncEntity
                fromEmail: req.user?.email || null,
                fromUserId: req.user?.id || null,
                type: ENTITIES[collection].type, // "activity" | "resource"
                itemId: id,
                role: String(role),
                masking: ns || "pending", // Use same masking status as assignment
                message: message,
                createdAt: new Date().toISOString(),
              };
              inboxItems.push(newItem);
              writeInbox(inboxItems);
              // Best-effort email (non-blocking)
              try { sendInboxEmail(newItem); } catch (_) {}
            }
          }
        } catch (ie) {
          console.warn(
            "[assignments][inbox enqueue] failed",
            ie?.message || ie
          );
        }
      }

      const assignment =
        newAssignment ||
        arr[findAssignmentIndex(arr, role, targetUserId, targetEmail)];
      return res.status(created ? 201 : 200).json({ entityId: id, assignment });
    } catch (e) {
      console.error("PUT assignments upsert error", e);
      return res.status(500).json({ error: "internal_error" });
    }
  }
);

// PATCH /:collection/:id/assignments/:role/masking
router.patch(
  "/:collection/:id/assignments/:role/masking",
  authenticateToken,
  async (req, res) => {
    try {
      const { collection, id, role } = req.params;
      const { masking } = req.body || {};
      if (!ENTITIES[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      if (collection === "projects")
        return res
          .status(405)
          .json({ error: "use_stakeholder_assignment_endpoints" });
      const ns = normStatus(masking);
      if (!ns) return res.status(400).json({ error: "invalid_masking" });
      const filePath = ENTITIES[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      const entity = list[idx];
      if (!canEditAssignment(req.user, entity))
        return res.status(403).json({ error: "forbidden" });
      const arr = ensureAssignmentsArray(entity);
      // Update status for the current viewer's assignment of this role
      const aIdx = findAssignmentIndex(
        arr,
        role,
        req.user?.id,
        req.user?.email || undefined
      );
      if (aIdx === -1)
        return res.status(404).json({ error: "assignment_not_found" });
      const now = new Date().toISOString();
      arr[aIdx] = { ...arr[aIdx], masking: ns, updatedAt: now };
      entity.assignments = arr;
      entity.updatedAt = now;
      list[idx] = entity;
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));
      
      // Sync masking status to inbox for projects using new sync function
      if (collection === "projects") {
        try {
          // For projects, we need to find the stakeholder/team member ID
          const assignment = arr[aIdx];
          if (assignment && assignment.targetUserId) {
            // Find the member in team or stakeholders array
            let memberId = null;
            
            // Check team array
            if (Array.isArray(entity.team)) {
              const teamMember = entity.team.find(m => 
                m.userId === assignment.targetUserId && 
                m.role === role
              );
              if (teamMember) memberId = teamMember.id;
            }
            
            // Check stakeholders array
            if (!memberId && Array.isArray(entity.stakeholders)) {
              const stakeholder = entity.stakeholders.find(s => 
                s.userId === assignment.targetUserId && 
                s.role === role
              );
              if (stakeholder) memberId = stakeholder.id;
            }
            
            if (memberId) {
              const synced = syncProjectAssignmentMasking(id, memberId, ns);
              if (synced) {
                console.log(`[assignments] Synced masking for project ${id}, member ${memberId} to ${ns}`);
              }
            }
          }
        } catch (syncErr) {
          console.error("[assignments] Error syncing project assignment masking:", syncErr);
        }
      }
      // For other entity types, use existing inbox sync logic
      else {
        try {
          const inboxItems = readInbox();
          const entityType = ENTITIES[collection].type;
          const roleLower = String(role || "").toLowerCase();
          let updated = false;
          
          for (let i = 0; i < inboxItems.length; i++) {
            const item = inboxItems[i];
            if (
              String(item?.itemId) === String(id) &&
              item?.type === entityType &&
              String(item?.role || "").toLowerCase() === roleLower
            ) {
              inboxItems[i] = { ...item, masking: ns };
              updated = true;
            }
          }
          
          if (updated) {
            writeInbox(inboxItems);
          }
        } catch (ie) {
          console.warn("[assignments][inbox sync] failed", ie?.message || ie);
        }
      }
      
      return res.json({ entityId: id, assignment: arr[aIdx] });
    } catch (e) {
      console.error("PATCH assignment status error", e);
      return res.status(500).json({ error: "internal_error" });
    }
  }
);

// DELETE /:collection/:id/assignments/:role/:targetUserId
// DELETE /:collection/:id/assignments (with role in body)
router.delete(
  "/:collection/:id/assignments",
  authenticateToken,
  async (req, res) => {
    try {
      const { collection, id } = req.params;
      const { role } = req.body || {};
      
      if (!ENTITIES[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      
      if (!role || typeof role !== "string")
        return res.status(400).json({ error: "role_required" });
      
      if (collection === "projects")
        return res
          .status(405)
          .json({ error: "use_stakeholder_assignment_endpoints" });
      
      // Protect special roles from deletion
      const roleLower = String(role || "").toLowerCase();
      
      // For resources: provider role cannot be deleted (similar to coordinator in activities)
      if (collection === "resources" && roleLower === "provider") {
        return res.status(403).json({ 
          error: "provider_role_protected",
          message: "Provider role cannot be deleted. You can only change the assigned user." 
        });
      }
      
      // For activities: coordinator role cannot be deleted
      if (collection === "activitys" && roleLower === "coordinator") {
        return res.status(403).json({ 
          error: "coordinator_role_protected",
          message: "Coordinator role cannot be deleted. You can only change the assigned user." 
        });
      }
      
      const filePath = ENTITIES[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      
      const entity = list[idx];
      
      if (!canEditAssignment(req.user, entity))
        return res.status(403).json({ error: "forbidden" });
      
      const arr = ensureAssignmentsArray(entity);
      
      // Find and remove the assignment by role
      const initialLength = arr.length;
      entity.assignments = arr.filter(
        (a) => String(a?.role || "").toLowerCase() !== roleLower
      );
      
      if (entity.assignments.length === initialLength) {
        return res.status(404).json({ error: "assignment_not_found" });
      }
      
      entity.updatedAt = new Date().toISOString();
      list[idx] = entity;
      
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));
      
      // Remove related inbox items for this assignment
      try {
        const inboxItems = readInbox();
        const entityType = ENTITIES[collection].type; // "activity" | "resource"
        const filtered = inboxItems.filter(item => {
          // Keep items that don't match this entity+role combination
          return !(
            String(item?.itemId) === String(id) &&
            item?.type === entityType &&
            String(item?.role || "").toLowerCase() === roleLower
          );
        });
        if (filtered.length !== inboxItems.length) {
          writeInbox(filtered);
        }
      } catch (ie) {
        console.warn("[assignments][inbox cleanup] failed", ie?.message || ie);
      }
      
      return res.json({
        message: "Assignment deleted successfully",
        entityId: id,
      });
    } catch (e) {
      console.error("DELETE assignment error", e);
      return res.status(500).json({ error: "internal_error" });
    }
  }
);

// DELETE /:collection/:id/assignments/:role/:targetUserId (legacy endpoint)
router.delete(
  "/:collection/:id/assignments/:role/:targetUserId",
  authenticateToken,
  async (req, res) => {
    try {
      const { collection, id, role, targetUserId } = req.params;
      
      if (!ENTITIES[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      
      if (collection === "projects")
        return res
          .status(405)
          .json({ error: "use_stakeholder_assignment_endpoints" });
      
      // Protect special roles from deletion
      const roleLower = String(role || "").toLowerCase();
      
      // For resources: provider role cannot be deleted (similar to coordinator in activities)
      if (collection === "resources" && roleLower === "provider") {
        return res.status(403).json({ 
          error: "provider_role_protected",
          message: "provider role cannot be deleted. You can only change the assigned user." 
        });
      }
      
      // For activities: coordinator role cannot be deleted
      if (collection === "activitys" && roleLower === "coordinator") {
        return res.status(403).json({ 
          error: "coordinator_role_protected",
          message: "Coordinator role cannot be deleted. You can only change the assigned user." 
        });
      }
      
      const filePath = ENTITIES[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      
      const entity = list[idx];
      
      if (!canEditAssignment(req.user, entity))
        return res.status(403).json({ error: "forbidden" });
      
      const arr = ensureAssignmentsArray(entity);
      
      // Find and remove the assignment
      const initialLength = arr.length;
      entity.assignments = arr.filter(
        (a) => !(
          String(a?.role || "").toLowerCase() === roleLower &&
          String(a?.targetUserId || "") === String(targetUserId || "")
        )
      );
      
      if (entity.assignments.length === initialLength) {
        return res.status(404).json({ error: "assignment_not_found" });
      }
      
      entity.updatedAt = new Date().toISOString();
      list[idx] = entity;
      
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));
      
      return res.json({
        message: "Assignment deleted successfully",
        entityId: id,
      });

      // Validate required fields
      if (!role || !targetUserId) {
        return res.status(400).json({ error: "Role and targetUserId are required" });
      }

      // Get entity file path
      const entityConfig = ENTITIES[collection];
      if (!entityConfig) {
        return res.status(400).json({ error: "Invalid collection" });
      }

      const filePath = entityConfig.file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const entities = raw ? JSON.parse(raw) : [];

      // Find the entity
      const entity = entities.find(e => String(e.id) === String(id));
      if (!entity) {
        return res.status(404).json({ error: "Entity not found" });
      }

      // Initialize assignments array
      if (!Array.isArray(entity.assignments)) {
        entity.assignments = [];
      }

      // Check if assignment already exists
      const existingAssignment = entity.assignments.find(a => 
        String(a.role || "").toLowerCase() === String(role).toLowerCase() &&
        String(a.targetUserId) === String(targetUserId)
      );

      if (existingAssignment) {
        return res.status(400).json({ error: "Assignment already exists" });
      }

      // Add new assignment
      const newAssignment = {
        id: uuidv4(),
        role: role.trim(),
        targetUserId: targetUserId,
        masking: masking || "pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      entity.assignments.push(newAssignment);
      entity.updatedAt = new Date().toISOString();

      // Save to file
      await fs.promises.writeFile(filePath, JSON.stringify(entities, null, 2));

      // Send inbox notification
      // TODO: Add inbox notification logic here

      console.log('[AssignmentsRoutes] Assignment added successfully:', newAssignment);

      res.status(201).json({
        success: true,
        assignment: newAssignment,
        entity: {
          id: entity.id,
          assignments: entity.assignments
        }
      });

    } catch (error) {
      console.error('[AssignmentsRoutes] Error adding assignment:', error);
      res.status(500).json({ error: "Failed to add assignment" });
    }
  }
);

export default router;
