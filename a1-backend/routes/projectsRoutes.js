import express from "express";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import authenticateToken from "../middleware/authenticate.js";
import {
  usersFilePath,
  projectsFilePath,
  activitysFilePath,
  resourcesFilePath,
  UPLOADS_DIR,
} from "../utils/paths.js";
import { applyMasking } from "../utils/masking.js";
import {
  ensureSchedule,
  adjustProjectPlannedStartToEarliestActivity,
  adjustProjectPlannedFinishToLatestActivity,
  recomputeMilestoneDatesForProject,
  mapMilestoneToTask,
  mapTaskToMilestone,
} from "../utils/schedule.js";
import {
  enrichWithInteractions,
  toggleLike,
  addComment,
} from "../utils/interactions.js";
import {
  requireProjectEditPermission,
  requireProjectDeletePermission,
} from "../utils/permissions.js";
import {
  readInbox,
  writeInbox,
  sendInboxEmail,
  deleteInboxItemsByItemId,
} from "../utils/inbox.js";
import {
  createSmartActivityPost,
  analyzeEntityChanges,
} from "./postsRoutes.js";
import { writeFileLocked } from "../utils/fileLocking.js";
import { validateRequired, ValidationError } from "../utils/validation.js";

const router = express.Router(); // mounted at /projects
export const publicProjectsRouter = express.Router(); // mounted at /public/projects
const secretKey =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";

// Migration block removed after cleanup: no longer handling deprecated fields here.

// Helpers to handle separate stakeholders vs team while keeping API compatible
function combineStakeholders(project) {
  const a = Array.isArray(project?.stakeholders) ? project.stakeholders : [];
  const b = Array.isArray(project?.team) ? project.team : [];
  return [...a, ...b];
}

function splitStakeholdersArray(list) {
  const stakeholders = [];
  const team = [];
  (Array.isArray(list) ? list : []).forEach((s) => {
    if (!s) return;
    const rest = s;
    if ((rest.category || "").toLowerCase() === "team") team.push(rest);
    else stakeholders.push(rest);
  });
  return { stakeholders, team };
}

function findStakeholderContainer(project, stakeholderId) {
  if (Array.isArray(project?.stakeholders)) {
    const idx = project.stakeholders.findIndex((s) => s?.id === stakeholderId);
    if (idx !== -1) return { container: "stakeholders", index: idx };
  }
  if (Array.isArray(project?.team)) {
    const idx = project.team.findIndex((s) => s?.id === stakeholderId);
    if (idx !== -1) return { container: "team", index: idx };
  }
  return { container: null, index: -1 };
}

// Create project
router.post("/", async (req, res) => {
  const body = req.body || {};
  try {
    // Validate essential fields
    try {
      if (body.title) validateRequired(body.title, "title");
    } catch (err) {
      if (err instanceof ValidationError) {
        return res.status(400).json({ error: err.field, message: err.message });
      }
      throw err;
    }
    
    const newProject = body;
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    let users = usersData ? JSON.parse(usersData) : [];

    // Resolve creator from auth (if any)
    let creatorEmail = null;
    let creatorUser = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader && typeof authHeader === "string") {
        const token = authHeader.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, secretKey);
          creatorEmail = decoded?.email || null;
          creatorUser = creatorEmail
            ? users.find((u) => u.email === creatorEmail) || null
            : null;
        }
      }
    } catch (_) {}

    // Helper: find-or-create by email
    const ensureUserByEmail = async (email) => {
      if (!email || typeof email !== "string") return null;
      let u = users.find((x) => x.email === email);
      if (u) return u;
      u = { id: uuidv4(), username: "", password: "", email, role: "user" };
      users.push(u);
      await fs.promises.writeFile(
        usersFilePath,
        JSON.stringify(users, null, 2)
      );
      return u;
    };

    const projectsData = await fs.promises.readFile(projectsFilePath, "utf8");
    const projects = projectsData ? JSON.parse(projectsData) : [];

    // assign server-side id and standard fields
    newProject.id = newProject.id || uuidv4();
    newProject.createdAt = new Date().toISOString();

    // Remove client field if it exists
    delete newProject.client;
    ensureSchedule(newProject);

    // Split incoming union stakeholders into separate arrays if provided
    if (Array.isArray(newProject.stakeholders)) {
      const { stakeholders, team } = splitStakeholdersArray(
        newProject.stakeholders
      );
      newProject.stakeholders = stakeholders;
      newProject.team = team;
    } else {
      newProject.stakeholders = Array.isArray(newProject.stakeholders)
        ? newProject.stakeholders
        : [];
      newProject.team = Array.isArray(newProject.team) ? newProject.team : [];
    }

    // capture creator metadata
    if (creatorEmail) {
      if (creatorUser) newProject.creatorId = creatorUser.id;
      newProject.creatorEmail = creatorEmail;

      // Add creator as Project Owner in team if not already present
      const allStakeholders = combineStakeholders(newProject);
      const existingProjectOwner = allStakeholders.find(
        (s) =>
          String(s?.role || "")
            .toLowerCase()
            .includes("project") &&
          String(s?.role || "")
            .toLowerCase()
            .includes("owner")
      );

      if (!existingProjectOwner) {
        const { v4: uuidv4 } = await import("uuid");
        if (!Array.isArray(newProject.team)) {
          newProject.team = [];
        }
        newProject.team.push({
          id: uuidv4(),
          role: "Project Owner",
          userId: creatorUser.id,
          assignment: {
            targetUserId: creatorUser.id,
            masking: "pending",
          },
        });

        // Add inbox item for Project Owner assignment
        try {
          const inboxItems = readInbox();
          const newItem = {
            id: uuidv4(),
            type: "projectAssignment",
            itemId: newProject.id,
            stakeholderId: newProject.team[newProject.team.length - 1].id, // Last added team member
            role: "Project Owner",
            toEmail: creatorEmail,
            toUserId: creatorUser.id,
            fromEmail: null, // System generated
            fromUserId: null,
            masking: "pending",
            createdAt: new Date().toISOString(),
          };
          inboxItems.push(newItem);
          writeInbox(inboxItems);
          try {
            await sendInboxEmail(newItem);
          } catch (emailErr) {
            console.error("[projects] Failed to send inbox email to Project Owner:", emailErr);
          }
        } catch (e) {
          console.error("Failed to create Project Owner inbox item", e);
        }
      }
    }

    // Validate: ensure at most one Project Owner across team and stakeholders
    const allMembers = [
      ...(Array.isArray(newProject.team) ? newProject.team : []),
      ...(Array.isArray(newProject.stakeholders)
        ? newProject.stakeholders
        : []),
    ];
    const projectOwners = allMembers.filter(
      (m) => m && String(m.role || "").toLowerCase() === "project owner"
    );
    if (projectOwners.length > 1) {
      return res.status(400).json({
        error: "multiple_project_owners",
        message: "A project can have only one Project Owner",
      });
    }

    // Create inbox items for all team members sent from frontend
    if (Array.isArray(newProject.team)) {
      const { v4: uuidv4 } = await import("uuid");
      for (const member of newProject.team) {
        if (!member.id) member.id = uuidv4();

        // Create inbox item for each team member
        try {
          const targetUser = users.find((u) => u.id === member.userId);
          if (targetUser) {
            const inboxItems = readInbox();
            // Check if inbox item already exists for this stakeholder
            const exists = inboxItems.some(
              (item) =>
                item.type === "projectAssignment" &&
                item.itemId === newProject.id &&
                item.stakeholderId === member.id
            );

            if (!exists) {
              const newItem = {
                id: uuidv4(),
                type: "projectAssignment",
                itemId: newProject.id,
                stakeholderId: member.id,
                role: member.role || null,
                toEmail: targetUser.email,
                toUserId: targetUser.id,
                fromEmail: creatorEmail || null,
                fromUserId: creatorUser?.id || null,
                masking: member.assignment?.masking || "pending",
                createdAt: new Date().toISOString(),
              };
              inboxItems.push(newItem);
              writeInbox(inboxItems);
              try {
                await sendInboxEmail(newItem);
              } catch (emailErr) {
                console.error(`[projects] Failed to send inbox email to team member ${targetUser.email}:`, emailErr);
              }
            }
          }
        } catch (e) {
          console.error(
            `Failed to create inbox item for team member ${member.userId}`,
            e
          );
        }
      }
    }

    projects.push(newProject);
    await fs.promises.writeFile(
      projectsFilePath,
      JSON.stringify(projects, null, 2)
    );

    // Auto-create post for project creation
    try {
      const { createActivityPost } = await import("./postsRoutes.js");

      // Prefer authenticated creator, then explicit creatorId
      let userId = creatorUser?.id || newProject.creatorId || null;

      // Fallback: use Project Owner from team/stakeholders if available
      if (!userId) {
        const allMembers = [
          ...(Array.isArray(newProject.team) ? newProject.team : []),
          ...(Array.isArray(newProject.stakeholders) ? newProject.stakeholders : []),
        ];
        const owner = allMembers.find(
          (m) => m && String(m.role || "").toLowerCase() === "project owner"
        );
        if (owner?.userId) userId = owner.userId;
      }

      await createActivityPost("project_created", newProject, userId);
    } catch (e) {
      console.error("Failed to create activity post for project:", e);
    }

    // API compatibility: return union stakeholders field as well
    const respProject = {
      ...newProject,
      stakeholders: combineStakeholders(newProject),
    };
    return res
      .status(200)
      .json({ message: "Project added successfully!", project: respProject });
  } catch (e) {
    console.error("[projects][create] error", e);
    return res.status(500).json({ error: "Error processing the data" });
  }
});

