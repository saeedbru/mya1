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
    (email && entity?.projectOwner?.email && entity.projectOwner.email === email)
  );
}

function canEditAssignment(user, entity) {
  return isAdmin(user) || isOwnerLike(user, entity);
}

function ensureAssignmentsArray(entity) {
  if (!Array.isArray(entity.assignments)) {
    entity.assignments = [];
  }
  return entity.assignments;
}

// POST /:collection/:id/assignments (add new assignment)
router.post(
  "/:collection/:id/assignments",
  authenticateToken,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { collection } = req.params;
      const { role, targetUserId, masking } = req.body || {};
      const user = req.user || {};

      console.log('[AssignmentsRoutes] POST /assignments called', {
        collection,
        id,
        role,
        targetUserId,
        masking,
        user: user.email
      });

      // Validate required fields
      if (!role || typeof role !== 'string' || role.trim() === "") {
        return res.status(400).json({ error: "Role must be a non-empty string" });
      }

      if (!targetUserId || typeof targetUserId !== 'string') {
        return res.status(400).json({ error: "targetUserId must be a non-empty string" });
      }

      // Get entity file path
      const entityConfig = ENTITIES[collection];
      if (!entityConfig) {
        return res.status(400).json({ error: "Invalid collection" });
      }

      const filePath = entityConfig.file();
      const raw = fs.readFileSync(filePath, "utf8");
      const entities = raw ? JSON.parse(raw) : [];
      
      // Find the entity
      const entity = entities.find(e => String(e.id) === String(id));
      if (!entity) {
        return res.status(404).json({ error: "Entity not found" });
      }

      // Check permissions
      if (!canEditAssignment(user, entity)) {
        return res.status(403).json({ error: "Forbidden" });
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
      fs.writeFileSync(filePath, JSON.stringify(entities, null, 2));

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

