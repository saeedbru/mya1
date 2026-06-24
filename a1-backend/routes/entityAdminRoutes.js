import express from "express";
import fs from "fs";
import authenticateToken from "../middleware/authenticate.js";
import {
  projectsFilePath,
  activitysFilePath,
  resourcesFilePath,
} from "../utils/paths.js";
import { readInbox, writeInbox } from "../utils/inbox.js";

const router = express.Router({ mergeParams: true });

// Allowed collections and their file paths
const VIS_ENTITY_CONFIG = {
  projects: { file: () => projectsFilePath, key: "project" },
  activitys: { file: () => activitysFilePath, key: "activity" },
  resources: { file: () => resourcesFilePath, key: "resource" },
};

// PATCH /:collection/:id/visibility
router.patch(
  "/:collection/:id/visibility",
  authenticateToken,
  async (req, res) => {
    try {
      const requester = req.user || {};
      const { collection, id } = req.params;
      const { visibility } = req.body || {};
      if (!VIS_ENTITY_CONFIG[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      if (!visibility || !["public", "private", "hidden"].includes(visibility))
        return res.status(400).json({ error: "invalid_visibility" });
      const filePath = VIS_ENTITY_CONFIG[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      const entity = list[idx];
      const requesterEmail = requester.email;
      const isOwnerLike =
        (entity.creatorEmail &&
          requesterEmail &&
          entity.creatorEmail === requesterEmail) ||
        (entity.ownerEmail &&
          requesterEmail &&
          entity.ownerEmail === requesterEmail) ||
        (entity.owner && requesterEmail && entity.owner === requesterEmail);
      const isAdmin =
        requester.role && requester.role.toLowerCase() === "admin";
      if (!isAdmin && !isOwnerLike)
        return res.status(403).json({ error: "forbidden_not_owner" });
      entity.visibility = visibility;
      entity.updatedAt = new Date().toISOString();
      list[idx] = entity;
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));
      res.json({ success: true, visibility, entity });
    } catch (e) {
      console.error("PATCH /:collection/:id/visibility error", e);
      res.status(500).json({ error: "internal_error" });
    }
  }
);

// PATCH /:collection/:id/assignment
router.patch(
  "/:collection/:id/assignment",
  authenticateToken,
  async (req, res) => {
    try {
      const requester = req.user || {};
      const { collection, id } = req.params;
      const { status } = req.body || {};
      if (!VIS_ENTITY_CONFIG[collection])
        return res.status(404).json({ error: "collection_not_supported" });
      if (status != null) {
        const allowedStatus = [
          "pending",
          "rejected",
          "public",
          "private",
          "masked",
          "accepted",
        ];
        if (!allowedStatus.includes(status)) {
          return res.status(400).json({ error: "invalid_status" });
        }
      }
      // no visibility control via assignment anymore
      const filePath = VIS_ENTITY_CONFIG[collection].file();
      const raw = await fs.promises.readFile(filePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((e) => e.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "entity_not_found" });
      const entity = list[idx];
      const requesterEmail = requester.email;
      const isOwnerLike =
        (entity.creatorEmail &&
          requesterEmail &&
          entity.creatorEmail === requesterEmail) ||
        (entity.ownerEmail &&
          requesterEmail &&
          entity.ownerEmail === requesterEmail) ||
        (entity.owner && requesterEmail && entity.owner === requesterEmail);
      const isAdmin =
        requester.role && requester.role.toLowerCase() === "admin";
      if (!isAdmin && !isOwnerLike)
        return res.status(403).json({ error: "forbidden_not_owner" });
      entity.assignment = entity.assignment || {};
      if (status != null) {
        // Map legacy 'accepted' to 'public' before persisting
        const normalized = status === "accepted" ? "public" : status;
        entity.assignment.masking = normalized;
      }
      // drop assignment.visibility persistence
      entity.updatedAt = new Date().toISOString();
      list[idx] = entity;
      await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));

      // Sync inbox item masking/status for this entity
      try {
        const items = readInbox();
        const typeMap = {
          projects: "project",
          activitys: "activity",
          resources: "resource",
        };
        const type = typeMap[collection];
        if (type) {
          let changed = false;
          for (const it of items) {
            if (it && it.type === type && String(it.itemId) === String(id)) {
              if (entity.assignment && entity.assignment.status) {
                const s = entity.assignment.status;
                it.masking = s;
                // Remove legacy status field
                delete it.status;
                changed = true;
              }
            }
          }
          if (changed) writeInbox(items);
        }
      } catch (ie) {
        console.error("Failed to sync inbox from assignment patch:", ie);
      }

      res.json({ success: true, assignment: entity.assignment, entity });
    } catch (e) {
      console.error("PATCH /:collection/:id/assignment error", e);
      res.status(500).json({ error: "internal_error" });
    }
  }
);