// Public list: exclude hidden entirely
publicProjectsRouter.get("/", (req, res) => {
  fs.readFile(projectsFilePath, "utf8", (err, data) => {
    if (err)
      return res.status(500).json({ message: "Error reading projects file" });
    try {
      const usersData = fs.readFileSync(usersFilePath, "utf8");
      const users = usersData ? JSON.parse(usersData) : [];

      const projects = data ? JSON.parse(data) : [];
      const visible = projects.filter(
        (p) => !p.visibility || p.visibility === "public"
      );
      const masked = visible.map((p) =>
        applyMasking(p, "project", { publicView: true })
      );
      res.json(masked);
    } catch (e) {
      res.status(500).json({ message: "Error processing projects data" });
    }
  });
});

// Authenticated list with visibility filter + masking
router.get("/", authenticateToken, (req, res) => {
  fs.readFile(projectsFilePath, "utf8", (err, data) => {
    if (err)
      return res.status(500).json({ message: "Error reading projects file" });
    try {
      const usersData = fs.readFileSync(usersFilePath, "utf8");
      const users = usersData ? JSON.parse(usersData) : [];

      const projects = data ? JSON.parse(data) : [];
      const userId = req.user?.id;
      const isAdmin = (req.user?.role || "").toLowerCase() === "admin";
      const filtered = projects.filter((p) => {
        if (!p.visibility || p.visibility === "public") return true;
        if (p.visibility === "private" || p.visibility === "hidden") {
          if (isAdmin) return true;
          if (p.creatorId && p.creatorId === userId) return true;
          const union = combineStakeholders(p);
          if (
            union.some((s) => {
              const role = (s.role || "").toLowerCase();
              const assignedUserId = s?.userId || s?.assignment?.targetUserId;
              return (
                role.includes("project owner") && assignedUserId === userId
              );
            })
          )
            return true;
          // ACL viewers allowed when private
          const viewArr = Array.isArray(p?.acl?.view) ? p.acl.view : [];
          if (p.visibility === "private" && userId && viewArr.includes(userId))
            return true;
          return false;
        }
        return true;
      });
      const masked = filtered.map((p) => {
        const maskedP = applyMasking(p, "project", { viewerUserId: userId });
        return { ...maskedP, stakeholders: combineStakeholders(maskedP) };
      });
      res.json(masked);
    } catch (e) {
      res.status(500).json({ message: "Error processing projects data" });
    }
  });
});

// Get by id with masking and schedule self-heal
// Get by id with hidden gating (admin or creator/owner/Project Owner only)
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const raw = await fs.promises.readFile(projectsFilePath, "utf8");
    const projects = raw ? JSON.parse(raw) : [];
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1) return res.status(404).send("Project not found");
    const project = ensureSchedule(projects[idx]);
    // self-heal plannedStartDate using activities
    try {
      const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");
      const acts = actsRaw ? JSON.parse(actsRaw) : [];
      const actsForProject = acts.filter(
        (a) => String(a.projectID || a.projectId || a.projectid) === String(id)
      );
      const adjusted = adjustProjectPlannedStartToEarliestActivity(
        project,
        actsForProject
      );
      if (adjusted) {
        projects[idx] = project;
        await fs.promises.writeFile(
          projectsFilePath,
          JSON.stringify(projects, null, 2)
        );
      }
    } catch (_) {}
    // If private/hidden: restrict detail to admin or creator/owner (including Project Owner stakeholder)
    if (project.visibility === "private" || project.visibility === "hidden") {
      try {
        const authHeader = req.headers["authorization"];
        if (!authHeader) return res.status(404).send("Project not found");
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, secretKey);
        const viewerId = decoded?.id || null;
        // Resolve admin role
        let isAdmin = false;
        try {
          const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");
          const users = usersRaw ? JSON.parse(usersRaw) : [];
          const u = users.find((x) => x.id === viewerId);
          isAdmin = (u?.role || "").toLowerCase() === "admin";
        } catch (_) {}
        const allowed =
          isAdmin ||
          (project.creatorId && project.creatorId === viewerId) ||
          combineStakeholders(project).some((s) => {
            const role = (s.role || "").toLowerCase();
            const assignedUserId = s?.userId || s?.assignment?.targetUserId;
            return (
              role.includes("project owner") && assignedUserId === viewerId
            );
          }) ||
          (project.visibility === "private" &&
            Array.isArray(project?.acl?.view) &&
            viewerId &&
            project.acl.view.includes(viewerId));
        if (!allowed) return res.status(404).send("Project not found");
      } catch (_) {
        return res.status(404).send("Project not found");
      }
    }
    // masking
    let viewerId = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader) {
        const token = authHeader.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, secretKey);
          viewerId = decoded?.id || null;
        }
      }
    } catch (_) {}
    const usersData = fs.readFileSync(usersFilePath, "utf8");
    const users = usersData ? JSON.parse(usersData) : [];

    const masked = applyMasking(project, "project", { viewerUserId: viewerId });
    const withUnion = { ...masked, stakeholders: combineStakeholders(masked) };
    return res.json(enrichWithInteractions(withUnion, "project"));
  } catch (e) {
    console.error("Error reading projects file:", e);
    return res.status(500).json({ error: "Error processing the project data" });
  }
});

