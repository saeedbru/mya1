import express from "express";
import authenticateToken from "../middleware/authenticate.js";
import { toggleLike, addComment } from "../utils/interactions.js";
import {
  projectsFilePath,
  activitysFilePath,
  postsFilePath,
  resourcesFilePath,
  usersFilePath,
  commentsFilePath,
  likesFilePath,
} from "../utils/paths.js";
import fs from "fs";

// Helper to load a collection by type
const getCollection = async (type) => {
  let file;
  switch (type) {
    case "project":
      file = projectsFilePath;
      break;
    case "activity":
      file = activitysFilePath;
      break;
    case "post":
      file = postsFilePath;
      break;
    case "resource":
      file = resourcesFilePath;
      break;
    default:
      throw new Error("unknown_type");
  }
  const raw = await fs.promises.readFile(file, "utf8");
  return raw ? JSON.parse(raw) : [];
};

// Check whether a user can interact (like/comment) with an entity that may be private/hidden
const canInteract = (type, entity, email) => {
  if (!entity) return false;
  const role = (r) => String(r || "").toLowerCase();
  const isAdmin = role(entity._viewerRole) === "admin"; // not set; we'll compute differently
  // Basic exceptions: creator/owner emails
  const isOwnerLike =
    (entity.creatorEmail && entity.creatorEmail === email) ||
    (entity.ownerEmail && entity.ownerEmail === email) ||
    (entity.owner && entity.owner === email);
  // Project owner stakeholder exception
  const isProjectOwnerStakeholder =
    type === "project" &&
    Array.isArray(entity.stakeholders) &&
    entity.stakeholders.some((s) => {
      const sRole = role(s?.role);
      const sEmail = s?.assignment?.targetEmail || s?.email;
      return sRole.includes("project owner") && sEmail === email;
    });
  // ACL view allows interaction when private
  const aclViewArr = Array.isArray(entity?.acl?.view)
    ? entity.acl.view.map((x) => String(x).toLowerCase())
    : [];
  const emailLc = String(email || "").toLowerCase();
  const inAclView = emailLc && aclViewArr.includes(emailLc);

  // Visibility rules
  const v = entity.visibility || "public";
  if (v === "hidden") {
    // Hidden is strictly non-existent except for admin/owner...
    return isOwnerLike || isProjectOwnerStakeholder; // admin handled upstream by role check if available
  }
  if (v === "private") {
    // Private treated as non-existent unless in allowed list
    return isOwnerLike || isProjectOwnerStakeholder || inAclView;
  }
  return true;
};