// PATCH /:collection/:id/acl
router.patch("/:collection/:id/acl", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { collection, id } = req.params;
    const { edit, delete: del, view } = req.body || {};
    if (!VIS_ENTITY_CONFIG[collection])
      return res.status(404).json({ error: "collection_not_supported" });
    const filePath = VIS_ENTITY_CONFIG[collection].file();
    const raw = await fs.promises.readFile(filePath, "utf8");
    const list = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((e) => e.id === id);
    if (idx === -1) return res.status(404).json({ error: "entity_not_found" });
    const entity = list[idx];
    const requesterEmail = requester.email;
    const isOwnerLike =
      (entity.creatorEmail && entity.creatorEmail === requesterEmail) ||
      (entity.ownerEmail && entity.ownerEmail === requesterEmail);
    const isAdmin = requester.role && requester.role.toLowerCase() === "admin";
    if (!isAdmin && !isOwnerLike)
      return res.status(403).json({ error: "forbidden_not_owner" });
    const sanitizeList = (arr) =>
      Array.isArray(arr)
        ? Array.from(
            new Set(
              arr
                .filter((x) => typeof x === "string" && x.includes("@"))
                .map((x) => x.trim().toLowerCase())
            )
          )
        : [];
    if (!entity.acl) entity.acl = { edit: [], delete: [], view: [] };
    if (entity.acl && entity.acl.view == null) entity.acl.view = [];
    const incoming = {
      edit: Array.isArray(edit) ? sanitizeList(edit) : null,
      view: Array.isArray(view) ? sanitizeList(view) : null,
      delete: Array.isArray(del) ? sanitizeList(del) : null,
    };
    // Apply provided lists first
    if (incoming.view !== null) entity.acl.view = incoming.view;
    if (incoming.edit !== null) entity.acl.edit = incoming.edit;
    if (incoming.delete !== null) entity.acl.delete = incoming.delete;
    // Enforce editors ??? viewers when entity is private
    const isPrivate = (entity.visibility || "").toLowerCase() === "private";
    if (isPrivate) {
      // Make sure every editor is also a viewer
      const vset = new Set((entity.acl.view || []).map((e) => String(e)));
      const es = Array.from(new Set(entity.acl.edit || []));
      es.forEach((e) => vset.add(String(e)));
      entity.acl.view = Array.from(vset);
      // If a viewer list was provided and removed some emails, drop editors not in view
      if (incoming.view !== null) {
        const allowed = new Set(entity.acl.view.map((e) => String(e)));
        entity.acl.edit = (entity.acl.edit || []).filter((e) =>
          allowed.has(String(e))
        );
      }
    }
    entity.updatedAt = new Date().toISOString();
    list[idx] = entity;
    await fs.promises.writeFile(filePath, JSON.stringify(list, null, 2));
    res.json({ success: true, acl: entity.acl });
  } catch (e) {
    console.error("PATCH /:collection/:id/acl error", e);
    res.status(500).json({ error: "internal_error" });
  }
});

export default router;