// Delete project (and unlink relationships)
router.delete(
  "/:id",
  authenticateToken,
  requireProjectDeletePermission(),
  async (req, res) => {
    const { id } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      let projects = raw ? JSON.parse(raw) : [];
      const exists = projects.some((p) => p.id === id);
      if (!exists)
        return res.status(404).json({ message: "Project not found" });
      projects = projects.filter((p) => p.id !== id);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      // Purge related inbox items
      try {
        deleteInboxItemsByItemId(id, "project");
        deleteInboxItemsByItemId(id, "projectStakeholder");
        deleteInboxItemsByItemId(id, "projectAssignment");

        // Also remove activityProjectLink items for this project
        const items = readInbox();
        const filtered = items.filter((it) => {
          if (!it) return false;
          if (
            it.type === "activityProjectLink" &&
            it.meta &&
            String(it.meta.projectId) === String(id)
          )
            return false;
          return true;
        });
        if (filtered.length !== items.length) writeInbox(filtered);
      } catch (ie) {
        console.warn("[inbox][purge on project delete] failed", ie);
      }
      // unlink in other collections
      try {
        const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");
        let acts = actsRaw ? JSON.parse(actsRaw) : [];
        let changed = false;
        acts = acts.map((a) => {
          const cur = a?.projectID ?? a?.projectId ?? a?.projectid;
          if (String(cur) === String(id)) {
            const next = { ...a, projectID: null };
            if (next.projectId !== undefined) next.projectId = null;
            if (next.projectid !== undefined) next.projectid = null;
            changed = true;
            return next;
          }
          return a;
        });
        if (changed)
          await fs.promises.writeFile(
            activitysFilePath,
            JSON.stringify(acts, null, 2)
          );
      } catch (e) {
        console.warn("[projects][delete] unlink activities:", e.message);
      }
      try {
        const matsRaw = await fs.promises.readFile(resourcesFilePath, "utf8");
        let mats = matsRaw ? JSON.parse(matsRaw) : [];
        let changed = false;
        mats = mats.map((m) => {
          if (String(m?.projectID) === String(id)) {
            changed = true;
            return { ...m, projectID: null };
          }
          return m;
        });
        if (changed)
          await fs.promises.writeFile(
            resourcesFilePath,
            JSON.stringify(mats, null, 2)
          );
      } catch (e) {
        console.warn("[projects][delete] unlink resources:", e.message);
      }
      
      return res.status(200).json({
        message: "Project deleted successfully!",
        unlinked: { activities: true, resources: true },
      });
    } catch (e) {
      console.error("[projects][delete] error", e);
      return res
        .status(500)
        .json({ error: "Error processing the project data" });
    }
  }
);

// Update project
router.put(
  "/:id",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const {
      projectname,
      coverimage,
      stakeholders,
      schedule: incomingSchedule,
      description: incomingDescription,
      projectDomain,
      address: incomingAddress,
      location: incomingLocation,
      structuredAddress: incomingStructuredAddress,
    } = req.body || {};

    try {
      const data = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = JSON.parse(data || "[]");
      const projectIndex = projects.findIndex((p) => p.id === id);
      if (projectIndex === -1)
        return res.status(404).json({ message: "Project not found" });

      // Store old data for change analysis
      const oldProject = JSON.parse(JSON.stringify(projects[projectIndex]));

      if (projectname) projects[projectIndex].projectname = projectname;
      if (coverimage === null) {
        try {
          const existing = projects[projectIndex].coverimage;
          if (existing && typeof existing === "string") {
            const fileName = existing.split("/").pop();
            const projectFolder = path.join(UPLOADS_DIR, "projects", id);
            if (fileName) {
              const filePath = path.join(projectFolder, fileName);
              if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            }
            if (fs.existsSync(projectFolder)) {
              const basePattern = `projectCoverImage_${id}_1`;
              for (const f of fs.readdirSync(projectFolder)) {
                if (f.startsWith(basePattern)) {
                  try {
                    fs.unlinkSync(path.join(projectFolder, f));
                  } catch (_) {}
                }
              }
            }
          }
        } catch (_) {}
        projects[projectIndex].coverimage = null;
      } else if (typeof coverimage === "string" && coverimage.trim()) {
        projects[projectIndex].coverimage = coverimage;
      }
      if (projectDomain !== undefined) {
        projects[projectIndex].projectDomain = String(projectDomain ?? "");
      }
      if (incomingAddress !== undefined) {
        projects[projectIndex].address = String(incomingAddress || "");
      }
      if (
        incomingLocation !== undefined &&
        typeof incomingLocation === "object"
      ) {
        const lat = Number(incomingLocation.lat);
        const lng = Number(incomingLocation.lng);
        projects[projectIndex].location = {
          lat: Number.isFinite(lat) ? lat : null,
          lng: Number.isFinite(lng) ? lng : null,
        };
      }
      if (incomingDescription && typeof incomingDescription === "object") {
        const allowedKeys = [
          "Objectives",
          "Scope",
          "Deliverables",
          "SuccessCriteria",
          "TimelineResources",
          "OtherInformation",
          "RisksAssumptions",
        ];
        const current = projects[projectIndex].description || {};
        const updated = { ...current };
        for (const k of allowedKeys) {
          if (k in incomingDescription)
            updated[k] = String(incomingDescription[k] ?? "");
        }
        if (updated.TimelineResources && !updated.RisksAssumptions) {
          updated.RisksAssumptions = updated.TimelineResources;
          delete updated.TimelineResources;
        }
        projects[projectIndex].description = updated;
      }

      // Persist structuredAddress if provided
      if (incomingStructuredAddress !== undefined) {
        const s =
          incomingStructuredAddress &&
          typeof incomingStructuredAddress === "object"
            ? incomingStructuredAddress
            : {};
        projects[projectIndex].structuredAddress = {
          country: String(s.country || ""),
          city: String(s.city || ""),
          addressLine: String(
            s.addressLine || projects[projectIndex].address || ""
          ),
        };
      }

      if (incomingSchedule && typeof incomingSchedule === "object") {
        const scheduleCopy = { ...incomingSchedule };
        if (Array.isArray(scheduleCopy.milestones)) {
          scheduleCopy.milestones = scheduleCopy.milestones.map((m) => ({
            ...m,
            name: m.name || m.title || "",
            plannedDate: m.plannedDate || m.endDate || m.date || null,
          }));
        }
        try {
          if (
            scheduleCopy.plannedStartDate != null &&
            scheduleCopy.plannedFinishDate != null
          ) {
            const ps = new Date(scheduleCopy.plannedStartDate);
            const pf = new Date(scheduleCopy.plannedFinishDate);
            if (
              ps.toString() !== "Invalid Date" &&
              pf.toString() !== "Invalid Date" &&
              ps.getTime() > pf.getTime()
            ) {
              return res
                .status(400)
                .json({ error: "planned_start_after_finish" });
            }
          }
          if (
            scheduleCopy.actuals &&
            scheduleCopy.actuals.startDate != null &&
            scheduleCopy.actuals.finishDate != null
          ) {
            const as = new Date(scheduleCopy.actuals.startDate);
            const af = new Date(scheduleCopy.actuals.finishDate);
            if (
              as.toString() !== "Invalid Date" &&
              af.toString() !== "Invalid Date" &&
              as.getTime() > af.getTime()
            ) {
              return res
                .status(400)
                .json({ error: "actual_start_after_finish" });
            }
          }
        } catch (_) {}

        try {
          if (
            scheduleCopy.plannedStartDate != null &&
            scheduleCopy.plannedFinishDate != null
          ) {
            const ps = new Date(scheduleCopy.plannedStartDate);
            const pf = new Date(scheduleCopy.plannedFinishDate);
            if (
              ps.toString() !== "Invalid Date" &&
              pf.toString() !== "Invalid Date"
            ) {
              const actsRaw = await fs.promises.readFile(
                activitysFilePath,
                "utf8"
              );
              const acts = actsRaw ? JSON.parse(actsRaw) : [];
              const actsForProject = acts.filter(
                (a) =>
                  String(a.projectID || a.projectId || a.projectid) ===
                  String(id)
              );
              if (actsForProject.length) {
                const starts = actsForProject
                  .map((a) => a.startDate || a.date || a.createdAt)
                  .filter(Boolean)
                  .map((d) => new Date(d).getTime());
                const ends = actsForProject
                  .map(
                    (a) =>
                      a.finishDate ||
                      a.endDate ||
                      a.startDate ||
                      a.date ||
                      a.createdAt
                  )
                  .filter(Boolean)
                  .map((d) => new Date(d).getTime());
                if (starts.length && ends.length) {
                  const minS = Math.min(...starts);
                  const maxE = Math.max(...ends);
                  if (ps.getTime() > minS || pf.getTime() < maxE) {
                    return res.status(400).json({
                      error: "planned_window_must_cover_activities",
                      minActivityStart: new Date(minS).toISOString(),
                      maxActivityEnd: new Date(maxE).toISOString(),
                    });
                  }
                }
              }
            }
          }
        } catch (_) {}
        try {
          if (scheduleCopy.plannedStartDate != null) {
            const ps = new Date(scheduleCopy.plannedStartDate);
            if (ps.toString() !== "Invalid Date") {
              const actsRaw = await fs.promises.readFile(
                activitysFilePath,
                "utf8"
              );
              const acts = actsRaw ? JSON.parse(actsRaw) : [];
              const actsForProject = acts.filter(
                (a) =>
                  String(a.projectID || a.projectId || a.projectid) ===
                  String(id)
              );
              if (actsForProject.length) {
                const starts = actsForProject
                  .map((a) => a.startDate || a.date || a.createdAt)
                  .filter(Boolean)
                  .map((d) => new Date(d).getTime())
                  .filter((t) => !isNaN(t));
                if (starts.length) {
                  const minS = Math.min(...starts);
                  if (ps.getTime() > minS) {
                    return res.status(400).json({
                      error: "planned_start_after_earliest_activity_start",
                      earliestActivityStart: new Date(minS).toISOString(),
                    });
                  }
                }
              }
            }
          }
        } catch (_) {}

        const currentSched =
          projects[projectIndex].schedule &&
          typeof projects[projectIndex].schedule === "object"
            ? projects[projectIndex].schedule
            : {};
        const clientProvidedMilestones = Array.isArray(scheduleCopy.milestones);
        if (clientProvidedMilestones && scheduleCopy.tasks)
          delete scheduleCopy.tasks;
        const merged = {
          ...currentSched,
          ...scheduleCopy,
          ...(scheduleCopy.current && {
            current: {
              ...(currentSched.current || {}),
              ...scheduleCopy.current,
            },
          }),
          ...(scheduleCopy.baseline && {
            baseline: {
              ...(currentSched.baseline || {}),
              ...scheduleCopy.baseline,
            },
          }),
          ...(scheduleCopy.actuals && {
            actuals: {
              ...(currentSched.actuals || {}),
              ...scheduleCopy.actuals,
            },
          }),
        };
        if (
          clientProvidedMilestones &&
          Array.isArray(merged.tasks) &&
          merged.tasks.length
        ) {
          merged.tasks = [];
        }
        let ensured = ensureSchedule({ schedule: merged }).schedule;
        if (clientProvidedMilestones) {
          ensured.tasks = (ensured.milestones || [])
            .map((m) => mapMilestoneToTask(m))
            .filter(Boolean);
        }
        ensured.lastUpdatedAt = new Date().toISOString();
        projects[projectIndex].schedule = ensured;

        try {
          const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");
          const acts = actsRaw ? JSON.parse(actsRaw) : [];
          const actsForProject = acts.filter(
            (a) =>
              String(a.projectID || a.projectId || a.projectid) === String(id)
          );
          recomputeMilestoneDatesForProject(
            projects[projectIndex],
            actsForProject
          );
          const adjusted = adjustProjectPlannedStartToEarliestActivity(
            projects[projectIndex],
            actsForProject
          );
          const adjustedFinish = adjustProjectPlannedFinishToLatestActivity(
            projects[projectIndex],
            actsForProject
          );
          if (adjusted || adjustedFinish) {
            // optional log
          }
        } catch (e) {
          console.error("recompute milestones failed", e);
        }
      }

      if (Array.isArray(stakeholders)) {
        const incoming = Array.isArray(stakeholders) ? stakeholders : [];
        const ownersInIncoming = incoming.filter(
          (s) => s && String(s.role || "").toLowerCase() === "project owner"
        );
        if (ownersInIncoming.length > 1) {
          return res.status(409).json({ error: "multiple_owners_not_allowed" });
        }
        for (const s of incoming) {
          if (!s) continue;
          const r = String(s.role || "").trim();
          if (r.toLowerCase() === "system") {
            return res
              .status(400)
              .json({ error: "system_role_not_assignable" });
          }
        }
        const split = splitStakeholdersArray(incoming);
        projects[projectIndex].stakeholders = split.stakeholders;
        projects[projectIndex].team = split.team;
      }

      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );

      // Analyze changes and create smart posts
      try {
        const changes = analyzeEntityChanges(
          oldProject,
          projects[projectIndex],
          "project"
        );
        const userId = req.user?.id || projects[projectIndex].creatorId;

        for (const change of changes) {
          await createSmartActivityPost(
            userId,
            "project",
            id,
            change.type,
            change.data,
            projects[projectIndex]
          );
        }
      } catch (postError) {
        console.error("Failed to create smart activity posts:", postError);
        // Don't fail the update if posting fails
      }

      return res.status(200).json({
        message: "Project updated successfully!",
        project: {
          ...projects[projectIndex],
          projectDomain: projects[projectIndex].projectDomain ?? "",
          stakeholders: combineStakeholders(projects[projectIndex]),
        },
      });
    } catch (e) {
      console.error("Error updating project:", e);
      return res
        .status(500)
        .json({ error: "Error processing the project data" });
    }
  }
);