// Build a router for a specific type, mounted under its base (e.g., /projects)
export const makeInteractionsRouter = (type) => {
  const router = express.Router({ mergeParams: true });

  // POST /:id/like
  router.post("/:id/like", authenticateToken, async (req, res) => {
    try {
      const id = req.params.id;
      const userEmail = (req.user && req.user.email) || null;
      if (!userEmail) return res.status(401).json({ error: "unauthorized" });
      // Ensure entity exists
      const items = await getCollection(type);
      const exists = items.find((x) => String(x.id) === String(id));
      if (!exists) return res.status(404).json({ error: `${type}_not_found` });
      // Gate interactions on private/hidden
      const requesterRole = (req.user?.role || "").toLowerCase();
      const isAdmin = requesterRole === "admin";
      if (!isAdmin && !canInteract(type, exists, userEmail))
        return res.status(404).json({ error: `${type}_not_found` });
      toggleLike(type, id, userEmail);
      // Return enriched entity with updated likes and likedBy
      const { enrichWithInteractions } = await import(
        "../utils/interactions.js"
      );
      const enriched = enrichWithInteractions(exists, type);
      return res.json({ entity: enriched });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  });

  // POST /:id/comment
  router.post("/:id/comment", authenticateToken, async (req, res) => {
    try {
      const id = req.params.id;
      const { comment, parentId } = req.body || {};
      if (!comment || !String(comment).trim())
        return res.status(400).json({ message: "Empty comment" });
      const userEmail = (req.user && req.user.email) || null;
      if (!userEmail) return res.status(401).json({ error: "unauthorized" });
      // Ensure entity exists
      const items = await getCollection(type);
      const exists = items.find((x) => String(x.id) === String(id));
      if (!exists) return res.status(404).json({ error: `${type}_not_found` });
      // Gate interactions on private/hidden
      const requesterRole = (req.user?.role || "").toLowerCase();
      const isAdmin = requesterRole === "admin";
      if (!isAdmin && !canInteract(type, exists, userEmail))
        return res.status(404).json({ error: `${type}_not_found` });
      const trimmed = String(comment).trim();
      const pid = parentId == null || parentId === "" ? null : String(parentId);
      addComment(type, id, userEmail, trimmed, pid);

      // Return updated entity with interactions
      try {
        const { enrichWithInteractions } = await import(
          "../utils/interactions.js"
        );
        const enriched = enrichWithInteractions(exists, type);
        return res.json({
          message: "Comment added successfully!",
          entity: enriched,
        });
      } catch (enrichError) {
        console.error("Error enriching entity after comment:", enrichError);
        return res.json({ message: "Comment added successfully!" });
      }
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  });

  // POST /:id/share
  router.post("/:id/share", authenticateToken, async (req, res) => {
    try {
      const id = req.params.id;
      const userEmail = (req.user && req.user.email) || null;

      if (!userEmail) return res.status(401).json({ error: "unauthorized" });

      // Ensure entity exists
      const items = await getCollection(type);

      const exists = items.find((x) => String(x.id) === String(id));

      if (!exists) return res.status(404).json({ error: `${type}_not_found` });

      // Gate interactions on private/hidden
      const requesterRole = (req.user?.role || "").toLowerCase();
      const isAdmin = requesterRole === "admin";
      if (!isAdmin && !canInteract(type, exists, userEmail))
        return res.status(404).json({ error: `${type}_not_found` });

      // Record the share action (for analytics)
      const { recordShare } = await import("../utils/interactions.js");
      recordShare(type, id, userEmail);

      // Return enriched entity
      const { enrichWithInteractions } = await import(
        "../utils/interactions.js"
      );
      const enriched = enrichWithInteractions(exists, type);

      return res.json({ entity: enriched });
    } catch (e) {
      console.error(`Share error for ${type}:`, e);
      return res.status(500).json({ error: "server_error" });
    }
  });

  // POST /:id/share/internal - Share with specific users
  router.post("/:id/share/internal", authenticateToken, async (req, res) => {
    try {
      const id = req.params.id;
      const userEmail = (req.user && req.user.email) || null;
      const { userIds, message, entityUrl } = req.body;

      if (!userEmail) return res.status(401).json({ error: "unauthorized" });
      if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ error: "userIds_required" });
      }

      // Ensure entity exists
      const items = await getCollection(type);
      const exists = items.find((x) => String(x.id) === String(id));
      if (!exists) return res.status(404).json({ error: `${type}_not_found` });

      // Gate interactions on private/hidden
      const requesterRole = (req.user?.role || "").toLowerCase();
      const isAdmin = requesterRole === "admin";
      if (!isAdmin && !canInteract(type, exists, userEmail))
        return res.status(404).json({ error: `${type}_not_found` });

      // Get all users and shares to check for duplicates
      const { readJSON } = await import("../utils/interactions.js");
      const path = await import("path");
      const usersFilePath = path.default.join(process.cwd(), "data", "users.json");
      const sharesFilePath = path.default.join(process.cwd(), "data", "shares.json");
      const users = readJSON(usersFilePath);
      const allShares = readJSON(sharesFilePath);

      // Filter out users who have already received a share from this user for this entity
      const newUserEmails = [];
      for (const userId of userIds) {
        const targetUser = users.find(u => u.id === userId);
        if (!targetUser) continue;

        // Check if this user has already shared with this target user
        const alreadyShared = allShares.some(
          s => s.entityType === type && 
               s.entityId === id && 
               s.userEmail === userEmail &&
               s.targetUserEmail === targetUser.email
        );

        if (!alreadyShared) {
          newUserEmails.push(targetUser.email);
        }
      }

      // Record shares only for new users
      if (newUserEmails.length > 0) {
        const { recordShareToUsers } = await import("../utils/interactions.js");
        await recordShareToUsers(type, id, userEmail, newUserEmails, message, entityUrl);
      }

      // Return enriched entity
      const { enrichWithInteractions } = await import("../utils/interactions.js");
      const enriched = enrichWithInteractions(exists, type);

      return res.json({ 
        entity: enriched,
        sharedCount: newUserEmails.length,
        duplicateCount: userIds.length - newUserEmails.length
      });
    } catch (e) {
      console.error(`Internal share error for ${type}:`, e);
      return res.status(500).json({ error: "server_error" });
    }
  });

  return router;
};

export default makeInteractionsRouter;