// Explicitly remove project cover
router.delete(
  "/:id/cover",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "Project not found" });
      try {
        const existing = projects[idx].coverimage;
        if (existing && typeof existing === "string") {
          const fileName = existing.split("/").pop();
          const projectFolder = path.join(UPLOADS_DIR, "projects", id);
          if (fileName) {
            const filePath = path.join(projectFolder, fileName);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          }
          if (fs.existsSync(projectFolder)) {
            const basePattern = `projectCoverImage_${id}_1`;
            for (const f of fs.readdirSync(projectFolder)) {
              if (f.startsWith(basePattern)) {
                try {
                  fs.unlinkSync(path.join(projectFolder, f));
                } catch (_) {}
              }
            }
          }
        }
      } catch (_) {}
      projects[idx].coverimage = null;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true, project: projects[idx] });
    } catch (e) {
      return res
        .status(500)
        .json({ success: false, error: "Failed removing cover image" });
    }
  }
);

// Update only description
router.put(
  "/:id/description",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const incomingDescription = req.body?.description || req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "Project not found" });
      const allowedKeys = [
        "Objectives",
        "Scope",
        "Deliverables",
        "SuccessCriteria",
        "TimelineResources",
        "RisksAssumptions",
        "OtherInformation",
      ];
      const current = projects[idx].description || {};
      const updated = { ...current };
      for (const k of allowedKeys) {
        if (k in incomingDescription)
          updated[k] = String(incomingDescription[k] ?? "");
      }
      if (updated.TimelineResources && !updated.RisksAssumptions) {
        updated.RisksAssumptions = updated.TimelineResources;
        delete updated.TimelineResources;
      }
      projects[idx].description = updated;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ description: updated });
    } catch (e) {
      return res.status(500).json({ error: "failed_updating_description" });
    }
  }
);

// PMP schedule routes: GET/PUT and milestones/tasks CRUD
router.get("/:id/schedule", async (req, res) => {
  const { id } = req.params;
  try {
    const raw = await fs.promises.readFile(projectsFilePath, "utf8");
    const projects = raw ? JSON.parse(raw) : [];
    const project = projects.find((p) => p.id === id);
    if (!project) return res.status(404).json({ error: "project_not_found" });
    ensureSchedule(project);
    return res.json(project.schedule);
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

router.put(
  "/:id/schedule",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const {
      baselineVersion,
      plannedStartDate,
      plannedFinishDate,
      actualStartDate,
      actualFinishDate,
      percentComplete,
      scheduleStatus,
      spi,
      sv,
    } = req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const s = projects[idx].schedule;
      try {
        if (plannedStartDate != null && plannedFinishDate != null) {
          const ps = new Date(plannedStartDate);
          const pf = new Date(plannedFinishDate);
          if (
            ps.toString() !== "Invalid Date" &&
            pf.toString() !== "Invalid Date" &&
            ps.getTime() > pf.getTime()
          )
            return res
              .status(400)
              .json({ error: "planned_start_after_finish" });
        }
        if (actualStartDate != null && actualFinishDate != null) {
          const as = new Date(actualStartDate);
          const af = new Date(actualFinishDate);
          if (
            as.toString() !== "Invalid Date" &&
            af.toString() !== "Invalid Date" &&
            as.getTime() > af.getTime()
          )
            return res.status(400).json({ error: "actual_start_after_finish" });
        }
      } catch (_) {}
      try {
        if (plannedStartDate != null) {
          const ps = new Date(plannedStartDate);
          if (ps.toString() !== "Invalid Date") {
            const actsRaw = await fs.promises.readFile(
              activitysFilePath,
              "utf8"
            );
            const acts = actsRaw ? JSON.parse(actsRaw) : [];
            const actsForProject = acts.filter(
              (a) =>
                String(a.projectID || a.projectId || a.projectid) === String(id)
            );
            if (actsForProject.length) {
              const starts = actsForProject
                .map((a) => a.startDate || a.date || a.createdAt)
                .filter(Boolean)
                .map((d) => new Date(d).getTime())
                .filter((t) => !isNaN(t));
              if (starts.length) {
                const minS = Math.min(...starts);
                if (ps.getTime() > minS)
                  return res.status(400).json({
                    error: "planned_start_after_earliest_activity_start",
                    earliestActivityStart: new Date(minS).toISOString(),
                  });
              }
            }
          }
        }
      } catch (_) {}
      if (baselineVersion !== undefined)
        s.baselineVersion = String(baselineVersion);
      if (plannedStartDate !== undefined) s.plannedStartDate = plannedStartDate;
      if (plannedFinishDate !== undefined)
        s.plannedFinishDate = plannedFinishDate;
      if (actualStartDate !== undefined) s.actualStartDate = actualStartDate;
      if (actualFinishDate !== undefined) s.actualFinishDate = actualFinishDate;
      if (percentComplete !== undefined)
        s.percentComplete = Number(percentComplete) || 0;
      if (scheduleStatus !== undefined)
        s.scheduleStatus = String(scheduleStatus);
      if (spi !== undefined) s.spi = spi === null ? null : Number(spi);
      if (sv !== undefined) s.sv = sv === null ? null : Number(sv);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      try {
        const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");
        const acts = actsRaw ? JSON.parse(actsRaw) : [];
        const actsForProject = acts.filter(
          (a) =>
            String(a.projectID || a.projectId || a.projectid) === String(id)
        );
        const adjusted = adjustProjectPlannedStartToEarliestActivity(
          projects[idx],
          actsForProject
        );
        const adjustedFinish = adjustProjectPlannedFinishToLatestActivity(
          projects[idx],
          actsForProject
        );
        if (adjusted || adjustedFinish) {
          await fs.promises.writeFile(
            projectsFilePath,
            JSON.stringify(projects, null, 2)
          );
        }
      } catch (e) {}
      return res.json({ success: true, schedule: projects[idx].schedule });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

// Milestones CRUD
router.post(
  "/:id/schedule/milestones",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const { name, wbsId, plannedDate, actualDate, status, notes } =
      req.body || {};
    if (!name) return res.status(400).json({ error: "name_required" });
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const m = {
        id: uuidv4(),
        name: String(name),
        wbsId: wbsId ? String(wbsId) : null,
        plannedDate: plannedDate || null,
        actualDate: actualDate || null,
        status: status ? String(status) : "planned",
        notes: notes ? String(notes) : "",
      };
      projects[idx].schedule.milestones.push(m);
      projects[idx].schedule.tasks = (projects[idx].schedule.milestones || [])
        .map(mapMilestoneToTask)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true, milestone: m });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

router.put(
  "/:id/schedule/milestones/:mid",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id, mid } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const list = projects[idx].schedule.milestones;
      const mIdx = list.findIndex((m) => m.id === mid);
      if (mIdx === -1)
        return res.status(404).json({ error: "milestone_not_found" });
      list[mIdx] = { ...list[mIdx], ...(req.body || {}) };
      projects[idx].schedule.tasks = (projects[idx].schedule.milestones || [])
        .map(mapMilestoneToTask)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true, milestone: list[mIdx] });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

router.delete(
  "/:id/schedule/milestones/:mid",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id, mid } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const list = projects[idx].schedule.milestones || [];
      const next = list.filter((m) => m.id !== mid);
      projects[idx].schedule.milestones = next;
      projects[idx].schedule.tasks = next
        .map(mapMilestoneToTask)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

// Tasks CRUD
router.post(
  "/:id/schedule/tasks",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const {
      name,
      wbsId,
      startDate,
      endDate,
      plannedDate,
      actualDate,
      status,
      notes,
    } = req.body || {};
    if (!name) return res.status(400).json({ error: "name_required" });
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const t = {
        id: uuidv4(),
        name: String(name),
        wbsId: wbsId ? String(wbsId) : null,
        startDate: startDate || null,
        endDate: endDate || plannedDate || null,
        actualDate: actualDate || null,
        status: status ? String(status) : "planned",
        notes: notes ? String(notes) : "",
      };
      projects[idx].schedule.tasks.push(t);
      projects[idx].schedule.milestones = (projects[idx].schedule.tasks || [])
        .map(mapTaskToMilestone)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true, task: t });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

router.put(
  "/:id/schedule/tasks/:tid",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id, tid } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const list = projects[idx].schedule.tasks;
      const tIdx = list.findIndex((m) => m.id === tid);
      if (tIdx === -1) return res.status(404).json({ error: "task_not_found" });
      const up = req.body || {};
      if (up.plannedDate && !up.endDate) up.endDate = up.plannedDate;
      list[tIdx] = { ...list[tIdx], ...up };
      projects[idx].schedule.milestones = (projects[idx].schedule.tasks || [])
        .map(mapTaskToMilestone)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true, task: list[tIdx] });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

router.delete(
  "/:id/schedule/tasks/:tid",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id, tid } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const idx = projects.findIndex((p) => p.id === id);
      if (idx === -1)
        return res.status(404).json({ error: "project_not_found" });
      ensureSchedule(projects[idx]);
      const list = projects[idx].schedule.tasks || [];
      const next = list.filter((m) => m.id !== tid);
      projects[idx].schedule.tasks = next;
      projects[idx].schedule.milestones = next
        .map(mapTaskToMilestone)
        .filter(Boolean);
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ success: true });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

// Stakeholders CRUD bits (subset moved here): add/update/delete/notes/participation
router.post(
  "/:id/stakeholders",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const { name, role, category } = req.body || {};
    if (!name || !role)
      return res.status(400).json({ error: "name_and_role_required" });
    try {
      const projectsRaw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = projectsRaw ? JSON.parse(projectsRaw) : [];
      const pIdx = projects.findIndex((p) => p.id === id);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");
      let users = usersRaw ? JSON.parse(usersRaw) : [];
      // find or create by username/email
      let user = users.find(
        (u) =>
          (u.username &&
            u.username.toLowerCase() === String(name).toLowerCase()) ||
          (u.email && u.email.toLowerCase() === String(name).toLowerCase())
      );
      if (!user) {
        user = {
          id: uuidv4(),
          username: name,
          email: `${String(name)
            .replace(/\s+/g, "")
            .toLowerCase()}@placeholder.local`,
          role: "user",
          createdAt: new Date().toISOString(),
        };
        users.push(user);
        await fs.promises.writeFile(
          usersFilePath,
          JSON.stringify(users, null, 2)
        );
      }
      if (!Array.isArray(projects[pIdx].stakeholders))
        projects[pIdx].stakeholders = [];
      if (!Array.isArray(projects[pIdx].team)) projects[pIdx].team = [];
      const roleStr = String(role || "").trim();
      const roleLower = roleStr.toLowerCase();
      if (roleLower === "system")
        return res.status(400).json({ error: "system_role_not_assignable" });
      if (!roleStr)
        return res.status(400).json({ error: "invalid_stakeholder_role" });
      const existingList = combineStakeholders(projects[pIdx]);
      const ownerTaken = existingList.some(
        (s) => s.role && String(s.role).toLowerCase() === "project owner"
      );
      if (roleLower === "project owner" && ownerTaken)
        return res.status(409).json({ error: "owner_already_exists" });
      const hasSameRole = existingList.find(
        (s) => s.userId === user.id && String(s.role || "") === roleStr
      );
      if (hasSameRole)
        return res
          .status(200)
          .json({ stakeholder: hasSameRole, project: projects[pIdx] });
      let categoryNorm =
        String(category || "").toLowerCase() === "team"
          ? "team"
          : "stakeholder";
      const stakeholder = {
        id: uuidv4(),
        userId: user.id,
        name: user.username || user.email,
        role: roleStr,
        ...(categoryNorm ? { category: categoryNorm } : {}),
        assignment: {
          masking: "pending",
          targetUserId: user.id,
          createdAt: new Date().toISOString(),
        },
      };
      if (categoryNorm === "team") projects[pIdx].team.push(stakeholder);
      else projects[pIdx].stakeholders.push(stakeholder);
      // inbox for stakeholder (project role assignment announcement)
      try {
        const inboxItems = readInbox();
        const newItem = {
          id: uuidv4(),
          type: "projectAssignment",
          itemId: projects[pIdx].id,
          stakeholderId: stakeholder.id,
          role: stakeholder.role || null,
          toEmail: user.email,
          toUserId: user.id,
          fromEmail: req.user?.email || null,
          fromUserId: req.user?.id || null,
          masking: stakeholder?.assignment?.masking || "pending",
          createdAt: new Date().toISOString(),
        };
        inboxItems.push(newItem);
        writeInbox(inboxItems);
        try { sendInboxEmail(newItem); } catch (_) {}
      } catch (e) {
        console.error("enqueue stakeholder inbox", e);
      }
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      const respProject = {
        ...projects[pIdx],
        stakeholders: combineStakeholders(projects[pIdx]),
      };
      return res.status(201).json({ stakeholder, project: respProject });
    } catch (e) {
      return res.status(500).json({ error: "failed_to_add_stakeholder" });
    }
  }
);

router.patch(
  "/:projectId/stakeholders/:stakeholderId/participation",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { projectId, stakeholderId } = req.params;
    const { participationStart, participationEnd } = req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const pIdx = projects.findIndex((p) => p.id === projectId);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const project = projects[pIdx];
      project.stakeholders = Array.isArray(project.stakeholders)
        ? project.stakeholders
        : [];
      project.team = Array.isArray(project.team) ? project.team : [];
      const loc = findStakeholderContainer(project, stakeholderId);
      if (loc.index === -1)
        return res.status(404).json({ error: "stakeholder_not_found" });
      if (participationStart && participationEnd) {
        const sd = new Date(participationStart).getTime();
        const ed = new Date(participationEnd).getTime();
        if (!isNaN(sd) && !isNaN(ed) && ed < sd)
          return res.status(400).json({ error: "end_before_start" });
      }
      const cur =
        loc.container === "team"
          ? project.team[loc.index]
          : project.stakeholders[loc.index];
      const updated = {
        ...cur,
        participationStart: participationStart || cur.participationStart,
        participationEnd: participationEnd || cur.participationEnd,
        participationUpdatedAt: new Date().toISOString(),
      };
      if (loc.container === "team") project.team[loc.index] = updated;
      else project.stakeholders[loc.index] = updated;
      projects[pIdx] = project;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ stakeholder: updated, projectId });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

// PATCH /projects/:projectId/stakeholders/by-role/:role/user
// Change the user assigned to a stakeholder identified by role
router.patch(
  "/:projectId/stakeholders/by-role/:role/user",
  authenticateToken,
  async (req, res) => {
    const { projectId, role } = req.params;
    const { name } = req.body; // userId or email

    if (!name || typeof name !== "string") {
      return res.status(400).json({ error: "missing_user" });
    }

    try {
      const projects = JSON.parse(fs.readFileSync(projectsFilePath, "utf-8"));
      const project = projects.find((p) => p.id === projectId);
      if (!project) {
        return res.status(404).json({ error: "project_not_found" });
      }

      // Find stakeholder by role
      const all = combineStakeholders(project);
      const stakeholder = all.find(
        (s) => s.role && s.role.toLowerCase() === role.toLowerCase()
      );

      if (!stakeholder) {
        return res.status(404).json({ error: "stakeholder_not_found" });
      }

      // Validate permission: admin or current owner
      const currentUserId = req.user.id;
      const users = JSON.parse(await fs.promises.readFile(usersFilePath, "utf-8"));
      const currentUser = users.find((u) => u.id === currentUserId);
      const isAdmin = currentUser?.role === "Admin";
      const isCurrentOwner = stakeholder.userId === currentUserId;

      if (!isAdmin && !isCurrentOwner) {
        return res.status(403).json({ error: "forbidden" });
      }

      // Find target user
      const targetUser = users.find(
        (u) => u.id === name || u.email === name || u.username === name
      );
      if (!targetUser) {
        return res.status(404).json({ error: "user_not_found" });
      }

      // Update stakeholder user in the actual project data
      const stakeholderId = stakeholder.id;
      let updated = false;

      // Search in team array
      if (Array.isArray(project.team)) {
        const teamIdx = project.team.findIndex((t) => t.id === stakeholderId);
        if (teamIdx !== -1) {
          project.team[teamIdx].userId = targetUser.id;
          if (project.team[teamIdx].assignment) {
            project.team[teamIdx].assignment.targetUserId = targetUser.id;
            project.team[teamIdx].assignment.updatedAt =
              new Date().toISOString();
          }
          project.team[teamIdx].updatedAt = new Date().toISOString();
          updated = true;
        }
      }

      // Search in stakeholders array if not found in team
      if (!updated && Array.isArray(project.stakeholders)) {
        const shIdx = project.stakeholders.findIndex(
          (s) => s.id === stakeholderId
        );
        if (shIdx !== -1) {
          project.stakeholders[shIdx].userId = targetUser.id;
          if (project.stakeholders[shIdx].assignment) {
            project.stakeholders[shIdx].assignment.targetUserId = targetUser.id;
            project.stakeholders[shIdx].assignment.updatedAt =
              new Date().toISOString();
          }
          project.stakeholders[shIdx].updatedAt = new Date().toISOString();
          updated = true;
        }
      }

      if (!updated) {
        return res
          .status(404)
          .json({ error: "stakeholder_not_found_in_project" });
      }

      project.updatedAt = new Date().toISOString();

      await writeFileLocked(projectsFilePath, JSON.stringify(projects, null, 2));

      return res.json({
        stakeholder: updated
          ? project.team?.find((t) => t.id === stakeholderId) ||
            project.stakeholders?.find((s) => s.id === stakeholderId)
          : stakeholder,
        projectId,
      });
    } catch (e) {
      console.error("Error updating stakeholder user:", e);
      return res.status(500).json({ error: "server_error" });
    }
  }
);

router.patch(
  "/:projectId/stakeholders/:stakeholderId/notes",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { projectId, stakeholderId } = req.params;
    const {
      responsibilities = undefined,
      achievements = undefined,
      skillsTools = undefined,
    } = req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const pIdx = projects.findIndex((p) => p.id === projectId);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const project = projects[pIdx];
      project.stakeholders = Array.isArray(project.stakeholders)
        ? project.stakeholders
        : [];
      project.team = Array.isArray(project.team) ? project.team : [];
      const loc = findStakeholderContainer(project, stakeholderId);
      if (loc.index === -1)
        return res.status(404).json({ error: "stakeholder_not_found" });
      const current =
        loc.container === "team"
          ? project.team[loc.index]
          : project.stakeholders[loc.index];
      const updated = {
        ...current,
        ...(responsibilities !== undefined && {
          responsibilities: String(responsibilities || ""),
        }),
        ...(achievements !== undefined && {
          achievements: String(achievements || ""),
        }),
        ...(skillsTools !== undefined && {
          skillsTools: String(skillsTools || ""),
        }),
        notesUpdatedAt: new Date().toISOString(),
      };
      if (loc.container === "team") project.team[loc.index] = updated;
      else project.stakeholders[loc.index] = updated;
      projects[pIdx] = project;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );
      return res.json({ stakeholder: updated, projectId });
    } catch (e) {
      return res.status(500).json({ error: "server_error" });
    }
  }
);

// Update stakeholder assignment (status only)
router.patch(
  "/:projectId/stakeholders/:stakeholderId/assignment",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { projectId, stakeholderId } = req.params;
    const { status } = req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const pIdx = list.findIndex((p) => p.id === projectId);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const project = list[pIdx];
      project.stakeholders = Array.isArray(project.stakeholders)
        ? project.stakeholders
        : [];
      project.team = Array.isArray(project.team) ? project.team : [];
      const loc = findStakeholderContainer(project, stakeholderId);
      if (loc.index === -1)
        return res.status(404).json({ error: "stakeholder_not_found" });
      const allowedStatus = [
        "pending",
        "rejected",
        "public",
        "private",
        "masked",
        "accepted",
      ];
      if (status != null && !allowedStatus.includes(String(status))) {
        return res.status(400).json({ error: "invalid_status" });
      }
      // no visibility control at stakeholder assignment level
      const sh =
        loc.container === "team"
          ? project.team[loc.index] || {}
          : project.stakeholders[loc.index] || {};
      sh.assignment = sh.assignment || {};
      if (status != null) {
        const normalized = status === "accepted" ? "public" : String(status);
        sh.assignment.masking = normalized;
      }
      // do not persist assignment.visibility anymore
      sh.assignment.updatedAt = new Date().toISOString();
      if (loc.container === "team") project.team[loc.index] = sh;
      else project.stakeholders[loc.index] = sh;
      list[pIdx] = project;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(list, null, 2)
      );

      // Sync matching inbox item for this stakeholder
      try {
        const items = readInbox();
        let changed = false;
        const s = sh?.assignment?.status;
        for (const it of items) {
          if (
            it &&
            (it.type === "projectStakeholder" ||
              it.type === "projectAssignment") &&
            String(it.itemId) === String(projectId) &&
            String(it.stakeholderId) === String(stakeholderId)
          ) {
            if (s) {
              it.masking = s; // mirror masking to assignment status
              // Remove legacy status field
              delete it.status;
              changed = true;
            }
          }
        }
        if (changed) writeInbox(items);
      } catch (ie) {
        console.error(
          "Failed to sync stakeholder inbox from assignment patch:",
          ie
        );
      }
      return res.json({ stakeholder: sh, projectId });
    } catch (e) {
      return res
        .status(500)
        .json({ error: "failed_to_update_stakeholder_assignment" });
    }
  }
);

router.patch(
  "/:projectId/stakeholders/:stakeholderId/role",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { projectId, stakeholderId } = req.params;
    const { role } = req.body || {};
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const pIdx = list.findIndex((p) => p.id === projectId);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const project = list[pIdx];
      project.stakeholders = Array.isArray(project.stakeholders)
        ? project.stakeholders
        : [];
      project.team = Array.isArray(project.team) ? project.team : [];
      const loc = findStakeholderContainer(project, stakeholderId);
      if (loc.index === -1)
        return res.status(404).json({ error: "stakeholder_not_found" });
      const roleStr = String(role || "").trim();
      const roleLower = roleStr.toLowerCase();
      if (roleLower === "system")
        return res.status(400).json({ error: "system_role_not_assignable" });
      if (!roleStr)
        return res.status(400).json({ error: "invalid_stakeholder_role" });

      // Check permissions for editing Project Owner role
      const current =
        loc.container === "team"
          ? project.team[loc.index]
          : project.stakeholders[loc.index];
      const currentRoleLower = String(current?.role || "").toLowerCase();
      const requester = req.user || {};
      const requesterIsAdmin =
        String(requester.role || "").toLowerCase() === "admin";

      if (currentRoleLower === "project owner") {
        const requesterIsCurrentOwner =
          (requester.id != null &&
            String(requester.id) === String(current.userId)) ||
          (requester.email &&
            String(requester.email).toLowerCase() ===
              String(
                current.email || current.assignment?.targetEmail || ""
              ).toLowerCase());

        if (!requesterIsAdmin && !requesterIsCurrentOwner) {
          return res
            .status(403)
            .json({ error: "cannot_edit_project_owner_role" });
        }
      }

      const union = combineStakeholders(project);
      const curId =
        loc.container === "team"
          ? project.team[loc.index]?.id
          : project.stakeholders[loc.index]?.id;
      const ownerTaken = union.some(
        (s) =>
          s.id !== curId &&
          String(s.role || "").toLowerCase() === "project owner"
      );
      if (roleLower === "project owner" && ownerTaken)
        return res.status(409).json({ error: "owner_already_exists" });
      const curUserId =
        (loc.container === "team"
          ? project.team[loc.index]
          : project.stakeholders[loc.index]
        )?.userId || null;
      if (
        curUserId &&
        union.some(
          (s) =>
            s.id !== curId &&
            s.userId === curUserId &&
            String(s.role || "") === roleStr
        )
      ) {
        return res.status(409).json({ error: "duplicate_role_for_user" });
      }
      const target =
        loc.container === "team"
          ? project.team[loc.index]
          : project.stakeholders[loc.index];
      target.role = roleStr;
      target.updatedAt = new Date().toISOString();
      list[pIdx] = project;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(list, null, 2)
      );
      // Enqueue assignment announcement for role update
      try {
        const sRowNow = target;
        let toEmail = sRowNow?.assignment?.targetEmail || null;
        if (!toEmail && sRowNow?.userId) {
          try {
            const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");
            const users = usersRaw ? JSON.parse(usersRaw) : [];
            const u = users.find(
              (x) => String(x.id) === String(sRowNow.userId)
            );
            if (u && u.email) toEmail = u.email;
          } catch (_) {}
        }
        if (toEmail) {
          const items = readInbox();
          const newItem = {
            id: uuidv4(),
            type: "projectAssignment",
            itemId: projectId,
            stakeholderId: sRowNow.id,
            role: sRowNow.role || null,
            toEmail,
            fromEmail: req.user?.email || null,
            fromUserId: req.user?.id || null,
            masking: sRowNow.assignment?.masking || "pending",
            createdAt: new Date().toISOString(),
          };
          items.push(newItem);
          writeInbox(items);
          try { sendInboxEmail(newItem); } catch (_) {}
        }
      } catch (_) {}
      return res.json({ stakeholder: target, projectId });
    } catch (e) {
      return res
        .status(500)
        .json({ error: "failed_to_update_stakeholder_role" });
    }
  }
);

router.delete(
  "/:projectId/stakeholders/:stakeholderId",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { projectId, stakeholderId } = req.params;
    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const list = raw ? JSON.parse(raw) : [];
      const pIdx = list.findIndex((p) => p.id === projectId);
      if (pIdx === -1)
        return res.status(404).json({ error: "project_not_found" });
      const project = list[pIdx];
      project.stakeholders = Array.isArray(project.stakeholders)
        ? project.stakeholders
        : [];
      project.team = Array.isArray(project.team) ? project.team : [];
      const loc = findStakeholderContainer(project, stakeholderId);
      if (loc.index === -1)
        return res.status(404).json({ error: "stakeholder_not_found" });
      if (loc.container === "team")
        project.team = project.team.filter((s) => s.id !== stakeholderId);
      else
        project.stakeholders = project.stakeholders.filter(
          (s) => s.id !== stakeholderId
        );
      list[pIdx] = project;
      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(list, null, 2)
      );
      return res.json({ success: true });
    } catch (e) {
      return res.status(500).json({ error: "failed_to_delete_stakeholder" });
    }
  }
);

// Project images/documents deletion
router.delete("/:id/images", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { imagePaths } = req.body || {};
  try {
    const data = await fs.promises.readFile(projectsFilePath, "utf8");
    const projects = JSON.parse(data || "[]");
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1)
      return res.status(404).json({ message: "Project not found" });
    const before = projects[idx].imageAlbum || [];
    const keep = [];
    for (const entry of before) {
      let filePathStr = null;
      if (typeof entry === "object" && entry !== null)
        filePathStr = entry.file || null;
      else if (typeof entry === "string") filePathStr = entry;
      if (
        filePathStr &&
        Array.isArray(imagePaths) &&
        imagePaths.includes(filePathStr)
      ) {
        try {
          const rel = filePathStr.replace(/^\/?uploads\//, "");
          const full = path.join(UPLOADS_DIR, rel);
          if (fs.existsSync(full)) await fs.promises.unlink(full);
        } catch (_) {}
        continue;
      }
      keep.push(entry);
    }
    projects[idx].imageAlbum = keep;
    await fs.promises.writeFile(
      projectsFilePath,
      JSON.stringify(projects, null, 2)
    );
    return res
      .status(200)
      .json({ message: "Images deleted successfully!", removed: imagePaths });
  } catch (e) {
    return res.status(500).json({ error: "Error processing the request" });
  }
});

router.delete("/:id/documents", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { docPaths } = req.body || {};
  try {
    const data = await fs.promises.readFile(projectsFilePath, "utf8");
    const projects = JSON.parse(data || "[]");
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1)
      return res.status(404).json({ message: "Project not found" });
    const current = projects[idx].documents || [];
    const toRemove = new Set(Array.isArray(docPaths) ? docPaths : []);
    projects[idx].documents = current.filter((d) => {
      const p = typeof d === "string" ? d : d.file;
      return !toRemove.has(p);
    });
    for (const d of current) {
      const p = typeof d === "string" ? d : d.file;
      if (toRemove.has(p)) {
        const rel = p.replace(/^\/?uploads\//, "");
        const full = path.join(UPLOADS_DIR, rel);
        try {
          if (fs.existsSync(full)) await fs.promises.unlink(full);
        } catch (_) {}
      }
    }
    await fs.promises.writeFile(
      projectsFilePath,
      JSON.stringify(projects, null, 2)
    );
    return res.json({ success: true, project: projects[idx] });
  } catch (e) {
    return res.status(500).json({ error: "Error deleting documents" });
  }
});

// Admin force delete - can delete any project
router.delete("/admin/:id/force", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const requester = req.user || {};

  try {
    // Check admin permission
    const { isAdmin } = await import("../utils/permissions.js");
    if (!isAdmin(requester)) {
      return res.status(403).json({ error: "Admin access required" });
    }

    const raw = await fs.promises.readFile(projectsFilePath, "utf8");
    let projects = raw ? JSON.parse(raw) : [];

    const projectIndex = projects.findIndex((p) => p.id === id);
    if (projectIndex === -1) {
      return res.status(404).json({ error: "Project not found" });
    }

    const project = projects[projectIndex];

    // Delete associated files
    try {
      const { UPLOADS_DIR } = await import("../utils/paths.js");
      const projectDir = path.join(UPLOADS_DIR, "projects", id);
      await fs.promises.rm(projectDir, { recursive: true, force: true });
    } catch (fileError) {
      console.warn("Could not delete project files:", fileError.message);
    }

    // Remove project
    projects = projects.filter((p) => p.id !== id);
    await fs.promises.writeFile(
      projectsFilePath,
      JSON.stringify(projects, null, 2)
    );

    // Clean up inbox items
    try {
      const { readInbox, writeInbox } = await import("../utils/inbox.js");
      const items = readInbox();
      const filtered = items.filter((it) => {
        if (!it) return false;
        if (String(it.itemId) === String(id)) return false;
        if (
          it.type === "activityProjectLink" &&
          it.meta &&
          String(it.meta.projectId) === String(id)
        )
          return false;
        return true;
      });
      writeInbox(filtered);
    } catch (inboxError) {
      console.warn("Could not clean inbox items:", inboxError.message);
    }

    res.json({
      message: "Project forcefully deleted by admin",
      projectId: id,
      projectName: project.projectname || project.name,
      deletedBy: requester.email,
      deletedAt: new Date().toISOString(),
      adminAction: true,
    });
  } catch (error) {
    console.error("Error in admin force delete project:", error);
    res.status(500).json({ error: "Failed to delete project" });
  }
});

// ===== Visibility Management =====
router.patch(
  "/:id/visibility",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const { visibility } = req.body || {};

    // Validate visibility value
    const validVisibility = ["public", "private", "hidden"];
    if (!validVisibility.includes(visibility)) {
      return res.status(400).json({ error: "Invalid visibility value" });
    }

    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const projectIndex = projects.findIndex((p) => p.id === id);

      if (projectIndex === -1) {
        return res.status(404).json({ error: "Project not found" });
      }

      projects[projectIndex].visibility = visibility;
      projects[projectIndex].updatedAt = new Date().toISOString();

      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );

      res.json({
        message: "Project visibility updated successfully",
        projectId: id,
        visibility: visibility,
      });
    } catch (error) {
      console.error("Error updating project visibility:", error);
      res.status(500).json({ error: "Failed to update project visibility" });
    }
  }
);

// ===== ACL Management =====
router.patch(
  "/:id/acl",
  authenticateToken,
  requireProjectEditPermission(),
  async (req, res) => {
    const { id } = req.params;
    const { acl } = req.body || {};

    // Validate ACL structure
    if (!acl || typeof acl !== "object") {
      return res.status(400).json({ error: "Invalid ACL data" });
    }

    // Ensure ACL arrays are valid
    const validatedACL = {
      view: Array.isArray(acl.view)
        ? acl.view.filter(
            (email) => typeof email === "string" && email.includes("@")
          )
        : [],
      edit: Array.isArray(acl.edit)
        ? acl.edit.filter(
            (email) => typeof email === "string" && email.includes("@")
          )
        : [],
      delete: Array.isArray(acl.delete)
        ? acl.delete.filter(
            (email) => typeof email === "string" && email.includes("@")
          )
        : [],
    };

    try {
      const raw = await fs.promises.readFile(projectsFilePath, "utf8");
      const projects = raw ? JSON.parse(raw) : [];
      const projectIndex = projects.findIndex((p) => p.id === id);

      if (projectIndex === -1) {
        return res.status(404).json({ error: "Project not found" });
      }

      projects[projectIndex].acl = validatedACL;
      projects[projectIndex].updatedAt = new Date().toISOString();

      await fs.promises.writeFile(
        projectsFilePath,
        JSON.stringify(projects, null, 2)
      );

      res.json({
        message: "Project ACL updated successfully",
        projectId: id,
        acl: validatedACL,
      });
    } catch (error) {
      console.error("Error updating project ACL:", error);
      res.status(500).json({ error: "Failed to update project ACL" });
    }
  }
);

// Likes/comments moved to interactionsRoutes via server mounting

export default router;
