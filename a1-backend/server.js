import express from "express";

import fs from "fs";

import path from "path";

import { dirname } from "path";

import cors from "cors";

import { fileURLToPath } from "url";

import jwt from "jsonwebtoken";

import { v4 as uuidv4 } from "uuid";

import multer from "multer"; // ???????? ES Modules

import { config } from "dotenv";



import { initMailer, sendEmail } from "./utils/mailer.js";

import { getAppUrl } from "./utils/appUrl.js";

import { chooseLocaleForUser } from "./utils/locale.js";

import { renderEmail } from "./utils/emailTemplate.js";



// Load environment variables

const __filename = fileURLToPath(import.meta.url);

const __dirname = dirname(__filename);

const envFile =

  process.env.NODE_ENV === "production"

    ? path.join(__dirname, ".env.production")

    : path.join(__dirname, ".env.development");

config({ path: envFile });



// Lazy-load sharp only when needed to avoid issues on unsupported platforms during tests

let __sharp = null;

async function getSharp() {

  if (__sharp) return __sharp;

  try {

    const mod = await import("sharp");

    __sharp = mod.default || mod;

    return __sharp;

  } catch (e) {

    console.error("sharp module unavailable", e.message || e);

    throw e;

  }

}

import { pid } from "process";

import { applyMasking } from "./utils/masking.js";

import { getMaskingSettings, setMaskingSettings } from "./utils/settings.js";

import { performUploadsAudit } from "./utils/uploadsAudit.js";

import authenticateToken from "./middleware/authenticate.js";

import settingsRouter from "./routes/settingsRoutes.js";

import authRouter from "./routes/authRoutes.js";

import usersRouter from "./routes/usersRoutes.js";

// Routers: projects, activities, resources (and their public routers)

import resourcesRouter, {

  publicResourcesRouter,

} from "./routes/resourcesRoutes.js";

import postsRouter, { publicPostsRouter } from "./routes/postsRoutes.js";

import projectsRouter, {

  publicProjectsRouter,

} from "./routes/projectsRoutes.js";

import activitysRouter, {

  publicActivitysRouter,

} from "./routes/activitysRoutes.js";

import assignmentsRouter from "./routes/assignmentsRoutes.js";

// Centralized admin endpoints (visibility/assignment/acl)

import entityAdminRoutes from "./routes/entityAdminRoutes.js";

// Centralized interactions (like/comment) mounted under entity bases

import makeInteractionsRouter from "./routes/interactionsRoutes.js";

// Permission middlewares used by inline routes

import {

  requireProjectEditPermission,

  requireProjectDeletePermission,

  requireActivityEditPermission,

  isAdmin,

} from "./utils/permissions.js";

// Upload helpers (extracted)

import {

  createFilenameGenerator,

  createMulterStorage,

  makeMulter,

  removeProjectCoverVariants,

  removeActivityCoverVariants,

  updateActivityCoverImage,

  addProjectDocuments,

  addActivityDocuments,

  addProjectAlbum,

  setProjectCover,

  addActivityAlbum,

  addResourceAlbum,

  setResourceCover,

  readSlideshowData,

  addSlideshowFiles,

  readAdsData,

  writeAdsData,

  addAdFiles,

} from "./utils/uploads.js";



// Resolve file paths and helpers from a shared utility

import {

  UPLOADS_DIR,

  ensureDir,

  safeRemoveUpload,

  dataDir,

  usersFilePath,

  projectsFilePath,

  activitysFilePath,

  postsFilePath,

  resourcesFilePath,

  inboxFilePath,

  likesFilePath,

  commentsFilePath,

  ensureFile,

} from "./utils/paths.js";

import {

  loadProjectById,

  isAdmin as isAdminUser,

} from "./utils/permissions.js";

import { readInbox, writeInbox, sendInboxEmail, syncProjectAssignmentMasking, syncResourceAssignmentMasking } from "./utils/inbox.js";



// JWT secret for signing/verifying tokens (keep in sync with middleware/authenticate.js)

const secretKey =

  process.env.JWT_SECRET ||

  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";

ensureDir(UPLOADS_DIR);

logInfo("[server] dataDir =", dataDir);

let ProjectImageID = uuidv4();



// Basic logger helpers (fallbacks)

function logInfo(...args) {

  try {

    // Skip migrate messages

    const firstArg = String(args[0] || "");

    if (firstArg.includes("[migrate]")) return;

  } catch (_) {}

}

function logError(...args) {

  try {

    // Skip migrate error messages

    const firstArg = String(args[0] || "");

    if (firstArg.includes("[migrate]")) return;

    console.error(...args);

  } catch (_) {}

}

function logDebug(...args) {

  if (!process.env.DEBUG) return;

  try {

  } catch (_) {}

}

function logWarn(...args) {

  try {

    console.warn(...args);

  } catch (_) {}

}



// Global process error handlers to surface startup crashes

process.on("uncaughtException", (err) => {

  try {

    console.error(

      "[fatal] uncaughtException:\n",

      err && err.stack ? err.stack : err

    );

  } catch (_) {}

});

process.on("unhandledRejection", (reason) => {

  try {

    console.error(

      "[fatal] unhandledRejection:\n",

      reason && reason.stack ? reason.stack : reason

    );

  } catch (_) {}

});

process.on("exit", (code) => {

  try {

    console.error("[process] exiting with code", code);

  } catch (_) {}

});



// Express app bootstrap (was missing due to earlier partial refactor)

const app = express();

// Always try 5000 first, then fallback to env or next free port

const port = 5000;



// CORS configuration

const allowedOrigins =

  process.env.NODE_ENV === "production"

    ? ["http://45.84.156.110:3000"]

    : [

        "http://localhost:3000",

        "http://127.0.0.1:3000",

        "http://45.84.156.110:3000"

      ];



// Add server IP address origins for production





// Log CORS origins for debugging

logInfo("[CORS] Allowed origins:", allowedOrigins);



app.use(

  cors({

    origin: function (origin, callback) {

      // Allow requests with no origin (like mobile apps or curl requests)

      if (!origin) return callback(null, true);



      if (Array.isArray(allowedOrigins)) {

        if (allowedOrigins.includes(origin)) {

          return callback(null, true);

        } else {

          logError("[CORS] Blocked origin:", origin);

          return callback(new Error("Not allowed by CORS"));

        }

      }



      return callback(null, true);

    },

    credentials: true,

    optionsSuccessStatus: 200,

    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],

    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],

  })

);

app.use(express.json({ limit: "10mb" }));

app.use(express.urlencoded({ extended: true }));



// Multer storage for general file uploads

const uploadStorage = multer.diskStorage({

  destination: function (req, file, cb) {

    cb(null, UPLOADS_DIR);

  },

  filename: function (req, file, cb) {

    const ext = path.extname(file.originalname) || "";

    cb(null, `${Date.now()}_${Math.random().toString(36).substr(2, 9)}${ext}`);

  },

});



const uploadMultiple = multer({

  storage: uploadStorage,

  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB

});



// Mount primary routers

app.use("/auth", authRouter);

app.use("/settings", settingsRouter);

app.use("/users", usersRouter);

// API alias for frontend clients expecting /api prefix

app.use("/api/users", usersRouter);

app.use("/resources", resourcesRouter);

app.use("/public/resources", publicResourcesRouter);

app.use("/posts", postsRouter);

app.use("/public/posts", publicPostsRouter);

app.use("/projects", projectsRouter);

app.use("/public/projects", publicProjectsRouter);

app.use("/activitys", activitysRouter);

app.use("/public/activitys", publicActivitysRouter);

// Interactions under each entity base

app.use("/projects", makeInteractionsRouter("project"));

app.use("/resources", makeInteractionsRouter("resource"));

app.use("/posts", makeInteractionsRouter("post"));

app.use("/activitys", makeInteractionsRouter("activity"));



// Serve static uploads files

app.use("/uploads", express.static(UPLOADS_DIR));



// Debug middleware - log all requests

app.use((req, res, next) => {

  next();

});



// Add OPTIONS handler for CORS preflight

app.options('*', (req, res) => {

  res.header('Access-Control-Allow-Origin', '*');

  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  res.send(200);

});



// Test assignmentsRouter directly

app.get('/test-assignments', (req, res) => {

  res.json({ message: 'assignmentsRouter is working!' });

});



// Centralized admin endpoints

app.use("/", entityAdminRoutes);

// Assignments endpoints (non-project stakeholder roles) - mount with specific path

app.use("/", assignmentsRouter);



// --- Inbox APIs ---

// NOTE: consolidated /inbox implementation is defined later in this file.



// Helper to approve/reject activity project-link inbox item

async function applyActivityProjectLinkAction({

  item,

  assignmentStatus,

  requester,

}) {

  try {

    const rawActs = fs.readFileSync(activitysFilePath, "utf8");

    const acts = rawActs ? JSON.parse(rawActs) : [];

    const idx = acts.findIndex((a) => String(a.id) === String(item.itemId));

    if (idx === -1) return { ok: false, reason: "activity_not_found" };

    const meta = item?.meta || {};

    const projectId = meta?.projectId;

    const project = await loadProjectById(projectId);

    if (!project) return { ok: false, reason: "project_not_found" };

    // Authorization: Project Owner or Admin

    const admin = isAdmin(requester) || isAdminUser(requester);

    const meId = requester?.id != null ? String(requester.id) : null;

    const isOwner = Array.isArray(project?.stakeholders)

      ? project.stakeholders.some(

          (s) =>

            s &&

            String(s.role || "").toLowerCase() === "project owner" &&

            (String(s.userId || "") === meId ||

              (s.assignment?.targetEmail || s.email || "").toLowerCase() ===

                (requester.email || "").toLowerCase())

        )

      : false;

    if (!admin && !isOwner) return { ok: false, reason: "forbidden" };



    const now = new Date().toISOString();

    const norm = (v) => String(v || "").toLowerCase();

    const as = norm(assignmentStatus);

    if (as === "accepted" || as === "public") {

      // Approve: set projectID and clear projectLink

      acts[idx].projectID = String(projectId);

      acts[idx].projectLink = {

        ...(acts[idx].projectLink || {}),

        status: "public",

        updatedAt: now,

      };

      acts[idx].updatedAt = now;

    } else if (as === "rejected") {

      acts[idx].projectLink = {

        ...(acts[idx].projectLink || {}),

        status: "rejected",

        updatedAt: now,

      };

      acts[idx].updatedAt = now;

    } else if (as === "pending") {

      acts[idx].projectLink = {

        ...(acts[idx].projectLink || {}),

        status: "pending",

        updatedAt: now,

      };

      acts[idx].updatedAt = now;

    }

    fs.writeFileSync(activitysFilePath, JSON.stringify(acts, null, 2));

    return { ok: true };

  } catch (e) {

    return { ok: false, reason: "server_error" };

  }

}



// POST /inbox/:id/update

app.post("/inbox/:id/update", authenticateToken, async (req, res) => {

  try {

    const { id } = req.params;

    const { status, visibility, assignmentStatus, masking } = req.body || {};

    const items = readInbox();

    const idx = items.findIndex((x) => String(x.id) === String(id));

    if (idx === -1)

      return res.status(404).json({ error: "inbox_item_not_found" });

    const it = items[idx];

    const requester = req.user || {};

    let now = new Date().toISOString();



    // Normalize masking value (accept both masking and assignmentStatus)

    let newMasking = masking || assignmentStatus;

    if (newMasking) {

      newMasking = String(newMasking).toLowerCase();

      if (newMasking === "accepted") newMasking = "public";

    }



    // Authorization: Admin or assigned user (toUserId) or toEmail match

    if (newMasking) {

      const isAdmin = String(requester.role || "").toLowerCase() === "admin";

      const myId = requester.id != null ? String(requester.id) : null;

      const myEmail = (requester.email || "").toLowerCase();

      const toUserId = it.toUserId != null ? String(it.toUserId) : null;

      const toEmail = (it.toEmail || "").toLowerCase();

      const authOk =

        isAdmin ||

        (myId && toUserId && myId === toUserId) ||

        (myEmail && toEmail && myEmail === toEmail);

      if (!authOk) {

        return res.status(403).json({ error: "forbidden" });

      }

    }



    // Update inbox item

    if (typeof visibility === "string") items[idx].visibility = visibility;

    if (typeof status === "string") items[idx].status = status;

    if (newMasking) {

      items[idx].masking = newMasking;

      // Set timestamps based on masking value

      const maskingTimestamp = new Date().toISOString();

      if (newMasking === "public") {

        items[idx].acceptedAt = maskingTimestamp;

        delete items[idx].rejectedAt;

      } else if (newMasking === "rejected") {

        items[idx].rejectedAt = maskingTimestamp;

        delete items[idx].acceptedAt;

      }

      // Mark as read when masking changes

      if (!Array.isArray(items[idx].readBy)) {

        items[idx].readBy = [];

      }

      const readerId = String(requester.id || "");

      if (readerId && !items[idx].readBy.includes(readerId)) {

        items[idx].readBy.push(readerId);

      }



      // Resolve toUserId from toEmail if not set

      if (!items[idx].toUserId && items[idx].toEmail) {

        const users = JSON.parse(fs.readFileSync(usersFilePath, "utf8"));

        const u = users.find(

          (x) =>

            (x.email || "").toLowerCase() ===

            String(items[idx].toEmail).toLowerCase()

        );

        if (u) {

          items[idx].toUserId = u.id;

        }

      }

    }



    // Special handling for activityProjectLink

    if (newMasking && String(it?.type) === "activityProjectLink") {

      const applied = await applyActivityProjectLinkAction({

        item: it,

        assignmentStatus: newMasking,

        requester,

      });

      if (!applied.ok) {

        return res

          .status(applied.reason === "forbidden" ? 403 : 400)

          .json({ error: applied.reason });

      }

    }



    // Sync masking to entity files (projects.json, activitys.json)

    if (newMasking && it.itemId) {

      const itemType = String(it.type || "").toLowerCase();

      

      // Use the new sync function for project assignments

      if (

        (itemType === "projectassignment" || itemType === "projectstakeholder") &&

        it.stakeholderId

      ) {

        try {

          const synced = syncProjectAssignmentMasking(it.itemId, it.stakeholderId, newMasking);

          if (synced) {

          }

        } catch (syncErr) {

          console.error("[inbox-update] Error syncing project assignment masking:", syncErr);

        }

      }

      // Also check for camelCase versions

      else if (

        (itemType === "projectAssignment" || itemType === "projectStakeholder") &&

        it.stakeholderId

      ) {

        try {

          const synced = syncProjectAssignmentMasking(it.itemId, it.stakeholderId, newMasking);

          if (synced) {

          }

        } catch (syncErr) {

          console.error("[inbox-update] Error syncing project assignment masking:", syncErr);

        }

      }

      // For other entity types, use existing logic

      else {

        let entityFile = null;

        let entityList = null;



        // Determine entity file

        if (itemType === "project") {

          entityFile = projectsFilePath;

        } else if (itemType === "activity") {

          entityFile = activitysFilePath;

        } else if (itemType === "resource") {

          entityFile = resourcesFilePath;

        }

      }



      if (entityFile && fs.existsSync(entityFile)) {

        const raw = fs.readFileSync(entityFile, "utf8");

        entityList = raw ? JSON.parse(raw) : [];

        let entityChanged = false;



        for (const ent of entityList) {

          if (!ent || String(ent.id) !== String(it.itemId)) continue;



          // Skip project stakeholder/team assignments since they're handled by sync function

          if (entityFile === projectsFilePath && it.stakeholderId) {

            continue;

          }

          // For activity assignments

          else if (entityFile === activitysFilePath && it.role) {

            // Get target user ID from inbox item (could be toUserId or need to find by toEmail)

            let targetUserId = it.toUserId;

            if (!targetUserId && it.toEmail) {

              // Find user by email

              const users = JSON.parse(fs.readFileSync(usersFilePath, "utf8"));

              const targetUser = users.find((u) => u.email === it.toEmail);

              if (targetUser) targetUserId = targetUser.id;

            }

            if (targetUserId && Array.isArray(ent.assignments)) {

              for (const a of ent.assignments) {

                if (

                  a &&

                  String(a.role || "").toLowerCase() ===

                    String(it.role).toLowerCase() &&

                  String(a.targetUserId) === String(targetUserId)

                ) {

                  a.masking = newMasking;

                  a.status = newMasking;

                  a.updatedAt = now;

                  entityChanged = true;

                  break;

                }

              }

            }

          }

          

          // For resource assignments

          else if (entityFile === resourcesFilePath && it.role) {

            // Get target user ID from inbox item (could be toUserId or need to find by toEmail)

            let targetUserId = it.toUserId;

            if (!targetUserId && it.toEmail) {

              // Find user by email

              const users = JSON.parse(fs.readFileSync(usersFilePath, "utf8"));

              const targetUser = users.find((u) => u.email === it.toEmail);

              if (targetUser) targetUserId = targetUser.id;

            }



            if (targetUserId) {

              try {

                const synced = syncResourceAssignmentMasking(it.itemId, targetUserId, newMasking, it.role);

                if (synced) {

                }

              } catch (syncErr) {

                console.error("[inbox-update] Error syncing resource assignment masking:", syncErr);

              }

            }

          }



          if (entityChanged) {

            ent.updatedAt = now;

            fs.writeFileSync(entityFile, JSON.stringify(entityList, null, 2));

            break;

          }

        }

      }

    }



    items[idx].updatedAt = now;

    writeInbox(items);

    return res.json(items[idx]);

  } catch (e) {

    console.error("[inbox/:id/update] Error:", e);

    return res.status(500).json({ error: "inbox_update_failed" });

  }

});



// Compatibility shims for accept/reject

app.post("/inbox/:id/accept", authenticateToken, async (req, res) => {

  try {

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((x) => String(x.id) === String(id));

    if (idx === -1)

      return res.status(404).json({ error: "inbox_item_not_found" });

    const it = items[idx];

    const applied = await applyActivityProjectLinkAction({

      item: it,

      assignmentStatus: "accepted",

      requester: req.user || {},

    });

    if (!applied.ok) {

      return res

        .status(applied.reason === "forbidden" ? 403 : 400)

        .json({ error: applied.reason });

    }

    const acceptTimestamp = new Date().toISOString();

    items[idx].status = "accepted";

    items[idx].masking = "public";

    items[idx].acceptedAt = acceptTimestamp;

    items[idx].updatedAt = acceptTimestamp;

    writeInbox(items);

    return res.json(items[idx]);

  } catch (e) {

    return res.status(500).json({ error: "inbox_accept_failed" });

  }

});



app.post("/inbox/:id/reject", authenticateToken, async (req, res) => {

  try {

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((x) => String(x.id) === String(id));

    if (idx === -1)

      return res.status(404).json({ error: "inbox_item_not_found" });

    const it = items[idx];

    const applied = await applyActivityProjectLinkAction({

      item: it,

      assignmentStatus: "rejected",

      requester: req.user || {},

    });

    if (!applied.ok) {

      return res

        .status(applied.reason === "forbidden" ? 403 : 400)

        .json({ error: applied.reason });

    }

    const now = new Date().toISOString();

    items[idx].status = "rejected";

    items[idx].masking = "rejected";

    items[idx].rejectedAt = now;

    items[idx].updatedAt = now;

    writeInbox(items);

    return res.json(items[idx]);

  } catch (e) {

    return res.status(500).json({ error: "inbox_reject_failed" });

  }

});

// --- Roles status endpoint (global) ---

// PATCH /roles/:id/status

// Accepts { status } where status in ['pending','accepted','rejected']

// Authorize only the assignee (assignment.targetUserId) or Admin

app.patch("/roles/:id/status", authenticateToken, async (req, res) => {

  try {

    const requester = req.user || {};

    const { id } = req.params; // assignment id or stakeholder id

    const { status } = req.body || {};

    const allowed = ["pending", "accepted", "rejected"]; // normalized later

    if (!allowed.includes(String(status)))

      return res.status(400).json({ error: "invalid_status" });



    // Load entity files and search for assignment with matching id

    const files = [

      projectsFilePath,

      activitysFilePath,

      ];

    let found = null;

    let fileHit = null;

    let list = null;

    for (const fp of files) {

      if (!fs.existsSync(fp)) continue;

      const raw = fs.readFileSync(fp, "utf8");

      const arr = raw ? JSON.parse(raw) : [];

      // search entity.assignment.id === id OR stakeholder.id === id (for project roles)

      for (const ent of arr) {

        if (ent && ent.assignment && ent.assignment.id === id) {

          found = { kind: "entity", ent };

          list = arr;

          fileHit = fp;

          break;

        }

        if (ent && ent.id === id && ent.assignment) {

          found = { kind: "entity", ent };

          list = arr;

          fileHit = fp;

          break;

        }

        if (Array.isArray(ent?.stakeholders)) {

          const s = ent.stakeholders.find(

            (x) => x && (x.id === id || x.assignment?.id === id)

          );

          if (s) {

            found = { kind: "stakeholder", ent, s };

            list = arr;

            fileHit = fp;

            break;

          }

        }

      }

      if (found) break;

    }

    if (!found) return res.status(404).json({ error: "assignment_not_found" });



    // Determine target user id/email for authorization

    const targetUserId =

      found.kind === "stakeholder"

        ? found.s?.assignment?.targetUserId || found.s?.userId

        : found.ent?.assignment?.targetUserId;

    const targetEmail =

      found.kind === "stakeholder"

        ? found.s?.assignment?.targetEmail

        : found.ent?.assignment?.targetEmail;

    const isAdmin = String(requester.role || "").toLowerCase() === "admin";

    const myId = requester.id;

    const myEmail = (requester.email || "").toLowerCase();

    const authOk =

      isAdmin ||

      (targetUserId != null && String(targetUserId) === String(myId)) ||

      (targetEmail && myEmail && String(targetEmail).toLowerCase() === myEmail);

    if (!authOk) return res.status(403).json({ error: "forbidden" });



    const normalized = status === "accepted" ? "public" : status; // mirror model



    // Apply and persist (sync both status and masking)

    const idx = list.findIndex((e) => e.id === found.ent.id);

    if (found.kind === "stakeholder") {

      const sIdx = found.ent.stakeholders.findIndex((x) => x.id === found.s.id);

      found.ent.stakeholders[sIdx].assignment =

        found.ent.stakeholders[sIdx].assignment || {};

      found.ent.stakeholders[sIdx].assignment.status = normalized;

      found.ent.stakeholders[sIdx].assignment.masking = normalized;

    } else {

      found.ent.assignment = found.ent.assignment || {};

      found.ent.assignment.status = normalized;

      found.ent.assignment.masking = normalized;

    }

    found.ent.updatedAt = new Date().toISOString();

    list[idx] = found.ent;

    fs.writeFileSync(fileHit, JSON.stringify(list, null, 2));



    // Mirror to inbox items so UI stays in sync

    try {

      const items = readInbox();

      let changed = false;

      const s = normalized;

      if (fileHit === projectsFilePath && found.kind === "stakeholder") {

        // project stakeholder inbox item (treat both legacy and new types)

        for (const it of items) {

          if (

            it &&

            (it.type === "projectStakeholder" ||

              it.type === "projectAssignment") &&

            String(it.itemId) === String(found.ent.id) &&

            String(it.stakeholderId) === String(found.s.id)

          ) {

            it.masking = s;

            // Remove legacy status field

            delete it.status;

            // Mark as read for current user

            try {

              const meId = req.user && req.user.id != null ? String(req.user.id) : null;

              if (!Array.isArray(it.readBy)) it.readBy = [];

              if (meId && !it.readBy.includes(meId)) it.readBy.push(meId);

            } catch {}

            changed = true;

          }

        }

      } else {

        // entity-level inbox item

        const type =

          fileHit === activitysFilePath

            ? "activity"

            : fileHit === projectsFilePath

            ? "project"

            : fileHit === resourcesFilePath

            ? "resource"

            : null;

        if (type) {

          for (const it of items) {

            if (

              it &&

              it.type === type &&

              String(it.itemId) === String(found.ent.id)

            ) {

              it.masking = s;

              // Remove legacy status field

              delete it.status;

              // Mark as read for current user

              try {

                const meId = req.user && req.user.id != null ? String(req.user.id) : null;

                if (!Array.isArray(it.readBy)) it.readBy = [];

                if (meId && !it.readBy.includes(meId)) it.readBy.push(meId);

              } catch {}

              changed = true;

            }

          }

        }

      }

      if (changed) writeInbox(items);

    } catch (ie) {

      console.error("Failed to mirror inbox in roles status endpoint:", ie);

    }



    return res.json({

      success: true,

      assignment:

        found.kind === "stakeholder"

          ? found.ent.stakeholders.find((x) => x.id === found.s.id).assignment

          : found.ent.assignment,

      entity: found.ent,

    });

  } catch (e) {

    console.error("PATCH /roles/:id/status error", e);

    res.status(500).json({ error: "internal_error" });

  }

});



// Migration: rename description.TimelineResources -> description.RisksAssumptions (idempotent)

try {

  if (fs.existsSync(projectsFilePath)) {

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (raw) {

      const arr = JSON.parse(raw);

      if (Array.isArray(arr)) {

        let changed = false;

        for (const p of arr) {

          if (

            p &&

            p.description &&

            p.description.TimelineResources &&

            !p.description.RisksAssumptions

          ) {

            p.description.RisksAssumptions = p.description.TimelineResources;

            delete p.description.TimelineResources;

            changed = true;

          }

        }

        if (changed) {

          fs.writeFileSync(projectsFilePath, JSON.stringify(arr, null, 2));

          logInfo(

            "[migrate] description key TimelineResources -> RisksAssumptions applied"

          );

        }

      }

    }

  }

} catch (e) {

  logError("[migrate] Failed renaming description key", e);

}



// Migration: Normalize assignment.status values to new model (accepted -> public)

try {

  const fixEntityList = (list) => {

    let changed = false;

    for (const ent of list) {

      if (!ent || typeof ent !== "object") continue;

      if (ent.assignment && ent.assignment.status === "accepted") {

        ent.assignment.status = "public";

        changed = true;

      }

      if (Array.isArray(ent.stakeholders)) {

        ent.stakeholders = ent.stakeholders.map((s) => {

          if (s && s.assignment && s.assignment.status === "accepted") {

            s.assignment.status = "public";

            changed = true;

          }

          return s;

        });

      }

    }

    return changed;

  };

  const migrateFile = (filePath) => {

    if (!fs.existsSync(filePath)) return;

    const raw = fs.readFileSync(filePath, "utf8");

    if (!raw) return;

    const arr = JSON.parse(raw);

    if (!Array.isArray(arr)) return;

    const changed = fixEntityList(arr);

    if (changed) {

      fs.writeFileSync(filePath, JSON.stringify(arr, null, 2));

      logInfo(

        "[migrate] normalized assignment.status in",

        path.basename(filePath)

      );

    }

  };

  migrateFile(projectsFilePath);

  migrateFile(activitysFilePath);

  migrateFile(resourcesFilePath);

} catch (e) {

  logError("[migrate] Failed normalizing assignment.status", e);

}



// Migration: Sync assignment.masking from assignment.status (masking-only model)

try {

  const syncMasking = (list) => {

    let changed = false;

    for (const ent of list) {

      if (!ent || typeof ent !== "object") continue;

      // Entity-level assignment

      if (ent.assignment && ent.assignment.status) {

        if (

          !ent.assignment.masking ||

          ent.assignment.masking !== ent.assignment.status

        ) {

          ent.assignment.masking = ent.assignment.status;

          changed = true;

        }

      }

      // Stakeholder-level assignments

      if (Array.isArray(ent.stakeholders)) {

        for (const s of ent.stakeholders) {

          if (s && s.assignment && s.assignment.status) {

            if (

              !s.assignment.masking ||

              s.assignment.masking !== s.assignment.status

            ) {

              s.assignment.masking = s.assignment.status;

              changed = true;

            }

          }

        }

      }

      // Team-level assignments

      if (Array.isArray(ent.team)) {

        for (const t of ent.team) {

          if (t && t.assignment && t.assignment.status) {

            if (

              !t.assignment.masking ||

              t.assignment.masking !== t.assignment.status

            ) {

              t.assignment.masking = t.assignment.status;

              changed = true;

            }

          }

        }

      }

    }

    return changed;

  };



  const migrateFileMasking = (filePath) => {

    if (!fs.existsSync(filePath)) return;

    const raw = fs.readFileSync(filePath, "utf8");

    if (!raw) return;

    const arr = JSON.parse(raw);

    if (!Array.isArray(arr)) return;

    const changed = syncMasking(arr);

    if (changed) {

      fs.writeFileSync(filePath, JSON.stringify(arr, null, 2));

      logInfo(

        "[migrate] synced assignment.masking in",

        path.basename(filePath)

      );

    }

  };



  migrateFileMasking(resourcesFilePath);

} catch (e) {

  logError("[migrate] Failed syncing assignment.masking", e);

}



// Migration: move coordinator and creator to assignments in activities

(function migrateCoordinatorCreatorToAssignments() {

  try {

    if (!fs.existsSync(activitysFilePath)) {

      // Skip migration if file doesn't exist

      return;

    }

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const activitys = raw ? JSON.parse(raw) : [];

    let changed = false;



    for (const activity of activitys) {

      if (!activity || typeof activity !== "object") continue;

      if (!Array.isArray(activity.assignments)) activity.assignments = [];



      // Move coordinator to assignments

      if (activity.coordinator) {

        const hasCoordinator = activity.assignments.some(

          (a) => String(a?.role || "").toLowerCase() === "coordinator"

        );



        if (!hasCoordinator) {

          const usersData = fs.readFileSync(usersFilePath, "utf8");

          const users = usersData ? JSON.parse(usersData) : [];

          let coordUser = null;



          // Try to find by email or ID

          if (activity.coordinator.includes("@")) {

            coordUser = users.find((u) => u.email === activity.coordinator);

          } else {

            coordUser = users.find(

              (u) => String(u.id) === String(activity.coordinator)

            );

          }



          if (coordUser) {

            activity.assignments.push({

              role: "coordinator",

              masking: "private",

              targetUserId: coordUser.id,

              createdAt: activity.createdAt || new Date().toISOString(),

              updatedAt: new Date().toISOString(),

            });

            changed = true;

          }

        }



        // Remove coordinator field after migration

        delete activity.coordinator;

        changed = true;

      }



      // Move creator to assignments

      const hasCreator = activity.assignments.some(

        (a) => String(a?.role || "").toLowerCase() === "creator"

      );



      if (!hasCreator) {

        const usersData = fs.readFileSync(usersFilePath, "utf8");

        const users = usersData ? JSON.parse(usersData) : [];

        let creatorUser = null;



        if (activity.creatorEmail) {

          creatorUser = users.find((u) => u.email === activity.creatorEmail);

        } else if (activity.creatorId) {

          creatorUser = users.find(

            (u) => String(u.id) === String(activity.creatorId)

          );

        }



        if (creatorUser) {

          activity.assignments.push({

            role: "creator",

            masking: "private",

            targetUserId: creatorUser.id,

            createdAt: activity.createdAt || new Date().toISOString(),

            updatedAt: new Date().toISOString(),

          });

          changed = true;

        }

      }

    }



    if (changed) {

      fs.writeFileSync(activitysFilePath, JSON.stringify(activitys, null, 2));

      logInfo(

        "[migrate] moved coordinator and creator to assignments in activitys.json"

      );

    }

  } catch (e) {

    logError("[migrate] Failed moving coordinator/creator to assignments", e);

  }

})();



// Migration: remove labor field from activities

(function removeLaborFieldFromActivities() {

  try {

    if (!fs.existsSync(activitysFilePath)) return;

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const activitys = raw ? JSON.parse(raw) : [];

    let changed = false;



    for (const activity of activitys) {

      if (!activity || typeof activity !== "object") continue;

      if ("labor" in activity) {

        delete activity.labor;

        changed = true;

      }

      if ("laborUserIds" in activity) {

        delete activity.laborUserIds;

        changed = true;

      }

    }



    if (changed) {

      fs.writeFileSync(activitysFilePath, JSON.stringify(activitys, null, 2));

      logInfo("[migrate] removed labor field from all activities");

    }

  } catch (e) {

    logError("[migrate] Failed removing labor field from activities", e);

  }

})();



// Migration: remove status and targetEmail from project assignments

(function removeStatusAndTargetEmailFromProjectAssignments() {

  try {

    if (!fs.existsSync(projectsFilePath)) return;

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (!raw) return;

    const projects = JSON.parse(raw);

    if (!Array.isArray(projects)) return;

    let changed = false;



    for (const p of projects) {

      if (!p || typeof p !== "object") continue;



      // Process stakeholders

      if (Array.isArray(p.stakeholders)) {

        for (const s of p.stakeholders) {

          if (s && s.assignment && typeof s.assignment === "object") {

            if ("status" in s.assignment) {

              delete s.assignment.status;

              changed = true;

            }

            if ("targetEmail" in s.assignment) {

              delete s.assignment.targetEmail;

              changed = true;

            }

          }

        }

      }



      // Process team

      if (Array.isArray(p.team)) {

        for (const t of p.team) {

          if (t && t.assignment && typeof t.assignment === "object") {

            if ("status" in t.assignment) {

              delete t.assignment.status;

              changed = true;

            }

            if ("targetEmail" in t.assignment) {

              delete t.assignment.targetEmail;

              changed = true;

            }

          }

        }

      }

    }



    if (changed) {

      fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));

      logInfo(

        "[migrate] removed status and targetEmail from project assignments"

      );

    }

  } catch (e) {

    logError(

      "[migrate] Failed removing status and targetEmail from project assignments",

      e

    );

  }

})();



// Migration: remove email from project stakeholders and team

(function removeEmailFromProjectStakeholdersAndTeam() {

  try {

    if (!fs.existsSync(projectsFilePath)) return;

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (!raw) return;

    const projects = JSON.parse(raw);

    if (!Array.isArray(projects)) return;

    let changed = false;



    for (const p of projects) {

      if (!p || typeof p !== "object") continue;



      // Process stakeholders

      if (Array.isArray(p.stakeholders)) {

        for (const s of p.stakeholders) {

          if (s && "email" in s) {

            delete s.email;

            changed = true;

          }

        }

      }



      // Process team

      if (Array.isArray(p.team)) {

        for (const t of p.team) {

          if (t && "email" in t) {

            delete t.email;

            changed = true;

          }

        }

      }

    }



    if (changed) {

      fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));

      logInfo("[migrate] removed email from project stakeholders and team");

    }

  } catch (e) {

    logError(

      "[migrate] Failed removing email from project stakeholders/team",

      e

    );

  }

})();



// Migration: Remove creatorEmail from projects

(function removeCreatorEmailFromProjects() {

  try {

    if (!fs.existsSync(projectsFilePath)) return;

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (!raw) return;

    const projects = JSON.parse(raw);

    if (!Array.isArray(projects)) return;

    let changed = false;



    for (const p of projects) {

      if (p && "creatorEmail" in p) {

        delete p.creatorEmail;

        changed = true;

      }

    }



    if (changed) {

      fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));

      logInfo("[migrate] removed creatorEmail from all projects");

    }

  } catch (e) {

    logError("[migrate] Failed removing creatorEmail from projects", e);

  }

})();



// Process team



// Migration: Remove email and targetEmail from project stakeholders and team

(function removeEmailFieldsFromProjectStakeholdersAndTeam() {

  try {

    if (!fs.existsSync(projectsFilePath)) return;

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (!raw) return;

    const projects = JSON.parse(raw);

    if (!Array.isArray(projects)) return;

    let changed = false;



    for (const p of projects) {

      if (!p) continue;



      // Process stakeholders array

      if (Array.isArray(p.stakeholders)) {

        for (const s of p.stakeholders) {

          if (s && "email" in s) {

            delete s.email;

            changed = true;

          }

          if (s && s.assignment && "targetEmail" in s.assignment) {

            delete s.assignment.targetEmail;

            changed = true;

          }

        }

      }



      // Process team array

      if (Array.isArray(p.team)) {

        for (const t of p.team) {

          if (t && "email" in t) {

            delete t.email;

            changed = true;

          }

          if (t && t.assignment && "targetEmail" in t.assignment) {

            delete t.assignment.targetEmail;

            changed = true;

          }

        }

      }

    }



    if (changed) {

      fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));

      logInfo(

        "[migrate] removed email and targetEmail from project stakeholders and team"

      );

    }

  } catch (e) {

    logError(

      "[migrate] Failed removing email fields from project stakeholders/team",

      e

    );

  }

})();



// Migration: Remove all follow type items from inbox

(function removeFollowItemsFromInbox() {

  try {

    if (!fs.existsSync(inboxFilePath)) return;

    const raw = fs.readFileSync(inboxFilePath, "utf8");

    if (!raw) return;

    const inbox = JSON.parse(raw);

    if (!Array.isArray(inbox)) return;



    const filtered = inbox.filter((item) => item && item.type !== "follow");

    const removedCount = inbox.length - filtered.length;



    if (removedCount > 0) {

      fs.writeFileSync(inboxFilePath, JSON.stringify(filtered, null, 2));

      logInfo(`[migrate] Removed ${removedCount} follow-type inbox items`);

    }

  } catch (e) {

    logError("[migrate] Failed removing follow items from inbox", e);

  }

})();



const updateID = () => {

  ProjectImageID = uuidv4();

};

ensureFile(likesFilePath, []);

ensureFile(commentsFilePath, []);



// Startup migration: strip assignment.visibility from all entities and item.visibility from inbox

(function stripAssignmentVisibility() {

  try {

    const scrubEntityFile = (filePath, hasStakeholders = false) => {

      if (!fs.existsSync(filePath)) return;

      const raw = fs.readFileSync(filePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      if (!Array.isArray(list)) return;

      let changed = false;

      for (const ent of list) {

        if (

          ent &&

          ent.assignment &&

          Object.prototype.hasOwnProperty.call(ent.assignment, "visibility")

        ) {

          delete ent.assignment.visibility;

          changed = true;

        }

        if (hasStakeholders && Array.isArray(ent.stakeholders)) {

          for (const s of ent.stakeholders) {

            if (

              s &&

              s.assignment &&

              Object.prototype.hasOwnProperty.call(s.assignment, "visibility")

            ) {

              delete s.assignment.visibility;

              changed = true;

            }

          }

        }

      }

      if (changed) fs.writeFileSync(filePath, JSON.stringify(list, null, 2));

    };



    scrubEntityFile(projectsFilePath, true);

    scrubEntityFile(activitysFilePath, false);

    scrubEntityFile(resourcesFilePath, false);



    // Scrub inbox item.visibility

    if (fs.existsSync(inboxFilePath)) {

      const rawInbox = fs.readFileSync(inboxFilePath, "utf8");

      const items = rawInbox ? JSON.parse(rawInbox) : [];

      if (Array.isArray(items)) {

        let changed = false;

        for (const item of items) {

          if (

            item &&

            Object.prototype.hasOwnProperty.call(item, "visibility")

          ) {

            delete item.visibility;

            changed = true;

          }

        }

        if (changed)

          fs.writeFileSync(inboxFilePath, JSON.stringify(items, null, 2));

      }

    }

  } catch (e) {

    logError("[migrate] stripAssignmentVisibility failed", e);

  }

})();



// Startup migration: ensure assignment.status defaults to 'pending' where missing

(function ensureAssignmentDefaultPending() {

  try {

    const migrate = (fp, hasStakeholders = false) => {

      if (!fs.existsSync(fp)) return;

      const raw = fs.readFileSync(fp, "utf8");

      const arr = raw ? JSON.parse(raw) : [];

      if (!Array.isArray(arr)) return;

      let changed = false;

      for (const ent of arr) {

        if (!ent || typeof ent !== "object") continue;

        if (ent.assignment) {

          if (!ent.assignment.status) {

            ent.assignment.status = "pending";

            changed = true;

          }

        }

        if (hasStakeholders && Array.isArray(ent.stakeholders)) {

          for (const s of ent.stakeholders) {

            if (s && s.assignment && !s.assignment.status) {

              s.assignment.status = "pending";

              changed = true;

            }

          }

        }

      }

      if (changed) fs.writeFileSync(fp, JSON.stringify(arr, null, 2));

    };

    migrate(projectsFilePath, true);

    migrate(activitysFilePath, false);

    migrate(resourcesFilePath, false);

  } catch (e) {

    // Migration error suppressed

  }

})();



// Ensure activities have a default visibility (public) when missing

(function defaultActivityVisibility() {

  try {

    if (!fs.existsSync(activitysFilePath)) return;

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const list = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(list)) return;

    let changed = false;

    for (const a of list) {

      if (!a || typeof a !== "object") continue;

      if (!a.visibility) {

        a.visibility = "public";

        changed = true;

      }

    }

    if (changed)

      fs.writeFileSync(activitysFilePath, JSON.stringify(list, null, 2));

  } catch (e) {

    logError("[migrate] defaultActivityVisibility failed", e);

  }

})();



// Ensure user contact fields (address, socials, location, bio)

(function ensureUserContactFields() {

  try {

    if (!fs.existsSync(usersFilePath)) return;

    const raw = fs.readFileSync(usersFilePath, "utf8");

    const users = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(users)) return;

    let changed = false;

    for (const u of users) {

      if (!u || typeof u !== "object") continue;

      // address normalization

      if (

        !u.address ||

        typeof u.address !== "object" ||

        Array.isArray(u.address)

      ) {

        u.address = { country: "", city: "", addressLine: "" };

        changed = true;

      } else {

        const addr = u.address;

        for (const k of ["country", "city", "addressLine"]) {

          if (addr[k] === undefined) {

            addr[k] = "";

            changed = true;

          } else if (addr[k] !== null && typeof addr[k] !== "string") {

            addr[k] = String(addr[k]);

            changed = true;

          }

        }

      }

      // socials normalization

      if (

        !u.socials ||

        typeof u.socials !== "object" ||

        Array.isArray(u.socials)

      ) {

        u.socials = {

          website: "",

          linkedin: "",

          github: "",

          twitter: "",

          instagram: "",

          telegram: "",

        };

        changed = true;

      } else {

        for (const k of [

          "website",

          "linkedin",

          "github",

          "twitter",

          "instagram",

          "telegram",

        ]) {

          if (u.socials[k] === undefined) {

            u.socials[k] = "";

            changed = true;

          } else if (u.socials[k] && typeof u.socials[k] !== "string") {

            u.socials[k] = String(u.socials[k]);

            changed = true;

          }

        }

      }

      // location normalization

      if (

        !u.location ||

        typeof u.location !== "object" ||

        Array.isArray(u.location)

      ) {

        u.location = { lat: null, lng: null };

        changed = true;

      } else {

        const lat = u.location.lat;

        const lng = u.location.lng;

        const nlat =

          lat === null || lat === undefined || isNaN(Number(lat))

            ? null

            : Number(lat);

        const nlng =

          lng === null || lng === undefined || isNaN(Number(lng))

            ? null

            : Number(lng);

        if (!u.location || u.location.lat !== nlat || u.location.lng !== nlng) {

          u.location = { lat: nlat, lng: nlng };

          changed = true;

        }

      }

      // default bio

      if (typeof u.bio !== "string") {

        u.bio = "";

        changed = true;

      }

    }

    if (changed) {

      fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2));

      logInfo(

        "[migrate] Added missing address/socials/location fields to users"

      );

    }

  } catch (e) {

    logError("[migrate] Failed ensuring user contact fields", e);

  }

})();



// Migration: move existing resourceAlbum_<resourceId>_<n>.* files into /uploads/resources/<resourceId>/

(function migrateResourcesUploadsToSubfolders() {

  try {

    if (!fs.existsSync(resourcesFilePath)) return;

    const raw = fs.readFileSync(resourcesFilePath, "utf8");

    const resources = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(resources)) return;

    let changed = false;

    for (const mat of resources) {

      if (!mat || !mat.id) continue;

      if (!Array.isArray(mat.images) || mat.images.length === 0) continue;

      const mid = mat.id;

      const resourceFolder = path.join(UPLOADS_DIR, "resources", mid);

      ensureDir(resourceFolder);

      const migrateOne = (p) => {

        if (!p || typeof p !== "string") return p;

        const idx = p.indexOf("/uploads/");

        if (idx === -1) return p;

        const rel = p.slice(idx + "/uploads/".length).replace(/^[\\/]+/, "");

        if (rel.toLowerCase().startsWith(`resources/${mid}`.toLowerCase()))

          return p;

        const base = path.basename(rel);

        const src = path.join(UPLOADS_DIR, base);

        const dst = path.join(resourceFolder, base);

        try {

          if (fs.existsSync(src) && !fs.existsSync(dst)) {

            fs.renameSync(src, dst);

            changed = true;

          }

        } catch (_) {}

        return `/uploads/resources/${mid}/${base}`;

      };

      let updated = false;

      mat.images = mat.images.map((img) => {

        if (typeof img === "string") {

          const nu = migrateOne(img);

          if (nu !== img) updated = true;

          return nu;

        }

        if (img && typeof img === "object" && img.file) {

          const old = img.file;

          const nu = migrateOne(old);

          if (nu !== old) {

            updated = true;

            return { ...img, file: nu };

          }

          return img;

        }

        return img;

      });

      if (updated) changed = true;

    }

    if (changed) {

      try {

        fs.writeFileSync(resourcesFilePath, JSON.stringify(resources, null, 2));

        logInfo(

          "[migrate] resource uploads moved under /uploads/resources/<id>/"

        );

      } catch (e) {

        logError("[migrate] Failed writing migrated resources file", e);

      }

    }

  } catch (e) {

    logError("[migrate] failed moving resource uploads to subfolders", e);

  }

})();



// Startup migration: ensure each project has projectDomain field (string)

(function ensureProjectDomainField() {

  try {

    if (!fs.existsSync(projectsFilePath)) return;

    const raw = fs.readFileSync(projectsFilePath, "utf8");

    if (!raw) return;

    const arr = JSON.parse(raw);

    if (!Array.isArray(arr)) return;

    let changed = false;

    for (const p of arr) {

      if (p && typeof p === "object" && p.projectDomain === undefined) {

        p.projectDomain = "";

        changed = true;

      }

    }

    if (changed) {

      fs.writeFileSync(projectsFilePath, JSON.stringify(arr, null, 2));

      logInfo("[migrate] Added missing projectDomain field to projects");

    }

  } catch (e) {

    logError("[migrate] Failed ensuring projectDomain field", e);

  }

})();



// Startup migration: ensure every activity has an 'id' and normalized fields

(function migrateActivitiesOnBoot() {

  try {

    if (!fs.existsSync(activitysFilePath)) return;

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const arr = raw ? JSON.parse(raw) : [];

    let changed = false;

    const seen = new Set();

    for (let i = 0; i < arr.length; i++) {

      const a = arr[i] || {};

      if (!a.id || typeof a.id !== "string" || !a.id.trim()) {

        a.id = uuidv4();

        changed = true;

      }

      // De-duplicate accidental duplicate IDs

      if (seen.has(a.id)) {

        a.id = uuidv4();

        changed = true;

      }

      seen.add(a.id);

      // Normalize project id casing

      if (a.projectid && !a.projectID) {

        a.projectID = a.projectid;

        delete a.projectid;

        changed = true;

      }

      // Ensure schedule object is consistent

      ensureSchedule(a);

    }

    if (changed) {

      fs.writeFileSync(activitysFilePath, JSON.stringify(arr, null, 2));

      // Migration log suppressed

    }

  } catch (e) {

    // Migration error suppressed

  }

})();



// Startup migration: fix activity album files saved as 'activityAlbum_undefined_*'

(function migrateUndefinedActivityAlbumSync() {

  try {

    if (!fs.existsSync(activitysFilePath)) return;

    const uploadsDir = UPLOADS_DIR;

    const legacyUploadsDir = path.join(__dirname, "..", "uploads");

    ensureDir(uploadsDir);



    const json = JSON.parse(fs.readFileSync(activitysFilePath, "utf8") || "[]");



    function ensureInCanonical(name) {

      const target = path.join(uploadsDir, name);

      if (fs.existsSync(target)) return target;

      const legacy = path.join(legacyUploadsDir, name);

      if (fs.existsSync(legacy)) {

        fs.mkdirSync(path.dirname(target), { recursive: true });

        try {

          fs.renameSync(legacy, target);

        } catch (_) {}

        return target;

      }

      return null;

    }



    function listExistingIndexForActivity(actId) {

      const files = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : [];

      let maxNum = 0;

      const re = new RegExp(`^activityAlbum_${actId}_([0-9]+)\\.[^.]+$`, "i");

      for (const f of files) {

        const m = f.match(re);

        if (m) maxNum = Math.max(maxNum, Number(m[1] || 0));

      }

      return maxNum;

    }



    let jsonChanged = false;

    const referenced = new Set();

    for (const a of json) {

      if (!a || !a.id) continue;

      const arrays = [

        Array.isArray(a.images) ? a.images : [],

        Array.isArray(a.imageAlbum) ? a.imageAlbum : [],

      ];

      for (const arr of arrays) {

        for (let i = 0; i < arr.length; i++) {

          const item = arr[i];

          let p =

            typeof item === "object" && item !== null ? item.file || "" : item;

          if (!p) continue;

          if (!p.startsWith("/uploads/")) {

            const idx = p.indexOf("/uploads/");

            if (idx >= 0) p = p.slice(idx);

          }

          const name = p.replace(/^\/?uploads\//, "");

          if (name) referenced.add(name);

          ensureInCanonical(name);



          if (/^activityAlbum_undefined_/i.test(name)) {

            const ext = path.extname(name) || "";

            let next = listExistingIndexForActivity(a.id) + 1;

            let newName = `activityAlbum_${a.id}_${next}${ext}`;

            while (fs.existsSync(path.join(uploadsDir, newName))) {

              next += 1;

              newName = `activityAlbum_${a.id}_${next}${ext}`;

            }

            const oldFull = path.join(uploadsDir, name);

            if (fs.existsSync(oldFull)) {

              try {

                fs.renameSync(oldFull, path.join(uploadsDir, newName));

              } catch (_) {}

              const newPath = `/uploads/${newName}`;

              if (typeof item === "object" && item !== null) {

                item.file = newPath;

              } else {

                arr[i] = newPath;

              }

              jsonChanged = true;

              referenced.add(newName);

              referenced.delete(name);

            }

          }

        }

      }

    }



    function quarantineUndefinedLeftover(dir) {

      try {

        if (!fs.existsSync(dir)) return;

        const files = fs.readdirSync(dir);

        const orphanDir = path.join(uploadsDir, "orphaned");

        fs.mkdirSync(orphanDir, { recursive: true });

        for (const f of files) {

          if (/^activityAlbum_undefined_/i.test(f)) {

            if (!referenced.has(f)) {

              const from = path.join(dir, f);

              const to = path.join(orphanDir, f);

              try {

                fs.renameSync(from, to);

                // Migration log suppressed

              } catch (_) {}

            }

          }

        }

      } catch (_) {}

    }



    quarantineUndefinedLeftover(uploadsDir);

    // Note: Do not quarantine legacy root files here; the subsequent migration handles them.



    if (jsonChanged) {

      fs.writeFileSync(activitysFilePath, JSON.stringify(json, null, 2));

      // Migration log suppressed

    }

  } catch (e) {

    // Migration error suppressed

  }

})();



// Migration: consolidate legacy a1-backend/uploads (if exists) into canonical root uploads structure

// Moves known pattern files to /uploads/projects/<pid>/ or /uploads/activitys/<aid>/ keeping names.

(function migrateLegacyBackendUploads() {

  try {

    // Consider both legacy locations:

    // 1) backend-local uploads (a1-backend/uploads) which is now canonical

    // 2) root-level uploads (../uploads relative to backend) as legacy to migrate

    const legacyDir = path.join(__dirname, "..", "uploads");

    if (!fs.existsSync(legacyDir)) return; // nothing to migrate

    const entries = fs.readdirSync(legacyDir);

    if (!entries.length) return;

    let moved = 0;

    ensureDir(UPLOADS_DIR);

    for (const name of entries) {

      const legacyFull = path.join(legacyDir, name);

      if (!fs.statSync(legacyFull).isFile()) continue;

      // Patterns

      let m;

      if ((m = name.match(/^projectAlbum_([a-f0-9-]{6,})_/i))) {

        const pid = m[1];

        const destDir = path.join(UPLOADS_DIR, "projects", pid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^projectDoc_([a-f0-9-]{6,})_/i))) {

        const pid = m[1];

        const destDir = path.join(UPLOADS_DIR, "projects", pid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^projectCoverImage_([a-f0-9-]{6,})_/i))) {

        const pid = m[1];

        const destDir = path.join(UPLOADS_DIR, "projects", pid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^activityAlbum_([a-f0-9-]{6,})_/i))) {

        const aid = m[1];

        const destDir = path.join(UPLOADS_DIR, "activities", aid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^activityDoc_([a-f0-9-]{6,})_/i))) {

        const aid = m[1];

        const destDir = path.join(UPLOADS_DIR, "activities", aid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      // Resources

      if ((m = name.match(/^resourceDoc_([a-f0-9-]{6,})_/i))) {

        const mid = m[1];

        const destDir = path.join(UPLOADS_DIR, "resources", mid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^resourceAlbum_([a-f0-9-]{6,})_/i))) {

        const mid = m[1];

        const destDir = path.join(UPLOADS_DIR, "resources", mid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      if ((m = name.match(/^resourceCover_([a-f0-9-]{6,})/i))) {

        const mid = m[1];

        const destDir = path.join(UPLOADS_DIR, "resources", mid);

        ensureDir(destDir);

        const destFull = path.join(destDir, name);

        if (!fs.existsSync(destFull)) {

          try {

            fs.renameSync(legacyFull, destFull);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      

      // User avatars: keep at root to preserve URL compatibility (/uploads/userAvatar_...)

      if (/^userAvatar_/i.test(name)) {

        const rootCandidate = path.join(UPLOADS_DIR, name);

        if (!fs.existsSync(rootCandidate)) {

          try {

            fs.renameSync(legacyFull, rootCandidate);

            moved++;

          } catch (_) {}

        }

        continue;

      }

      // Leave others (avatars, resources) in root uploads already handled by previous migrations; move them only if not present

      // If file not matched and not already existing in root uploads, move to root

      const rootCandidate = path.join(UPLOADS_DIR, name);

      if (!fs.existsSync(rootCandidate)) {

        try {

          fs.renameSync(legacyFull, rootCandidate);

          moved++;

        } catch (_) {}

      }

    }

    if (moved)

      logInfo(

        `[migrate] moved ${moved} legacy backend upload files to canonical structure`

      );

    // Attempt cleanup: if legacy directory now empty, remove it; otherwise, list leftovers for manual review

    try {

      const remain = fs.readdirSync(legacyDir).filter((n) => {

        try {

          return fs.statSync(path.join(legacyDir, n)).isFile();

        } catch {

          return false;

        }

      });

      if (!remain.length) {

        fs.rmdirSync(legacyDir);

        logInfo("[cleanup] removed empty legacy root uploads directory");

      } else {

        logInfo(`(legacy uploads retained ${remain.length} leftover file(s))`);

        for (const fname of remain) {

          try {

            const fpath = path.join(legacyDir, fname);

            logInfo(`[legacy-leftover] ${fpath}`);

          } catch (_) {}

        }

      }

    } catch (e) {

      logDebug("[cleanup] could not remove legacy uploads dir", e.message);

    }

  } catch (e) {

    logError("[migrate] failed consolidating legacy backend uploads", e);

  }

})();



// Interactions helpers extracted

import {

  toggleLike,

  getLikes,

  addComment,

  getComments,

  enrichWithInteractions,

  readJSON,

  writeJSON,

} from "./utils/interactions.js";



// Schedule helpers extracted

import {

  ensureSchedule,

  recomputeMilestoneDatesForProject,

  adjustActivityRootFinishFromTasks,

  adjustProjectPlannedStartToEarliestActivity,

  adjustProjectPlannedFinishToLatestActivity,

  mapMilestoneToTask,

  mapTaskToMilestone,

} from "./utils/schedule.js";



// Migration: ensure existing activities' root end/finish dates are not earlier than their latest task endDate

(function migrateActivityRootFinishFromTasks() {

  try {

    if (!fs.existsSync(activitysFilePath)) return;

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    if (!raw) return;

    const acts = JSON.parse(raw);

    if (!Array.isArray(acts)) return;

    let changed = false;

    for (const a of acts) {

      if (!a) continue;

      const before = a.finishDate || a.endDate;

      const beforePf = a?.schedule?.plannedFinishDate;

      const updated = adjustActivityRootFinishFromTasks(a);

      if (updated) {

        changed = true;

        logInfo(

          "[migrate] expanded activity end date",

          a.id,

          before,

          "->",

          a.finishDate,

          "plannedFinishDate",

          beforePf,

          "->",

          a?.schedule?.plannedFinishDate

        );

      }

    }

    if (changed) {

      fs.writeFileSync(activitysFilePath, JSON.stringify(acts, null, 2));

    }

  } catch (e) {

    logError("[migrate] adjustActivityRootFinishFromTasks failed", e);

  }

})();



// On boot: recompute milestone plannedDate for all projects based on current mappings

(async function recomputeMilestonesOnBoot() {

  try {

    const [projectsRaw, actsRaw] = await Promise.all([

      fs.promises.readFile(projectsFilePath, "utf8").catch(() => "[]"),

      fs.promises.readFile(activitysFilePath, "utf8").catch(() => "[]"),

    ]);

    const projects = projectsRaw ? JSON.parse(projectsRaw) : [];

    const acts = actsRaw ? JSON.parse(actsRaw) : [];

    let anyChanged = false;

    for (let i = 0; i < projects.length; i++) {

      const p = projects[i];

      const before = Array.isArray(p?.schedule?.milestones)

        ? p.schedule.milestones.map((m) => m?.plannedDate || null).join("|")

        : "";

      const actsForProject = acts.filter(

        (a) =>

          String(a.projectID || a.projectId || a.projectid) === String(p.id)

      );

      recomputeMilestoneDatesForProject(p, actsForProject);

      // Auto-correct plannedStartDate if needed

      const beforeStart = p?.schedule?.plannedStartDate || null;

      const didAdjust = adjustProjectPlannedStartToEarliestActivity(

        p,

        actsForProject

      );

      const afterStart = p?.schedule?.plannedStartDate || null;

      if (didAdjust && beforeStart !== afterStart) anyChanged = true;

      // Auto-correct plannedFinishDate if needed

      const beforeFinish = p?.schedule?.plannedFinishDate || null;

      const didAdjustFinish = adjustProjectPlannedFinishToLatestActivity(

        p,

        actsForProject

      );

      const afterFinish = p?.schedule?.plannedFinishDate || null;

      if (didAdjustFinish && beforeFinish !== afterFinish) anyChanged = true;

      const after = Array.isArray(p?.schedule?.milestones)

        ? p.schedule.milestones.map((m) => m?.plannedDate || null).join("|")

        : "";

      if (before !== after) anyChanged = true;

      projects[i] = p;

    }

    if (anyChanged) {

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

    }

  } catch (e) {

    console.error("Failed to recompute milestones on boot", e);

  }

})();



// Export helper for tests (backward-compat)

export { adjustActivityRootFinishFromTasks, deleteInboxItemsByItemId };





app.post("/api/projects", (req, res) => {

  const projects = JSON.parse(fs.readFileSync(projectsFilePath));

  const newProject = {

    id: uuidv4(),

    projectname: req.body.projectname,

    client: req.body.client,

    coverimage: req.body.coverimage,

    imageAlbum: req.body.imageAlbum || [],

    createdAt: new Date().toISOString(), // ???????????????? ???????????? ?????????? ??????????

  };

  projects.push(newProject);

  fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));

  res.status(201).json(newProject);

});





// Simple admin audit endpoint (no auth added yet ??? add JWT/role checks if needed)

app.get("/admin/audit/uploads", (req, res) => {

  try {

    const loadJson = (p) => {

      try {

        if (!fs.existsSync(p)) return [];

        return JSON.parse(fs.readFileSync(p, "utf8") || "[]");

      } catch {

        return [];

      }

    };

    const slideshowPath = path.join(__dirname, "..", "slideshow.json");

    let slideshow = null;

    try {

      if (fs.existsSync(slideshowPath))

        slideshow = JSON.parse(fs.readFileSync(slideshowPath, "utf8") || "{}");

    } catch {

      slideshow = null;

    }

    const data = {

      projects: loadJson(projectsFilePath),

      activities: loadJson(activitysFilePath),

      resources: loadJson(resourcesFilePath),

      users: loadJson(usersFilePath),

      slideshow,

    };

    const audit = performUploadsAudit({ uploadsDir: UPLOADS_DIR, data });

    res.json(audit);

  } catch (e) {

    res.status(500).json({ error: "audit_failed", message: e.message });

  }

});



// Prune orphan uploads with optional dryRun (default true). Adds structured JSON log line per run.

app.post("/admin/uploads/prune", express.json(), (req, res) => {

  try {

    const dryRun =

      (req.query.dryRun || req.body.dryRun || "true").toString() === "true";

    const started = Date.now();

    // Reuse loading logic from audit endpoint

    const loadJson = (p) => {

      try {

        if (!fs.existsSync(p)) return [];

        return JSON.parse(fs.readFileSync(p, "utf8") || "[]");

      } catch {

        return [];

      }

    };

    const slideshowPath = path.join(__dirname, "..", "slideshow.json");

    let slideshow = null;

    try {

      if (fs.existsSync(slideshowPath))

        slideshow = JSON.parse(fs.readFileSync(slideshowPath, "utf8") || "{}");

    } catch {

      slideshow = null;

    }

    const data = {

      projects: loadJson(projectsFilePath),

      activities: loadJson(activitysFilePath),

      resources: loadJson(resourcesFilePath),

      users: loadJson(usersFilePath),

      slideshow,

    };

    const audit = performUploadsAudit({ uploadsDir: UPLOADS_DIR, data });

    const orphans = Array.isArray(audit.orphan)

      ? audit.orphan

      : audit.orphanFiles || [];

    const deleted = [];

    let totalBytes = 0;

    if (!dryRun) {

      for (const rel of orphans) {

        const full = path.join(UPLOADS_DIR, rel);

        try {

          if (fs.existsSync(full)) {

            const st = fs.statSync(full);

            fs.unlinkSync(full);

            deleted.push(rel);

            totalBytes += st.size || 0;

          }

        } catch (err) {

          console.warn("Failed to delete orphan", rel, err.message);

        }

      }

    }

    const result = {

      dryRun,

      ts: new Date(started).toISOString(),

      durationMs: Date.now() - started,

      orphanCount: orphans.length,

      toDelete: dryRun ? orphans : deleted,

      deletedCount: dryRun ? 0 : deleted.length,

      freedBytes: dryRun ? 0 : totalBytes,

      auditSummary: {

        referencedCount: audit.referenced?.length || 0,

        missingCount: audit.missing?.length || 0,

      },

    };

    try {

      const logsDir = path.join(process.cwd(), "a1-backend", "logs");

      if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

      fs.appendFileSync(

        path.join(logsDir, "prune.log"),

        JSON.stringify({ event: "uploads.prune", ...result }) + "\n"

      );

    } catch (logErr) {

      console.warn("Failed writing prune log", logErr.message);

    }

    res.json(result);

  } catch (e) {

    console.error("prune error", e);

    res.status(500).json({ error: "prune_failed", message: e.message });

  }

});



// ???????????? ???????? ??????????????

app.get("/public/users", (req, res) => {

  fs.readFile(usersFilePath, "utf8", (err, data) => {

    if (err)

      return res.status(500).json({ message: "Error reading users file" });

    try {

      const users = data ? JSON.parse(data) : [];

      res.json(users);

    } catch (parseError) {

      res.status(500).json({ message: "Error parsing users data" });

    }

  });

});



// ???????????? ?????????????? ???? ?????????? ??????

app.get("/public/users/:userId", (req, res) => {

  const { userId } = req.params;

  fs.readFile(usersFilePath, "utf8", (err, data) => {

    if (err)

      return res.status(500).json({ message: "Error reading users file" });

    try {

      const users = data ? JSON.parse(data) : [];

      const user = users.find((u) => u.id === userId);

      if (!user) {

        return res.status(404).json({ message: "User not found" });

      }

      // Remove sensitive data

      const { password, ...safeUser } = user;

      res.json(safeUser);

    } catch (parseError) {

      res.status(500).json({ message: "Error parsing users data" });

    }

  });

});



// DISABLED: Labor endpoints removed (labor field removed from activities)

/*

app.post(

  "/activitys/:id/labor",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const activityId = req.params.id;

    let laborRow = req.body;



    try {

      // ???????????? ???????? ???????????????? ?? ??????????????

      const activitysData = await fs.promises.readFile(

        activitysFilePath,

        "utf8"

      );

      let activitys = activitysData ? JSON.parse(activitysData) : [];

      const usersData = await fs.promises.readFile(usersFilePath, "utf8");

      let users = usersData ? JSON.parse(usersData) : [];



      const activity = activitys.find((a) => a.id === activityId);

      if (!activity)

        return res.status(404).json({ error: "Activity not found" });



      if (!activity.labor) activity.labor = [];

      // ?????????? ???????? ?????????? ????????

      laborRow.rowNumber = activity.labor.length + 1;

      activity.labor.push(laborRow);



      // ?????????? ?????????? ?? ?????????? ???????? ?????????? ???? ?????????? ???????? + ?????? ?????????? userId ?????? ?????? ????????

      if (laborRow.userEmail) {

        const user = users.find((u) => u.email === laborRow.userEmail);

        if (user) {

          // attach userId to labor row for easier lookups on frontend

          laborRow.user = user.id;



          if (!activity.laborUserIds) activity.laborUserIds = [];

          // ?????????????? ???? ???????????? ?????? ????????

          if (!activity.laborUserIds.includes(user.id)) {

            activity.laborUserIds.push(user.id);

          }



          // ?????? ?????? ???????????? ???? ?????????????? ??????????

          if (!Array.isArray(user.activities)) user.activities = [];

          if (!user.activities.includes(activityId)) {

            user.activities.push(activityId);

          }

        }

      }



      // Upsert per-role assignments for this labor user (if we resolved a user)

      try {

        if (laborRow && (laborRow.user || laborRow.userEmail)) {

          const roleName = String(laborRow.role || "").trim();

          const targetUserId = laborRow.user ? String(laborRow.user) : null;

          const targetEmail =

            !targetUserId && laborRow.userEmail

              ? String(laborRow.userEmail)

              : null;

          const now = new Date().toISOString();

          if (!Array.isArray(activity.assignments)) activity.assignments = [];

          const touch = (r) => {

            const idx = activity.assignments.findIndex((a) => {

              const sameRole =

                String(a?.role || "").toLowerCase() === String(r).toLowerCase();

              if (!sameRole) return false;

              const uid =

                a?.targetUserId != null ? String(a.targetUserId) : undefined;

              const em =

                a?.targetEmail != null

                  ? String(a.targetEmail).toLowerCase()

                  : undefined;

              if (targetUserId != null && uid != null)

                return uid === targetUserId;

              if (targetEmail != null && em != null)

                return em === String(targetEmail).toLowerCase();

              // if target unresolved both sides, treat role-only as candidate

              return targetUserId == null && targetEmail == null;

            });

            const base = {

              role: String(r),

              status: "public",

              targetUserId: targetUserId,

              targetEmail: targetEmail,

              assignedByUserId: req.user?.id || null,

              assignedByName: req.user?.username || req.user?.email || null,

              createdAt: now,

              updatedAt: now,

            };

            if (idx === -1) activity.assignments.push(base);

            else

              activity.assignments[idx] = {

                ...activity.assignments[idx],

                ...base,

                createdAt: activity.assignments[idx].createdAt || now,

                updatedAt: now,

              };

          };

          // Only create assignment for a specific labor role label (skip generic 'labor')

          if (roleName && roleName.toLowerCase() !== "labor") {

            touch(roleName);

          }

        }

      } catch {}



      // persist changes on both activity and users (profile update)

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(activitys, null, 2)

      );

      await fs.promises.writeFile(

        usersFilePath,

        JSON.stringify(users, null, 2)

      );

      res.json({

        success: true,

        labor: activity.labor,

        laborUserIds: activity.laborUserIds || [],

      });

    } catch (err) {

      res.status(500).json({ error: "Error saving labor data" });

    }

  }

);

*/



app.post("/projects", async (req, res) => {

  const newProject = req.body;



  try {

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");

    let users = [];



    if (usersData) {

      users = JSON.parse(usersData);

    }



    let clientExists = users.find((user) => user.email === newProject.client);



    if (!clientExists) {

      const newUser = {

        id: uuidv4(),

        username: "",

        password: "",

        email: newProject.client,

        role: "user",

        // Add other user properties if needed

      };

      users.push(newUser);

      await fs.promises.writeFile(

        usersFilePath,

        JSON.stringify(users, null, 2)

      );

      clientExists = newUser;

    }



    const projectsData = await fs.promises.readFile(projectsFilePath, "utf8");

    let projects = [];



    if (projectsData) {

      projects = JSON.parse(projectsData);

    }



    newProject.client = clientExists.id;

    newProject.id = ProjectImageID;

    newProject.createdAt = new Date().toISOString();

    // PMP schedule defaults

    newProject.schedule = ensureSchedule(newProject).schedule;

    // capture creator info (request sender)

    try {

      const authHeader = req.headers["authorization"]; // optional

      if (authHeader && typeof authHeader === "string") {

        const token = authHeader.split(" ")[1];

        if (token) {

          const decoded = jwt.verify(token, secretKey);

          const creatorEmail = decoded?.email || null;

          newProject.creatorEmail = creatorEmail;

          const creatorUser = users.find((u) => u.email === creatorEmail);

          if (creatorUser) newProject.creatorId = creatorUser.id;

        }

      }

    } catch (e) {

      /* ignore */

    }

    // Add assignment & inbox (default pending/private) similar to activities

    newProject.assignment = {

      status: "pending",

      masking: "pending",

      visibility: "private",

      targetUserId: clientExists.id,

      targetEmail: clientExists.email,

      createdAt: new Date().toISOString(),

    };

    try {

      const inboxItems = readInbox();

      const newItem = {

        id: uuidv4(),

        type: "project",

        itemId: newProject.id,

        toEmail: clientExists.email,

        fromEmail: null,

        masking: "pending",

        createdAt: new Date().toISOString(),

      };

      inboxItems.push(newItem);

      writeInbox(inboxItems);

      try {

        sendInboxEmail(newItem);

      } catch (_) {}

    } catch (e) {

      console.error("Failed to create project inbox item", e);

    }

    projects.push(newProject);



    await fs.promises.writeFile(

      projectsFilePath,

      JSON.stringify(projects, null, 2)

    );



    res

      .status(200)

      .json({ message: "Project added successfully!", project: newProject });

  } catch (err) {

    console.error("Error reading or writing files:", err);

    res.status(500).json({ error: "Error processing the data" });

  }

  updateID(); // Update the ProjectImageID for each upload

});



app.get("/public/projects", (req, res) => {

  fs.readFile(projectsFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading projects file" });

    }



    try {

      const projects = data ? JSON.parse(data) : [];

      // Exclude hidden items from public listing entirely (no name/link leak)

      const visible = projects.filter(

        (p) =>

          !p.visibility ||

          p.visibility === "public" ||

          p.visibility === "private"

      );

      const masked = visible.map((p) =>

        applyMasking(p, "project", { publicView: true })

      );

      res.json(masked);

    } catch (parseError) {

      console.error("Error parsing projects file:", parseError);

      res.status(500).json({ message: "Error processing projects data" });

    }

  });

});



app.get("/projects", authenticateToken, (req, res) => {

  fs.readFile(projectsFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading projects file" });

    }



    try {

      const projects = data ? JSON.parse(data) : [];

      const userEmail = req.user?.email;

      const filtered = projects.filter((p) => {

        if (

          !p.visibility ||

          p.visibility === "public" ||

          p.visibility === "private"

        )

          return true; // legacy default

        if (p.visibility === "hidden") {

          const isAdmin = (req.user?.role || "").toLowerCase() === "admin";

          if (isAdmin) return true;

          // owner/creator only (include Project Owner stakeholder)

          if (p.creatorEmail && p.creatorEmail === userEmail) return true;

          if (p.ownerEmail && p.ownerEmail === userEmail) return true;

          if (

            Array.isArray(p.stakeholders) &&

            p.stakeholders.some((s) => {

              const role = (s.role || "").toLowerCase();

              const email = s?.assignment?.targetEmail || s?.email;

              return role.includes("project owner") && email === userEmail;

            })

          )

            return true;

          return false;

        }

        return true;

      });

      const isAdmin = (req.user?.role || "").toLowerCase() === "admin";

      const masked = filtered.map((p) =>

        applyMasking(p, "project", {

          viewerEmail: userEmail,

          viewerIsAdmin: isAdmin,

        })

      );

      res.json(masked);

    } catch (parseError) {

      console.error("Error parsing projects file:", parseError);

      res.status(500).json({ message: "Error processing projects data" });

    }

  });

});



app.get("/projects/:id", async (req, res) => {

  const projectId = req.params.id;

  try {

    const data = await fs.promises.readFile(projectsFilePath, "utf8");

    const projects = data ? JSON.parse(data) : [];

    const project = ensureSchedule(projects.find((p) => p.id === projectId));

    if (!project) return res.status(404).send("Project not found");

    // If hidden, only admin or creator/owner (including Project Owner stakeholder) can access detail

    if (project.visibility === "hidden") {

      try {

        const authHeader = req.headers["authorization"];

        let viewerEmail = null;

        let isAdmin = false;

        if (authHeader) {

          const token = authHeader.split(" ")[1];

          if (token) {

            const decoded = jwt.verify(token, secretKey);

            viewerEmail = decoded?.email || null;

            try {

              const usersRaw = await fs.promises.readFile(

                usersFilePath,

                "utf8"

              );

              const users = usersRaw ? JSON.parse(usersRaw) : [];

              const u = users.find((x) => x.email === viewerEmail);

              isAdmin = (u?.role || "").toLowerCase() === "admin";

            } catch (_) {}

          }

        }

        const allowed =

          isAdmin ||

          (project.creatorEmail && project.creatorEmail === viewerEmail) ||

          (project.ownerEmail && project.ownerEmail === viewerEmail) ||

          (Array.isArray(project.stakeholders) &&

            project.stakeholders.some((s) => {

              const role = (s.role || "").toLowerCase();

              const email = s?.assignment?.targetEmail || s?.email;

              return role.includes("project owner") && email === viewerEmail;

            }));

        if (!allowed) return res.status(404).send("Project not found");

      } catch (_) {

        return res.status(404).send("Project not found");

      }

    }

    // Optional: self-heal plannedStartDate on read (non-destructive unless drifted)

    try {

      const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");

      const acts = actsRaw ? JSON.parse(actsRaw) : [];

      const actsForProject = acts.filter(

        (a) =>

          String(a.projectID || a.projectId || a.projectid) ===

          String(projectId)

      );

      const adjusted = adjustProjectPlannedStartToEarliestActivity(

        project,

        actsForProject

      );

      if (adjusted) {

        const idx = projects.findIndex((p) => p.id === projectId);

        if (idx !== -1) {

          projects[idx] = project;

          await fs.promises.writeFile(

            projectsFilePath,

            JSON.stringify(projects, null, 2)

          );

        }

      }

    } catch (_) {}

    try {

      let viewerEmail = null;

      let isAdmin = false;

      const authHeader = req.headers["authorization"];

      if (authHeader) {

        const token = authHeader.split(" ")[1];

        if (token) {

          const decoded = jwt.verify(token, secretKey);

          viewerEmail = decoded?.email || null;

          try {

            const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");

            const users = usersRaw ? JSON.parse(usersRaw) : [];

            const u = users.find((x) => x.email === viewerEmail);

            isAdmin = (u?.role || "").toLowerCase() === "admin";

          } catch (_) {}

        }

      }

      const masked = applyMasking(project, "project", {

        viewerEmail,

        viewerIsAdmin: isAdmin,

      });

      return res.json(enrichWithInteractions(masked, "project"));

    } catch (e) {

      const masked = applyMasking(project, "project", { publicView: true });

      return res.json(enrichWithInteractions(masked, "project"));

    }

  } catch (err) {

    console.error("Error reading projects file:", err);

    res.status(500).json({ error: "Error processing the project data" });

  }

});



app.delete(

  "/projects/:id",

  authenticateToken,

  requireProjectDeletePermission(),

  async (req, res) => {

    const { id } = req.params;



    try {

      // 1) Remove project from projects.json

      const data = await fs.promises.readFile(projectsFilePath, "utf8");

      let projects = data ? JSON.parse(data) : [];

      const projectExists = projects.some((project) => project.id === id);

      if (!projectExists) {

        return res.status(404).json({ message: "Project not found" });

      }

      projects = projects.filter((project) => project.id !== id);

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );



      // 2) Nullify references in related collections (activities, resources)

      try {

        // Activities: set projectID to null where matches

        const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");

        let acts = actsRaw ? JSON.parse(actsRaw) : [];

        let actsChanged = false;

        acts = acts.map((a) => {

          const cur = a?.projectID ?? a?.projectId ?? a?.projectid;

          if (String(cur) === String(id)) {

            const next = { ...a, projectID: null };

            // keep legacy variants in sync

            if (next.projectId !== undefined) next.projectId = null;

            if (next.projectid !== undefined) next.projectid = null;

            actsChanged = true;

            return next;

          }

          return a;

        });

        if (actsChanged) {

          await fs.promises.writeFile(

            activitysFilePath,

            JSON.stringify(acts, null, 2)

          );

        }

      } catch (e) {

        console.warn(

          "[projects][delete] failed to unlink activities:",

          e.message

        );

      }

      try {

        // Resources

        const matsRaw = await fs.promises.readFile(resourcesFilePath, "utf8");

        let mats = matsRaw ? JSON.parse(matsRaw) : [];

        let matsChanged = false;

        mats = mats.map((m) => {

          if (String(m?.projectID) === String(id)) {

            matsChanged = true;

            return { ...m, projectID: null };

          }

          return m;

        });

        if (matsChanged) {

          await fs.promises.writeFile(

            resourcesFilePath,

            JSON.stringify(mats, null, 2)

          );

        }

      } catch (e) {

        console.warn(

          "[projects][delete] failed to unlink resources:",

          e.message

        );

      }

      

      return res.status(200).json({

        message: "Project deleted successfully!",

        unlinked: { activities: true, resources: true },

      });

    } catch (err) {

      console.error("Error reading or writing projects file:", err);

      res.status(500).json({ error: "Error processing the project data" });

    }

  }

);



app.put(

  "/projects/:id",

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

    } = req.body || {};



    try {

      const data = await fs.promises.readFile(projectsFilePath, "utf8");

      const projects = JSON.parse(data);



      const projectIndex = projects.findIndex((project) => project.id === id);

      if (projectIndex === -1) {

        return res.status(404).json({ message: "Project not found" });

      }



      if (projectname) projects[projectIndex].projectname = projectname;

      // Allow explicit clearing of cover image when client sends null; only set when non-empty string

      if (coverimage === null) {

        // Attempt to remove existing cover file(s) from disk

        try {

          const existing = projects[projectIndex].coverimage;

          if (existing && typeof existing === "string") {

            const fileName = existing.split("/").pop();

            const projectFolder = path.join(UPLOADS_DIR, "projects", id);

            if (fileName) {

              const filePath = path.join(projectFolder, fileName);

              if (fs.existsSync(filePath)) {

                fs.unlinkSync(filePath);

              }

            }

            // Also remove any stale variant with different extension (projectCoverImage_<id>_1.*)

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

        } catch (e) {

          console.warn(

            "[projects][PUT clear cover] file removal failed",

            e.message

          );

        }

        projects[projectIndex].coverimage = null;

      } else if (typeof coverimage === "string" && coverimage.trim()) {

        projects[projectIndex].coverimage = coverimage;

      }

      if (projectDomain !== undefined) {

        const prev = projects[projectIndex].projectDomain;

        projects[projectIndex].projectDomain = String(projectDomain ?? "");

        logInfo(

          `[projects][PUT ${id}] projectDomain: '${prev}' -> '${projects[projectIndex].projectDomain}'`

        );

      }

      // Update address if provided

      if (incomingAddress !== undefined) {

        projects[projectIndex].address = String(incomingAddress || "");

      }

      // Update location if provided (normalize to {lat,lng} numbers or nulls)

      if (

        incomingLocation !== undefined &&

        typeof incomingLocation === "object"

      ) {

        const lat = Number(incomingLocation.lat);

        const lng = Number(incomingLocation.lng);

        const nlat = Number.isFinite(lat) ? lat : null;

        const nlng = Number.isFinite(lng) ? lng : null;

        projects[projectIndex].location = { lat: nlat, lng: nlng };

      }

      // Merge description sections if provided

      if (incomingDescription && typeof incomingDescription === "object") {

        const allowedKeys = [

          "Objectives",

          "Scope",

          "Deliverables",

          "SuccessCriteria",

          "TimelineResources",

          "OtherInformation",

        ];

        projects[projectIndex].description = {

          ...(projects[projectIndex].description || {}),

        };

        for (const k of allowedKeys) {

          if (k in incomingDescription) {

            projects[projectIndex].description[k] = String(

              incomingDescription[k] ?? ""

            );

          }

        }

      }

      // Merge & persist schedule updates (including milestones and activity mapping)

      if (incomingSchedule && typeof incomingSchedule === "object") {

        // Normalize milestone date fields to plannedDate for consistency

        const scheduleCopy = { ...incomingSchedule };

        if (Array.isArray(scheduleCopy.milestones)) {

          scheduleCopy.milestones = scheduleCopy.milestones.map((m) => ({

            ...m,

            name: m.name || m.title || "",

            plannedDate: m.plannedDate || m.endDate || m.date || null,

          }));

        }

        // Validate that planned/actual windows are not inverted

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

              return res; // early return on invalid planned window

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

        // Enforce planned window covers all activities if both provided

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



        // New rule: if plannedStartDate is provided, it must be <= earliest activity start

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

        // If client sends milestones explicitly we treat them as canonical and will rebuild tasks from them.

        const clientProvidedMilestones = Array.isArray(scheduleCopy.milestones);

        if (clientProvidedMilestones) {

          // Ignore any tasks payload from client to avoid overriding milestone values during ensureSchedule

          if (scheduleCopy.tasks) delete scheduleCopy.tasks;

        }

        // Shallow merge top-level schedule props, with nested merges for common sub-objects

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

        // CRITICAL: ?????? milestones ???? ???????????? ???????????? tasks ???????? ???? ?????????? ???????? ??????????????? ???? ensureSchedule ???? tasks ?????????? ???????????? ????????????? ???? ??????????????????

        if (

          clientProvidedMilestones &&

          Array.isArray(merged.tasks) &&

          merged.tasks.length

        ) {

          logDebug(

            `[schedule] clearing ${merged.tasks.length} legacy tasks because client milestones are canonical`

          );

          merged.tasks = [];

        }

        // Normalize milestones/tasks but keep extra fields like activityMilestoneMap intact

        let ensured = ensureSchedule({ schedule: merged }).schedule;

        if (clientProvidedMilestones) {

          try {

            const beforeNames = (merged.milestones || [])

              .map((m) => m.name)

              .join(" | ");

            const taskNames = (merged.tasks || [])

              .map((t) => t.name)

              .join(" | ");

            logDebug(

              `[schedule] task names pre-ensure (should be empty if milestones canonical): ${taskNames}`

            );

            const afterNames = (ensured.milestones || [])

              .map((m) => m.name)

              .join(" | ");

            logDebug(`[schedule] names before ensure: ${beforeNames}`);

            logDebug(`[schedule] names after ensure : ${afterNames}`);

          } catch (_) {}

          logInfo(

            `[schedule][PUT /projects/${id}] Incoming ${

              merged.milestones?.length || 0

            } milestones -> ensured ${ensured.milestones?.length}`

          );

        }

        // If milestones came from client, rebuild tasks from those milestones explicitly (avoid tasks overriding milestone names/dates)

        if (clientProvidedMilestones) {

          ensured.tasks = (ensured.milestones || [])

            .map((m) => mapMilestoneToTask(m))

            .filter(Boolean);

        }

        // Track last schedule update timestamp for easier debugging of persistence issues

        try {

          ensured.lastUpdatedAt = new Date().toISOString();

        } catch (_) {}

        projects[projectIndex].schedule = ensured;



        // Recompute milestone dates from assigned activities latest finish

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

          // Auto-adjust plannedStartDate if it's after earliest activity start

          const adjusted = adjustProjectPlannedStartToEarliestActivity(

            projects[projectIndex],

            actsForProject

          );

          // Auto-adjust plannedFinishDate if it's before latest activity finish

          const adjustedFinish = adjustProjectPlannedFinishToLatestActivity(

            projects[projectIndex],

            actsForProject

          );



        } catch (e) {

          console.error("recompute milestones failed", e);

        }

      }

      if (Array.isArray(stakeholders)) {

        const { stake: allowedStakeholderRoles, team: allowedTeamRoles } =

          getAllowedRolesForProject(projects[projectIndex]);

        // Validate single Project Owner rule (exactly one allowed in incoming)

        const incoming = Array.isArray(stakeholders) ? stakeholders : [];

        const ownersInIncoming = incoming.filter(

          (s) => s && String(s.role || "").toLowerCase() === "project owner"

        );

        if (ownersInIncoming.length > 1) {

          return res.status(409).json({ error: "multiple_owners_not_allowed" });

        }

        // Validate roles: disallow 'System' manual assignment; allow custom roles

        for (const s of incoming) {

          if (!s) continue;

          const r = String(s.role || "").trim();

          const rl = r.toLowerCase();

          if (rl === "system") {

            return res

              .status(400)

              .json({ error: "system_role_not_assignable" });

          }

        }

        // Persist incoming as-is (no legacy client rows)

        projects[projectIndex].stakeholders = incoming.map((s) => ({

          ...s,

        }));

      }



      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );



      // Always include projectDomain explicitly to help frontend when empty string

      res.status(200).json({

        message: "Project updated successfully!",

        project: {

          ...projects[projectIndex],

          projectDomain: projects[projectIndex].projectDomain ?? "",

        },

      });

    } catch (err) {

      console.error("Error updating project:", err);

      res.status(500).json({ error: "Error processing the project data" });

    }

  }

);



// Explicitly remove a project's cover image (sets coverimage to null)

app.delete(

  "/projects/:id/cover",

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

      // Remove physical file(s)

      try {

        const existing = projects[idx].coverimage;

        if (existing && typeof existing === "string") {

          const fileName = existing.split("/").pop();

          const projectFolder = path.join(UPLOADS_DIR, "projects", id);

          if (fileName) {

            const filePath = path.join(projectFolder, fileName);

            if (fs.existsSync(filePath)) {

              fs.unlinkSync(filePath);

            }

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

      } catch (e) {

        console.warn("[projects][DELETE cover] file removal failed", e.message);

      }

      projects[idx].coverimage = null;

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

      return res.json({ success: true, project: projects[idx] });

    } catch (e) {

      console.error("[DELETE /projects/:id/cover] failed", e);

      return res

        .status(500)

        .json({ success: false, error: "Failed removing cover image" });

    }

  }

);



// Update only description sections (partial)

app.put(

  "/projects/:id/description",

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

        // Legacy key kept for backward compatibility; will be migrated to RisksAssumptions

        "TimelineResources",

        "RisksAssumptions",

        "OtherInformation",

      ];

      const current = projects[idx].description || {};

      const updated = { ...current };

      for (const k of allowedKeys) {

        if (k in incomingDescription) {

          updated[k] = String(incomingDescription[k] ?? "");

        }

      }

      // Migration: if only legacy key present, move it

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

      console.error("[description][update] failed", e);

      return res.status(500).json({ error: "failed_updating_description" });

    }

  }

);



// Update project schedule core fields

app.put(

  "/projects/:id/schedule",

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

      // Validate planned/actual windows if both sides provided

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



      // New rule: if plannedStartDate is provided, it must be <= earliest activity start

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

      // Auto-adjust plannedStartDate if it's after earliest activity start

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

      } catch (e) {

        console.error("auto-adjust plannedStartDate failed", e);

      }

      return res.json({ success: true, schedule: projects[idx].schedule });

    } catch (e) {

      console.error("update schedule failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Milestones CRUD

app.post(

  "/projects/:id/schedule/milestones",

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

      // mirror to tasks with start/end mapping

      projects[idx].schedule.tasks = (projects[idx].schedule.milestones || [])

        .map(mapMilestoneToTask)

        .filter(Boolean);

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

      return res.json({ success: true, milestone: m });

    } catch (e) {

      console.error("create milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.put(

  "/projects/:id/schedule/milestones/:mid",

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

      const up = req.body || {};

      list[mIdx] = { ...list[mIdx], ...up };

      // mirror to tasks

      projects[idx].schedule.tasks = (projects[idx].schedule.milestones || [])

        .map(mapMilestoneToTask)

        .filter(Boolean);

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

      return res.json({ success: true, milestone: list[mIdx] });

    } catch (e) {

      console.error("update milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.delete(

  "/projects/:id/schedule/milestones/:mid",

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

      console.error("delete milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Tasks CRUD (alias of milestones) for projects

app.post(

  "/projects/:id/schedule/tasks",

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

      console.error("create project task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.put(

  "/projects/:id/schedule/tasks/:tid",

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

      // allow legacy plannedDate by mapping to endDate if provided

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

      console.error("update project task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.delete(

  "/projects/:id/schedule/tasks/:tid",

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

      console.error("delete project task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// ----- Activity Schedule API (mirror of Project) -----

// Get activity schedule

app.get("/activitys/:id/schedule", async (req, res) => {

  const { id } = req.params;

  try {

    const raw = await fs.promises.readFile(activitysFilePath, "utf8");

    const list = raw ? JSON.parse(raw) : [];

    const act = list.find((a) => a.id === id);

    if (!act) return res.status(404).json({ error: "activity_not_found" });

    ensureSchedule(act);

    return res.json(act.schedule);

  } catch (e) {

    console.error("get activity schedule failed", e);

    return res.status(500).json({ error: "server_error" });

  }

});



// Update activity schedule core fields

app.put(

  "/activitys/:id/schedule",

  authenticateToken,

  requireActivityEditPermission(),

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

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const s = list[idx].schedule;

      // Validate planned/actual windows if both sides provided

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

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      // Also update related project's milestone dates based on mapping

      try {

        const projectsRaw = await fs.promises.readFile(

          projectsFilePath,

          "utf8"

        );

        const projects = projectsRaw ? JSON.parse(projectsRaw) : [];

        const projId =

          list[idx].projectID || list[idx].projectId || list[idx].projectid;

        const pIdx = projects.findIndex((p) => String(p.id) === String(projId));

        if (pIdx !== -1) {

          const actsForProject = list.filter(

            (a) =>

              String(a.projectID || a.projectId || a.projectid) ===

              String(projId)

          );

          recomputeMilestoneDatesForProject(projects[pIdx], actsForProject);

          adjustProjectPlannedStartToEarliestActivity(

            projects[pIdx],

            actsForProject

          );

          adjustProjectPlannedFinishToLatestActivity(

            projects[pIdx],

            actsForProject

          );

          await fs.promises.writeFile(

            projectsFilePath,

            JSON.stringify(projects, null, 2)

          );

        }

      } catch (e) {

        console.error("post-activity-schedule recompute failed", e);

      }

      return res.json({ success: true, schedule: s });

    } catch (e) {

      console.error("update activity schedule failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Activity milestones CRUD

app.post(

  "/activitys/:id/schedule/milestones",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const { id } = req.params;

    const { name, wbsId, plannedDate, actualDate, status, notes } =

      req.body || {};

    if (!name) return res.status(400).json({ error: "name_required" });

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const m = {

        id: uuidv4(),

        name: String(name),

        wbsId: wbsId ? String(wbsId) : null,

        plannedDate: plannedDate || null,

        actualDate: actualDate || null,

        status: status ? String(status) : "planned",

        notes: notes ? String(notes) : "",

      };

      list[idx].schedule.milestones.push(m);

      list[idx].schedule.tasks = (list[idx].schedule.milestones || [])

        .map(mapMilestoneToTask)

        .filter(Boolean);

      adjustActivityRootFinishFromTasks(list[idx]);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true, milestone: m });

    } catch (e) {

      console.error("create activity milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.put(

  "/activitys/:id/schedule/milestones/:mid",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const { id, mid } = req.params;

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const ms = list[idx].schedule.milestones;

      const mIdx = ms.findIndex((m) => m.id === mid);

      if (mIdx === -1)

        return res.status(404).json({ error: "milestone_not_found" });

      ms[mIdx] = { ...ms[mIdx], ...(req.body || {}) };

      list[idx].schedule.tasks = (list[idx].schedule.milestones || [])

        .map(mapMilestoneToTask)

        .filter(Boolean);

      adjustActivityRootFinishFromTasks(list[idx]);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true, milestone: ms[mIdx] });

    } catch (e) {

      console.error("update activity milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.delete(

  "/activitys/:id/schedule/milestones/:mid",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const { id, mid } = req.params;

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const ms = list[idx].schedule.milestones || [];

      list[idx].schedule.milestones = ms.filter((m) => m.id !== mid);

      list[idx].schedule.tasks = (list[idx].schedule.milestones || [])

        .map(mapMilestoneToTask)

        .filter(Boolean);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true });

    } catch (e) {

      console.error("delete activity milestone failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Tasks CRUD (alias of milestones) for activities

app.post(

  "/activitys/:id/schedule/tasks",

  authenticateToken,

  requireActivityEditPermission(),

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

      assignees,

    } = req.body || {};

    if (!name) return res.status(400).json({ error: "name_required" });

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const t = {

        id: uuidv4(),

        name: String(name),

        wbsId: wbsId ? String(wbsId) : null,

        startDate: startDate || null,

        endDate: endDate || plannedDate || null,

        actualDate: actualDate || null,

        status: status ? String(status) : "planned",

        notes: notes ? String(notes) : "",

        assignees: Array.isArray(assignees)

          ? assignees

              .map((a) => (typeof a === "string" ? a.trim() : ""))

              .filter((a) => a)

          : [],

      };

      list[idx].schedule.tasks.push(t);

      list[idx].schedule.milestones = (list[idx].schedule.tasks || [])

        .map(mapTaskToMilestone)

        .filter(Boolean);

      adjustActivityRootFinishFromTasks(list[idx]);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true, task: t });

    } catch (e) {

      console.error("create activity task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.put(

  "/activitys/:id/schedule/tasks/:tid",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const { id, tid } = req.params;

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const ts = list[idx].schedule.tasks;

      const tIdx = ts.findIndex((m) => m.id === tid);

      if (tIdx === -1) return res.status(404).json({ error: "task_not_found" });

      const up = req.body || {};

      if (up.plannedDate && !up.endDate) up.endDate = up.plannedDate;

      if (up.assignees) {

        if (!Array.isArray(up.assignees) && typeof up.assignees === "string") {

          up.assignees = up.assignees

            .split(",")

            .map((s) => s.trim())

            .filter(Boolean);

        }

        if (Array.isArray(up.assignees)) {

          up.assignees = up.assignees

            .map((a) => (typeof a === "string" ? a.trim() : ""))

            .filter((a) => a);

        } else {

          delete up.assignees; // ignore invalid

        }

      }

      ts[tIdx] = { ...ts[tIdx], ...up };

      list[idx].schedule.milestones = (list[idx].schedule.tasks || [])

        .map(mapTaskToMilestone)

        .filter(Boolean);

      adjustActivityRootFinishFromTasks(list[idx]);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true, task: ts[tIdx] });

    } catch (e) {

      console.error("update activity task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



app.delete(

  "/activitys/:id/schedule/tasks/:tid",

  authenticateToken,

  requireActivityEditPermission(),

  async (req, res) => {

    const { id, tid } = req.params;

    try {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const idx = list.findIndex((a) => a.id === id);

      if (idx === -1)

        return res.status(404).json({ error: "activity_not_found" });

      ensureSchedule(list[idx]);

      const ts = list[idx].schedule.tasks || [];

      const next = ts.filter((m) => m.id !== tid);

      list[idx].schedule.tasks = next;

      list[idx].schedule.milestones = next

        .map(mapTaskToMilestone)

        .filter(Boolean);

      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(list, null, 2)

      );

      return res.json({ success: true });

    } catch (e) {

      console.error("delete activity task failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Add or create stakeholder by name & role

app.post(

  "/projects/:id/stakeholders",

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

      // Enforce allowed roles based on projectDomain (used for defaulting category when missing)

      const { stake: allowedStakeholderRoles, team: allowedTeamRoles } =

        getAllowedRolesForProject(projects[pIdx]);

      // Find existing user by username (case-insensitive) or email

      let user = users.find(

        (u) =>

          (u.username && u.username.toLowerCase() === name.toLowerCase()) ||

          (u.email && u.email.toLowerCase() === name.toLowerCase())

      );

      if (!user) {

        // create new user (minimal)

        user = {

          id: uuidv4(),

          username: name,

          email: `${name.replace(/\s+/g, "").toLowerCase()}@placeholder.local`,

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

      // Enforce at most one Project Owner

      const roleStr = String(role || "").trim();

      const roleLower = roleStr.toLowerCase();

      // Disallow assigning System via API (must be auto-assigned by server if ever used)

      if (roleLower === "system") {

        return res.status(400).json({ error: "system_role_not_assignable" });

      }

      // Accept custom roles as well (keep 'System' blocked)

      if (!roleStr)

        return res.status(400).json({ error: "invalid_stakeholder_role" });



      // Check for existing Project Owner in both stakeholders AND team

      const stakeholdersList = Array.isArray(projects[pIdx].stakeholders)

        ? projects[pIdx].stakeholders

        : [];

      const teamList = Array.isArray(projects[pIdx].team)

        ? projects[pIdx].team

        : [];

      const allMembers = [...stakeholdersList, ...teamList];



      // Check for existing Project Owner in both stakeholders AND team

      const hasSameRole = others.find(

        (s) => s.userId === user.id && String(s.role || "") === roleStr

      );

      if (hasSameRole)

        return res

          .status(200)

          .json({ stakeholder: hasSameRole, project: projects[pIdx] });

      // Normalize/derive category: honor provided value when valid, otherwise infer from role sets

      let categoryNorm = null;

      try {

        const c = String(category || "")

          .trim()

          .toLowerCase();

        if (c === "stakeholder" || c === "team" || c === "custom") {

          categoryNorm = c;

        }

      } catch (_) {}

      if (!categoryNorm) {

        const inStake = allowedStakeholderRoles

          .map((r) => String(r || "").toLowerCase())

          .includes(roleLower);

        const inTeam = allowedTeamRoles

          .map((r) => String(r || "").toLowerCase())

          .includes(roleLower);

        // If ambiguous or custom, prefer team unless it's clearly a stakeholder role

        // But if neither matches, keep null (UI will infer); front-end sends explicit category now.

        categoryNorm = inStake ? "stakeholder" : inTeam ? "team" : categoryNorm;

      }



      const stakeholder = {

        id: uuidv4(),

        userId: user.id,

        name: user.username || user.email,

        role: roleStr,

        ...(categoryNorm ? { category: categoryNorm } : {}),

        assignment: {

          status: "pending",

          masking: "pending",

          createdAt: new Date().toISOString(),

        },

      };

      // If the creator is the same as the assignee, default to public

      try {

        const reqUser = req.user || {};

        const isSelfCreate =

          (user.id != null && String(user.id) === String(reqUser.id)) ||

          (user.email &&

            String(user.email).toLowerCase() ===

              String(reqUser.email || "").toLowerCase());

        if (isSelfCreate) stakeholder.assignment.status = "public";

      } catch (_) {}

      others.push(stakeholder);

      // rebuild list (no client row)

      projects[pIdx].stakeholders = [...others];

      // Create inbox item for stakeholder (project role assignment)

      try {

        const inboxItems = readInbox();

        const newItem = {

          id: uuidv4(),

          type: "projectAssignment",

          itemId: projects[pIdx].id,

          stakeholderId: stakeholder.id,

          role: stakeholder.role || null,

          toEmail: user.email,

          fromEmail: req.user?.email || null,

          fromUserId: req.user?.id || null,

          masking: stakeholder?.assignment?.status || "pending",

          createdAt: new Date().toISOString(),

        };

        inboxItems.push(newItem);

        writeInbox(inboxItems);

        try {

          sendInboxEmail(newItem);

        } catch (_) {}

      } catch (ie) {

        console.error("Failed to create inbox item for stakeholder:", ie);

      }

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

      // Combine stakeholders and team for response

      const responseProject = {

        ...projects[pIdx],

        stakeholders: [

          ...(Array.isArray(projects[pIdx].stakeholders)

            ? projects[pIdx].stakeholders

            : []),

          ...(Array.isArray(projects[pIdx].team) ? projects[pIdx].team : []),

        ],

      };

      return res.status(201).json({ stakeholder, project: responseProject });

    } catch (e) {

      console.error("add stakeholder error", e);

      return res.status(500).json({ error: "failed_to_add_stakeholder" });

    }

  }

);



// Update stakeholder notes (responsibilities, achievements/results, skills/tools)

app.patch(

  "/projects/:projectId/stakeholders/:stakeholderId/notes",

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

      if (!Array.isArray(project.stakeholders))

        return res.status(404).json({ error: "no_stakeholders" });

      const sIdx = project.stakeholders.findIndex(

        (s) => s.id === stakeholderId

      );

      if (sIdx === -1)

        return res.status(404).json({ error: "stakeholder_not_found" });



      const current = project.stakeholders[sIdx] || {};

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

      project.stakeholders[sIdx] = updated;

      projects[pIdx] = project;

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(projects, null, 2)

      );

      return res.json({ stakeholder: updated, projectId });

    } catch (e) {

      console.error("update stakeholder notes failed", e);

      return res.status(500).json({ error: "server_error" });

    }

  }

);



// Update stakeholder role

app.patch(

  "/projects/:projectId/stakeholders/:stakeholderId/role",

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

      if (!Array.isArray(project.stakeholders))

        return res.status(404).json({ error: "no_stakeholders" });

      const sIdx = project.stakeholders.findIndex(

        (s) => s.id === stakeholderId

      );

      if (sIdx === -1)

        return res.status(404).json({ error: "stakeholder_not_found" });

      const roleStr = String(role || "").trim();

      const roleLower = roleStr.toLowerCase();

      // Disallow system

      if (roleLower === "system")

        return res.status(400).json({ error: "system_role_not_assignable" });

      // Check permissions for Project Owner role changes

      const current = project.stakeholders[sIdx] || {};

      const currentRoleLower = String(current.role || "").toLowerCase();

      const requester = req.user || {};

      const requesterIsAdmin =

        String(requester.role || "").toLowerCase() === "admin";



      // If editing Project Owner role, only Admin or the current Project Owner can do it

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

      // Allowed roles

      // Allow custom roles (except 'System')

      if (!roleStr)

        return res.status(400).json({ error: "invalid_stakeholder_role" });

      // Single-owner rule

      const ownerTaken = project.stakeholders.some(

        (s, i) =>

          i !== sIdx &&

          s.role &&

          String(s.role).toLowerCase() === "project owner"

      );

      if (roleLower === "project owner" && ownerTaken)

        return res.status(409).json({ error: "owner_already_exists" });

      // Prevent duplicate role for same user on another row

      const curUserId = project.stakeholders[sIdx].userId || null;

      if (

        curUserId &&

        project.stakeholders.some(

          (s, i) =>

            i !== sIdx &&

            s.userId === curUserId &&

            String(s.role || "") === roleStr

        )

      ) {

        return res.status(409).json({ error: "duplicate_role_for_user" });

      }

      // Apply role change

      const sRow = project.stakeholders[sIdx];

      sRow.role = roleStr;

      sRow.updatedAt = new Date().toISOString();

      // Assignment status rule:

      // - If the stakeholder themself edits their own role -> public

      // - If someone else edits another user's role -> pending

      try {

        const requester = req.user || {};

        const isSelf =

          (sRow.userId != null &&

            String(sRow.userId) === String(requester.id)) ||

          (sRow.assignment?.targetEmail || sRow.email || "").toLowerCase() ===

            String(requester.email || "").toLowerCase();

        if (!sRow.assignment) sRow.assignment = {};

        sRow.assignment.status = isSelf ? "public" : "pending";

        sRow.assignment.updatedAt = new Date().toISOString();

      } catch (_) {}

      project.stakeholders[sIdx] = sRow;

      list[pIdx] = project;

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(list, null, 2)

      );

      // Enqueue assignment announcement for role update

      try {

        const sRowNow = project.stakeholders[sIdx];

        let toEmail = sRowNow?.assignment?.targetEmail || null;

        if (!toEmail && sRowNow?.userId) {

          try {

            const usersRaw = fs.readFileSync(usersFilePath, "utf8");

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

            itemId: project.id,

            stakeholderId: sRowNow.id,

            role: sRowNow.role || null,

            toEmail,

            fromEmail: req.user?.email || null,

            masking: sRowNow.assignment?.status || "pending",

            createdAt: new Date().toISOString(),

          };

          items.push(newItem);

          writeInbox(items);

          try {

            sendInboxEmail(newItem);

          } catch (_) {}

        }

      } catch (_) {}

      return res.json({ stakeholder: project.stakeholders[sIdx], projectId });

    } catch (e) {

      console.error("update stakeholder role failed", e);

      return res

        .status(500)

        .json({ error: "failed_to_update_stakeholder_role" });

    }

  }

);



// Helper to combine stakeholders and team arrays

function combineStakeholders(project) {

  const a = Array.isArray(project?.stakeholders) ? project.stakeholders : [];

  const b = Array.isArray(project?.team) ? project.team : [];

  return [...a, ...b];

}



// Delete stakeholder

app.delete(

  "/projects/:projectId/stakeholders/:stakeholderId",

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



      // Check in both stakeholders and team arrays

      let item = null;

      let container = null;



      if (Array.isArray(project.stakeholders)) {

        item = project.stakeholders.find((s) => s.id === stakeholderId);

        if (item) container = "stakeholders";

      }



      if (!item && Array.isArray(project.team)) {

        item = project.team.find((s) => s.id === stakeholderId);

        if (item) container = "team";

      }



      if (!item)

        return res.status(404).json({ error: "stakeholder_not_found" });



      // Forbid deleting Project Owner row

      if (String(item.role || "").toLowerCase() === "project owner") {

        return res.status(403).json({ error: "cannot_delete_project_owner" });

      }



      // Remove from appropriate container

      if (container === "stakeholders") {

        project.stakeholders = project.stakeholders.filter(

          (s) => s.id !== stakeholderId

        );

      } else if (container === "team") {

        project.team = project.team.filter((s) => s.id !== stakeholderId);

      }



      list[pIdx] = project;

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(list, null, 2)

      );



      // Return combined stakeholders so frontend can update properly

      const combined = combineStakeholders(project);

      return res.json({ success: true, stakeholders: combined });

    } catch (e) {

      console.error("delete stakeholder failed", e);

      return res.status(500).json({ error: "failed_to_delete_stakeholder" });

    }

  }

);



// Change stakeholder user (used for reassigning Project Owner)

app.patch(

  "/projects/:projectId/stakeholders/:stakeholderId/user",

  authenticateToken,

  requireProjectEditPermission(),

  async (req, res) => {

    const { projectId, stakeholderId } = req.params;

    const { name } = req.body || {};

    if (!name || !String(name).trim())

      return res.status(400).json({ error: "name_required" });

    try {

      const raw = await fs.promises.readFile(projectsFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      const pIdx = list.findIndex((p) => p.id === projectId);

      if (pIdx === -1)

        return res.status(404).json({ error: "project_not_found" });

      const project = list[pIdx];

      if (!Array.isArray(project.stakeholders))

        return res.status(404).json({ error: "no_stakeholders" });

      const sIdx = project.stakeholders.findIndex(

        (s) => s.id === stakeholderId

      );

      if (sIdx === -1)

        return res.status(404).json({ error: "stakeholder_not_found" });



      const current = project.stakeholders[sIdx] || {};

      const currentRoleLower = String(current.role || "").toLowerCase();

      // Only allow this endpoint for Project Owner rows

      if (currentRoleLower !== "project owner") {

        return res.status(400).json({ error: "only_for_project_owner" });

      }



      // Permission: only Admin or the current owner user can change the owner user

      const requester = req.user || {};

      const requesterIsAdmin =

        String(requester.role || "").toLowerCase() === "admin";

      const requesterIsCurrentOwner =

        (requester.id != null &&

          String(requester.id) === String(current.userId)) ||

        (requester.email || "").toLowerCase() ===

          String(

            current?.assignment?.targetEmail || current.email || ""

          ).toLowerCase();

      if (!requesterIsAdmin && !requesterIsCurrentOwner) {

        return res.status(403).json({ error: "forbidden_change_owner_user" });

      }



      // Resolve or create the new user by name (username/email semantics like POST /stakeholders)

      const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");

      let users = usersRaw ? JSON.parse(usersRaw) : [];

      let user = users.find(

        (u) =>

          (u.username &&

            u.username.toLowerCase() === String(name).toLowerCase()) ||

          (u.email && u.email.toLowerCase() === String(name).toLowerCase())

      );

      if (!user) {

        user = {

          id: uuidv4(),

          username: String(name),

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



      // Update stakeholder's user linkage

      const updated = {

        ...current,

        userId: user.id,

        name: user.username || user.email,

        assignment: {

          ...(current.assignment || {}),

          targetUserId: user.id,

          targetEmail: user.email,

          status:

            String(requester.id || "") === String(user.id) ||

            (requester.email || "").toLowerCase() ===

              String(user.email || "").toLowerCase()

              ? "public"

              : "pending",

          updatedAt: new Date().toISOString(),

        },

        updatedAt: new Date().toISOString(),

      };

      project.stakeholders[sIdx] = updated;

      list[pIdx] = project;

      await fs.promises.writeFile(

        projectsFilePath,

        JSON.stringify(list, null, 2)

      );



      // Add inbox item for new owner assignment (project role assignment)

      try {

        const inboxItems = readInbox();

        const newItem = {

          id: uuidv4(),

          type: "projectAssignment",

          itemId: project.id,

          stakeholderId: updated.id,

          role: updated.role || null,

          toEmail: user.email,

          fromEmail: requester.email || null,

          fromUserId: requester.id || null,

          masking: updated.assignment.status,

          createdAt: new Date().toISOString(),

        };

        inboxItems.push(newItem);

        writeInbox(inboxItems);

        try {

          sendInboxEmail(newItem);

        } catch (_) {}

      } catch (_) {}



      return res.json({ stakeholder: updated, projectId });

    } catch (e) {

      console.error("update stakeholder user failed", e);

      return res

        .status(500)

        .json({ error: "failed_to_update_stakeholder_user" });

    }

  }

);



app.delete("/projects/:id/images", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const { imagePaths } = req.body;

  try {

    const data = await fs.promises.readFile(projectsFilePath, "utf8");

    const projects = JSON.parse(data);

    const projectIndex = projects.findIndex((p) => p.id === id);

    if (projectIndex === -1) {

      return res.status(404).json({ message: "Project not found" });

    }



    const before = projects[projectIndex].imageAlbum || [];

    const keep = [];

    for (const entry of before) {

      let filePathStr = null;

      if (typeof entry === "object" && entry !== null)

        filePathStr = entry.file || null;

      else if (typeof entry === "string") filePathStr = entry;

      if (filePathStr && imagePaths.includes(filePathStr)) {

        // attempt physical deletion

        safeRemoveUpload(filePathStr);

        continue; // skip retaining

      }

      keep.push(entry);

    }

    projects[projectIndex].imageAlbum = keep;



    await fs.promises.writeFile(

      projectsFilePath,

      JSON.stringify(projects, null, 2)

    );

    res

      .status(200)

      .json({ message: "Images deleted successfully!", removed: imagePaths });

  } catch (err) {

    console.error("Error deleting images:", err);

    res.status(500).json({ error: "Error processing the request" });

  }

});



// Delete project documents

app.delete("/projects/:id/documents", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const { docPaths } = req.body; // array of file URLs to remove

  try {

    const data = await fs.promises.readFile(projectsFilePath, "utf8");

    const projects = JSON.parse(data);

    const projectIndex = projects.findIndex((p) => p.id === id);

    if (projectIndex === -1) {

      return res.status(404).json({ message: "Project not found" });

    }

    const current = projects[projectIndex].documents || [];

    const toRemove = new Set(Array.isArray(docPaths) ? docPaths : []);

    projects[projectIndex].documents = current.filter((d) => {

      const p = typeof d === "string" ? d : d.file;

      return !toRemove.has(p);

    });

    // Optionally delete files from disk (best-effort)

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

    res.json({ success: true, project: projects[projectIndex] });

  } catch (err) {

    console.error("Error deleting documents:", err);

    res.status(500).json({ error: "Error deleting documents" });

  }

});



// Delete activity documents

app.delete("/activitys/:id/documents", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const { docPaths } = req.body; // array of file URLs to remove

  try {

    const raw = await fs.promises.readFile(activitysFilePath, "utf8");

    const activitys = raw ? JSON.parse(raw) : [];

    const idx = activitys.findIndex((a) => a.id === id);

    if (idx === -1) {

      return res.status(404).json({ message: "Activity not found" });

    }

    const current = activitys[idx].documents || [];

    const toRemove = new Set(Array.isArray(docPaths) ? docPaths : []);

    activitys[idx].documents = current.filter((d) => {

      const p = typeof d === "string" ? d : d.file;

      return !toRemove.has(p);

    });

    // Optionally delete files from disk (best-effort)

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

      activitysFilePath,

      JSON.stringify(activitys, null, 2)

    );

    res.json({ success: true, activity: activitys[idx] });

  } catch (err) {

    console.error("Error deleting activity documents:", err);

    res.status(500).json({ error: "Error deleting documents" });

  }

});



// Delete resource documents

app.delete("/resources/:id/documents", authenticateToken, async (req, res) => {

  try {

    const { id } = req.params;

    const { docPaths } = req.body; // array of file URLs to remove

    const data = await fs.promises.readFile(resourcesFilePath, "utf8");

    const resources = JSON.parse(data);

    const mIndex = resources.findIndex((m) => m.id === id);

    if (mIndex === -1) {

      return res.status(404).json({ message: "Resource not found" });

    }

    const current = resources[mIndex].documents || [];

    const toRemove = new Set(Array.isArray(docPaths) ? docPaths : []);

    resources[mIndex].documents = current.filter((d) => {

      const p = typeof d === "string" ? d : d.file;

      return !toRemove.has(p);

    });

    // Optionally delete files from disk

    for (const d of current) {

      const p = typeof d === "string" ? d : d.file;

      if (toRemove.has(p)) {

        const rel = p.replace(/^\/??uploads\//, "");

        const full = path.join(UPLOADS_DIR, rel);

        try {

          if (fs.existsSync(full)) await fs.promises.unlink(full);

        } catch (_) {}

      }

    }

    await fs.promises.writeFile(

      resourcesFilePath,

      JSON.stringify(resources, null, 2)

    );

    res.json({ success: true, resource: resources[mIndex] });

  } catch (err) {

    console.error("Error deleting resource documents:", err);

    res.status(500).json({ error: "Error deleting documents" });

  }

});





const uploadsDir = UPLOADS_DIR;

ensureDir(uploadsDir);



// Ensure inbox data file exists

if (!fs.existsSync(inboxFilePath)) {

  try {

    fs.mkdirSync(path.dirname(inboxFilePath), { recursive: true });

    fs.writeFileSync(inboxFilePath, JSON.stringify([], null, 2));

  } catch (e) {

    console.error("Failed to init inbox file:", e);

  }

}



// Delete all inbox items related to a specific content

function deleteInboxItemsByItemId(itemId, type) {

  try {

    const items = readInbox();

    const filteredItems = items.filter(

      (item) => !(item.itemId === itemId && item.type === type)

    );

    const removedCount = items.length - filteredItems.length;

    if (removedCount > 0) {

      writeInbox(filteredItems);

    }

    return removedCount;

  } catch (e) {

    console.error("Error deleting inbox items:", e);

    return 0;

  }

}



// Create inbox item (assignment)

app.post("/inbox", authenticateToken, async (req, res) => {

  try {

    const { toEmail, type, itemId, message, role } = req.body || {};

    if (!toEmail || !type || !itemId) {

      return res

        .status(400)

        .json({ error: "toEmail, type and itemId are required" });

    }



    const items = readInbox();

    const item = {

      id: uuidv4(),

      toEmail,

      fromEmail: req.user?.email || null,

      type, // e.g., 'project' | 'activity' | 'resource' | 'post'

      itemId,

      role: role || null, // Add role field from request

      message: message || null,

      masking: "pending", // Use masking only: public | private | masked | pending | rejected

      createdAt: new Date().toISOString(),

      readBy: [], // userIds who have read (DM compatible)

    };

    items.push(item);

    writeInbox(items);

    try {

      sendInboxEmail(item);

    } catch (_) {}

    res.status(201).json(item);

  } catch (e) {

    console.error("/inbox create error", e);

    res.status(500).json({ error: "failed_to_create_inbox_item" });

  }

});



// Get current user's inbox

app.get("/inbox", authenticateToken, async (req, res) => {

  try {

    const email = req.user?.email;

    if (!email) return res.status(401).json({ error: "unauthorized" });

    const emailLower = email.toLowerCase().trim();

    const items = readInbox();

    const status = (req.query.status || "").toString();



    // Load users to resolve current userId (for cases where targetUserId is stored instead of email or email changed)

    let currentUserId = null;

    try {

      const usersRaw = fs.readFileSync(usersFilePath, "utf8");

      const users = usersRaw ? JSON.parse(usersRaw) : [];

      const u = users.find(

        (us) => (us.email || "").toLowerCase() === emailLower

      );

      if (u) currentUserId = u.id;

    } catch (_) {

      /* ignore */

    }



    // Initial filter by direct toEmail match (case-insensitive)

    let userItems = items.filter(

      (i) => (i.toEmail || "").toLowerCase().trim() === emailLower

    );



    // We'll enrich below anyway; pre-load entity datasets now for secondary relevance checks

    let projects = [],

      activitys = [],

      resources = [];

    try {

      projects = JSON.parse(fs.readFileSync(projectsFilePath, "utf8"));

    } catch (_) {}

    try {

      activitys = JSON.parse(fs.readFileSync(activitysFilePath, "utf8"));

    } catch (_) {}

    try {

      resources = JSON.parse(fs.readFileSync(resourcesFilePath, "utf8"));

    } catch (_) {}



    const projectsById = projects.reduce((m, p) => {

      m[p.id] = p;

      return m;

    }, {});

    const activitysById = activitys.reduce((m, a) => {

      m[a.id] = a;

      return m;

    }, {});

    const resourcesById = resources.reduce((m, x) => {

      m[x.id] = x;

      return m;

    }, {});



    // Secondary pass: include items where user is assignment target by userId/email (covers legacy or updated email scenarios)

    const extra = [];

    for (const item of items) {

      if (userItems.includes(item)) continue; // already included

      // Follow notifications -> match by toUserId

      if (item.type === "follow") {

        if (currentUserId && item.toUserId && item.toUserId === currentUserId) {

          extra.push(item);

          continue;

        }

      }

      // Stakeholder specific match

      if (

        item.type === "projectStakeholder" ||

        item.type === "projectAssignment"

      ) {

        const proj = projectsById[item.itemId];

        if (proj && Array.isArray(proj.stakeholders)) {

          const sh = proj.stakeholders.find((s) => s.id === item.stakeholderId);

          if (

            sh &&

            ((sh.userId && sh.userId === currentUserId) ||

              (sh.assignment &&

                (sh.assignment.targetUserId === currentUserId ||

                  (sh.assignment.targetEmail || "").toLowerCase() ===

                    emailLower)))

          ) {

            extra.push(item);

            continue;

          }

        }

      } else {

        const ent =

          item.type === "project"

            ? projectsById[item.itemId]

            : item.type === "activity"

            ? activitysById[item.itemId]

            : item.type === "resource"

            ? resourcesById[item.itemId]

            : null;

        if (ent && ent.assignment) {

          const a = ent.assignment;

          if (

            (a.targetUserId && a.targetUserId === currentUserId) ||

            (a.targetEmail || "").toLowerCase() === emailLower

          ) {

            extra.push(item);

            continue;

          }

        }

      }

    }

    if (extra.length) userItems = userItems.concat(extra);



    // Hide legacy stakeholder messages from inbox

    userItems = userItems.filter((i) => i.type !== "projectStakeholder");



    // Exclude deleted items (check masking field)

    userItems = userItems.filter(

      (i) => String(i.masking || "").toLowerCase() !== "deleted"

    );



    // Optional status filter after aggregation (now uses masking)

    if (status) userItems = userItems.filter((i) => i.masking === status);

    // Enrich each inbox item with contentName derived from its entity file

    try {

      // Lazy load entity datasets once

      userItems = userItems.map((item) => {

        let contentName = null;

        if (item.type === "follow") {

          try {

            const usersRaw = fs.readFileSync(usersFilePath, "utf8");

            const users = usersRaw ? JSON.parse(usersRaw) : [];

            const follower = users.find((u) => u.id === item.fromUserId);

            contentName = follower?.username || follower?.email || null;

          } catch (_) {}

        }

        if (item.type === "projectStakeholder") {

          const proj = projectsById[item.itemId];

          if (proj) {

            const sh = (proj.stakeholders || []).find(

              (s) => s.id === item.stakeholderId

            );

            contentName = proj.projectname + (sh ? ` / ${sh.role}` : "");

          }

        } else if (item.type === "projectAssignment") {

          const proj = projectsById[item.itemId];

          if (proj) {

            // Find stakeholder in both stakeholders and team arrays

            let sh = (proj.stakeholders || []).find(

              (s) => s.id === item.stakeholderId

            );

            if (!sh && Array.isArray(proj.team)) {

              sh = proj.team.find((t) => t.id === item.stakeholderId);

            }



            const role = item.role || sh?.role || null;

            // Title should only include project name; role appears in message body

            contentName = proj.projectname;



            // Sync masking from project assignment to inbox item

            if (sh && sh.assignment && sh.assignment.masking !== undefined) {

              item.masking = sh.assignment.masking;

            }

          }

        } else {

          const entity =

            item.type === "project"

              ? projectsById[item.itemId]

              : item.type === "activity"

              ? activitysById[item.itemId]

              : item.type === "resource"

              ? resourcesById[item.itemId]

              : null;

          if (entity) {

            contentName =

              entity.projectname ||

              entity.activityname ||

              entity.resourcename ||

              entity.name ||

              null;

            // For activity assignment, try to infer role for current user if not present

            if (

              item.type === "activity" &&

              (item.role == null || item.role === "")

            ) {

              try {

                const as = Array.isArray(entity.assignments)

                  ? entity.assignments

                  : [];

                const got = as.find((a) => {

                  const tu =

                    a?.targetUserId != null ? String(a.targetUserId) : null;

                  const te = (a?.targetEmail || "").toLowerCase();

                  const okUser =

                    currentUserId && tu && String(currentUserId) === tu;

                  const okEmail = emailLower && te && te === emailLower;

                  return okUser || okEmail;

                });

                if (got && got.role) item.role = got.role;

              } catch (_) {}

            }

          }

        }

        return { ...item, contentName };

      });

    } catch (enrichErr) {

      // Fallback silently if enrichment fails

      console.error("/inbox enrichment error", enrichErr);

    }

    // Compute unread flag per item (userId-based like DMs)

    const finalItems = userItems

      .map((it) => {

        const readBy = Array.isArray(it.readBy) ? it.readBy : [];

        return {

          ...it,

          unread: currentUserId ? !readBy.includes(currentUserId) : true,

        };

      })

      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(finalItems);

  } catch (e) {

    console.error("/inbox list error", e);

    res.status(500).json({ error: "failed_to_list_inbox" });

  }

});



// Accept inbox item (no visibility handling)

app.post("/inbox/:id/accept", authenticateToken, async (req, res) => {

  try {

    const email = req.user?.email;

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((i) => i.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const item = items[idx];

    if (item.toEmail !== email)

      return res.status(403).json({ error: "forbidden" });

    // Remove legacy status field - use masking only

    delete item.status;

    item.masking = "public";

    item.acceptedAt = new Date().toISOString();

    delete item.rejectedAt;



    // Resolve toUserId from toEmail if not present

    if (!item.toUserId && item.toEmail) {

      try {

        const usersRaw = fs.readFileSync(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const u = users.find(

          (x) =>

            (x.email || "").toLowerCase() ===

            String(item.toEmail || "").toLowerCase()

        );

        if (u) item.toUserId = u.id;

      } catch (_) {}

    }



    items[idx] = item;

    writeInbox(items);

    // Sync related entity assignment if relevant

    try {

      const syncEntity = (filePath, matchFn) => {

        const raw = fs.readFileSync(filePath, "utf8");

        const list = raw ? JSON.parse(raw) : [];

        const idx = list.findIndex(matchFn);

        if (idx !== -1) {

          const ent = list[idx];



          // Update assignments array based on role (new system)

          if (item.role && Array.isArray(ent.assignments)) {

            ent.assignments = ent.assignments.map((a) => {

              const roleMatch =

                String(a.role || "").toLowerCase() ===

                String(item.role || "").toLowerCase();



              // Match by email OR userId

              const emailMatch =

                item.toEmail &&

                a.targetEmail &&

                String(a.targetEmail || "").toLowerCase() ===

                  String(item.toEmail || "").toLowerCase();

              const userIdMatch =

                item.toUserId &&

                a.targetUserId &&

                String(a.targetUserId) === String(item.toUserId);



              if (roleMatch && (emailMatch || userIdMatch)) {

                return {

                  ...a,

                  masking: "public",

                  status: "public",

                  updatedAt: new Date().toISOString(),

                };

              }

              return a;

            });

          }



          // Legacy: Update old stakeholders system (for projects)

          if (

            (item.type === "projectStakeholder" ||

              item.type === "projectAssignment") &&

            item.stakeholderId &&

            Array.isArray(ent.stakeholders)

          ) {

            ent.stakeholders = ent.stakeholders.map((s) => {

              if (s.id === item.stakeholderId) {

                s.assignment = s.assignment || {};

                s.assignment.status = "public";

                s.assignment.masking = "public";

                if (s.assignment.rejectedByEmail)

                  delete s.assignment.rejectedByEmail;

              }

              return s;

            });

          } else if (ent.assignment) {

            // Legacy: Update old assignment system

            ent.assignment.status = "public";

            ent.assignment.masking = "public";

            if (ent.assignment.rejectedByEmail)

              delete ent.assignment.rejectedByEmail;

          }



          list[idx] = ent;

          fs.writeFileSync(filePath, JSON.stringify(list, null, 2));

        }

      };

      if (item.itemId) {

        if (item.type === "activity")

          syncEntity(activitysFilePath, (a) => a.id === item.itemId);

        if (

          item.type === "project" ||

          item.type === "projectStakeholder" ||

          item.type === "projectAssignment"

        )

          syncEntity(projectsFilePath, (p) => p.id === item.itemId);

        if (item.type === "resource")

          syncEntity(resourcesFilePath, (m) => m.id === item.itemId);

        }

    } catch (e) {

      console.error("Failed to sync entity on accept:", e);

    }

    res.json(item);

  } catch (e) {

    console.error("/inbox accept error", e);

    res.status(500).json({ error: "failed_to_accept" });

  }

});



// Reject inbox item

app.post("/inbox/:id/reject", authenticateToken, async (req, res) => {

  try {

    const email = req.user?.email;

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((i) => i.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const item = items[idx];

    if (item.toEmail !== email)

      return res.status(403).json({ error: "forbidden" });

    // Remove legacy status field - use masking only

    delete item.status;

    item.masking = "rejected";

    item.rejectedAt = new Date().toISOString();



    // Resolve toUserId from toEmail if not present

    if (!item.toUserId && item.toEmail) {

      try {

        const usersRaw = fs.readFileSync(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const u = users.find(

          (x) =>

            (x.email || "").toLowerCase() ===

            String(item.toEmail || "").toLowerCase()

        );

        if (u) item.toUserId = u.id;

      } catch (_) {}

    }



    items[idx] = item;

    writeInbox(items);

    // Sync all entity types on reject (including stakeholder)

    try {

      const syncEntity = (filePath, matchFn) => {

        const raw = fs.readFileSync(filePath, "utf8");

        const list = raw ? JSON.parse(raw) : [];

        const idx = list.findIndex(matchFn);

        if (idx !== -1) {

          const ent = list[idx];



          // Update assignments array based on role (new system)

          if (item.role && Array.isArray(ent.assignments)) {

            ent.assignments = ent.assignments.map((a) => {

              const roleMatch =

                String(a.role || "").toLowerCase() ===

                String(item.role || "").toLowerCase();



              // Match by email OR userId

              const emailMatch =

                item.toEmail &&

                a.targetEmail &&

                String(a.targetEmail || "").toLowerCase() ===

                  String(item.toEmail || "").toLowerCase();

              const userIdMatch =

                item.toUserId &&

                a.targetUserId &&

                String(a.targetUserId) === String(item.toUserId);



              if (roleMatch && (emailMatch || userIdMatch)) {

                return {

                  ...a,

                  masking: "rejected",

                  rejectedByEmail: email,

                  updatedAt: new Date().toISOString(),

                };

              }

              return a;

            });

          }



          // Legacy: Update old stakeholders system (for projects)

          if (

            (item.type === "projectStakeholder" ||

              item.type === "projectAssignment") &&

            item.stakeholderId &&

            Array.isArray(ent.stakeholders)

          ) {

            ent.stakeholders = ent.stakeholders.map((s) => {

              if (s.id === item.stakeholderId) {

                s.assignment = s.assignment || {};

                s.assignment.status = "rejected";

                s.assignment.masking = "rejected";

                s.assignment.rejectedByEmail = email;

              }

              return s;

            });

          } else if (ent.assignment) {

            // Legacy: Update old assignment system

            ent.assignment.status = "rejected";

            ent.assignment.masking = "rejected";

            ent.assignment.rejectedByEmail = email;

          }



          // keep visibility as-is; masking rules handle rejection

          list[idx] = ent;

          fs.writeFileSync(filePath, JSON.stringify(list, null, 2));

        }

      };

      if (item.itemId) {

        if (item.type === "activity")

          syncEntity(activitysFilePath, (a) => a.id === item.itemId);

        if (

          item.type === "project" ||

          item.type === "projectStakeholder" ||

          item.type === "projectAssignment"

        )

          syncEntity(projectsFilePath, (p) => p.id === item.itemId);

        if (item.type === "resource")

          syncEntity(resourcesFilePath, (m) => m.id === item.itemId);

        }

    } catch (e) {

      console.error("Failed to sync entity on reject:", e);

    }

    res.json(item);

  } catch (e) {

    console.error("/inbox reject error", e);

    res.status(500).json({ error: "failed_to_reject" });

  }

});



// ==========================

// Simple Direct Messages API

// Stored inside inbox.json as items with type: 'dm'

// conversationId = stable key of two userIds sorted and joined by '::'

// ==========================



function getUsersListSafe() {

  try {

    const raw = fs.readFileSync(usersFilePath, "utf8");

    return raw ? JSON.parse(raw) : [];

  } catch (_) {

    return [];

  }

}

function findUserByEmailSafe(email) {

  const users = getUsersListSafe();

  const lower = (email || "").toLowerCase();

  return users.find((u) => (u.email || "").toLowerCase() === lower) || null;

}

function conversationIdFor(aId, bId) {

  const parts = [String(aId || ""), String(bId || "")].sort();

  return parts.join("__");

}



// List conversations for current user (last message + unread count)

app.get("/messages/conversations", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const items = readInbox().filter((i) => i.type === "dm");

    const byConv = new Map();

    for (const m of items) {

      if (!Array.isArray(m.participants)) continue;

      if (!m.participants.includes(me.id)) continue;

      const cid =

        m.conversationId ||

        conversationIdFor(m.participants[0], m.participants[1]);

      const prev = byConv.get(cid) || { last: null, unread: 0, otherId: null };

      // compute other participant id

      let otherId =

        (m.participants || []).find((pid) => pid !== me.id) || prev.otherId;

      // Self-DM: if both participants are me, keep otherId as me.id

      if (

        !otherId &&

        Array.isArray(m.participants) &&

        m.participants.every((pid) => pid === me.id)

      ) {

        otherId = me.id;

      }

      // unread if not sent by me and not marked read by me

      const readBy = Array.isArray(m.readBy) ? m.readBy : [];

      const isUnread = m.senderId !== me.id && !readBy.includes(me.id);

      const createdAt = new Date(m.createdAt || 0).getTime();

      const newer =

        !prev.last || createdAt > new Date(prev.last.createdAt || 0).getTime();

      byConv.set(cid, {

        otherId,

        unread: prev.unread + (isUnread ? 1 : 0),

        last: newer ? m : prev.last,

      });

    }

    const users = getUsersListSafe();

    const conversations = Array.from(byConv.entries())

      .map(([conversationId, data]) => {

        const other =

          users.find((u) => u.id === data.otherId) ||

          (data.otherId === me.id ? me : null);

        return {

          conversationId,

          other: other

            ? {

                id: other.id,

                name: other.name,

                username: other.username,

                email: other.email,

                avatar: other.avatar || null,

              }

            : { id: data.otherId },

          last: data.last,

          unread: data.unread,

        };

      })

      .sort(

        (a, b) =>

          new Date(b.last?.createdAt || 0) - new Date(a.last?.createdAt || 0)

      );

    return res.json(conversations);

  } catch (e) {

    return res.status(500).json({ error: "messages_list_failed" });

  }

});



// Get message thread with a specific user

app.get("/messages/with/:otherId", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const otherId = req.params.otherId;

    const cid = conversationIdFor(me.id, otherId);

    const items = readInbox();

    const thread = items

      .filter((i) => i.type === "dm" && (i.conversationId || cid) === cid)

      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    // Mark as read for me (best-effort)

    let changed = false;

    for (const m of thread) {

      m.readBy = Array.isArray(m.readBy) ? m.readBy : [];

      if (!m.readBy.includes(me.id)) {

        m.readBy.push(me.id);

        changed = true;

      }

    }

    if (changed) writeInbox(items);

    return res.json(thread);

  } catch (e) {

    return res.status(500).json({ error: "messages_thread_failed" });

  }

});



// Edit a message (only sender can edit)

app.patch("/messages/:id", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const { id } = req.params;

    const { text } = req.body || {};

    if (!text || !String(text).trim())

      return res.status(400).json({ error: "empty_text" });

    const items = readInbox();

    const idx = items.findIndex((i) => i.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const msg = items[idx];

    if (msg.senderId !== me.id)

      return res.status(403).json({ error: "not_your_message" });

    msg.text = String(text).trim();

    msg.updatedAt = new Date().toISOString();

    items[idx] = msg;

    writeInbox(items);

    return res.json(msg);

  } catch (e) {

    return res.status(500).json({ error: "edit_failed" });

  }

});



// Delete a message (only sender can delete)

app.delete("/messages/:id", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((i) => i.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const msg = items[idx];

    // Allow both sender and receiver to delete the message

    const isParticipant =

      msg.participants?.includes(me.id) || msg.senderId === me.id;

    if (!isParticipant)

      return res.status(403).json({ error: "not_your_message" });

    items.splice(idx, 1);

    writeInbox(items);

    return res.json({ success: true, id });

  } catch (e) {

    return res.status(500).json({ error: "delete_failed" });

  }

});



// Send a direct message to a specific user

app.post("/messages/with/:otherId", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const otherId = req.params.otherId;

    const users = getUsersListSafe();

    const other = users.find((u) => u.id === otherId);

    if (!other) return res.status(404).json({ error: "target_not_found" });

    const { text } = req.body || {};

    if (!text || !String(text).trim())

      return res.status(400).json({ error: "empty_message" });

    const cid = conversationIdFor(me.id, other.id);

    const items = readInbox();

    const msg = {

      id: uuidv4(),

      type: "dm",

      conversationId: cid,

      participants: [me.id, other.id],

      senderId: me.id,

      text: String(text).trim(),

      readBy: [me.id],

      createdAt: new Date().toISOString(),

    };

    items.push(msg);

    writeInbox(items);



    // Best-effort email notification to the recipient

    try {

      const to = String(other.email || "").trim();

      if (to) {

        const senderName = me.name || me.username || me.email || "A1 User";

        const locale = chooseLocaleForUser(other);

        const isFa = locale.startsWith("fa");

        const subject = isFa

          ? `پیام جدید از ${senderName}`

          : `New message from ${senderName}`;

        const safeText = String(msg.text || "").slice(0, 500);

        const appUrl = getAppUrl();

        const threadLink = `${appUrl}/messages?u=${encodeURIComponent(

          other.id

        )}`;

        const contentHtml = `<div>

          <div style=\"margin:0 0 8px; color:#555;\">${

            isFa ? "از طرف" : "From"

          }: <b>${senderName}</b></div>

          <div style=\"padding:12px;border:1px solid #eee;border-radius:8px;background:#fafafa;white-space:pre-wrap;\">${safeText}</div>

        </div>`;

        const html = renderEmail({

          subject,

          previewText: isFa

            ? "یک پیام جدید در A1 دارید"

            : "You have a new message on A1",

          heading: isFa ? "پیام جدید" : "New Message",

          contentHtml,

          primaryCtaUrl: threadLink,

          primaryCtaLabel: isFa ? "باز کردن گفتگو" : "Open Conversation",

          locale,

        });

        await sendEmail(to, subject, html);

      }

    } catch (_) {

      // ignore email errors

    }



    return res.status(201).json(msg);

  } catch (e) {

    return res.status(500).json({ error: "message_send_failed" });

  }

});



// Mark a single inbox item as read for current user

app.post("/inbox/:id/read", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((i) => i.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const it = items[idx];

    it.readBy = Array.isArray(it.readBy) ? it.readBy : [];

    if (!it.readBy.includes(me.id)) it.readBy.push(me.id);

    items[idx] = it;

    writeInbox(items);

    return res.json({ ok: true, id });

  } catch (e) {

    return res.status(500).json({ error: "failed_to_mark_read" });

  }

});



// Mark all inbox items for the current user as read

app.post("/inbox/read-all", authenticateToken, async (req, res) => {

  try {

    const me = findUserByEmailSafe(req.user?.email);

    if (!me) return res.status(401).json({ error: "unauthorized" });

    const emailLower = (req.user?.email || "").toLowerCase();

    const items = readInbox();

    let changed = false;

    for (const it of items) {

      if ((it?.toEmail || "").toLowerCase() !== emailLower) continue;

      it.readBy = Array.isArray(it.readBy) ? it.readBy : [];

      if (!it.readBy.includes(me.id)) {

        it.readBy.push(me.id);

        changed = true;

      }

    }

    if (changed) writeInbox(items);

    return res.json({ ok: true });

  } catch (e) {

    return res.status(500).json({ error: "failed_to_mark_all_read" });

  }

});



// Permanently delete an inbox item

app.delete("/inbox/:id", authenticateToken, async (req, res) => {

  try {

    const email = (req.user?.email || "").toLowerCase();

    const isAdminUserFlag =

      isAdmin(req.user || {}) || isAdminUser(req.user || {});

    const { id } = req.params;

    const items = readInbox();

    const idx = items.findIndex((i) => String(i.id) === String(id));

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const it = items[idx];

    const toEmail = (it?.toEmail || "").toLowerCase();

    if (!isAdminUserFlag && email !== toEmail) {

      return res.status(403).json({ error: "forbidden" });

    }

    const removed = items.splice(idx, 1)[0];

    writeInbox(items);

    return res.status(200).json({ ok: true, id: removed.id });

  } catch (e) {

    console.error("/inbox delete error", e);

    return res.status(500).json({ error: "failed_to_delete_inbox" });

  }

});



// Upload one or more attachments for a DM (images/files). Creates a message with attachments and optional text.

const dmUpload = multer({

  dest: path.join(UPLOADS_DIR, "tmp"),

  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit

});

app.post(

  "/messages/with/:otherId/attachments",

  authenticateToken,

  dmUpload.array("files", 6),

  async (req, res) => {

    try {

      const me = findUserByEmailSafe(req.user?.email);

      if (!me) return res.status(401).json({ error: "unauthorized" });

      const otherId = req.params.otherId;

      const users = getUsersListSafe();

      const other = users.find((u) => u.id === otherId);

      if (!other) return res.status(404).json({ error: "target_not_found" });

      const { text } = req.body || {};

      const files = Array.isArray(req.files) ? req.files : [];

      if ((!text || !String(text).trim()) && files.length === 0)

        return res.status(400).json({ error: "empty_message" });

      const cid = conversationIdFor(me.id, other.id);

      const baseDir = path.join(

        UPLOADS_DIR,

        "users",

        String(me.id),

        "messages",

        cid

      );

      ensureDir(baseDir);

      const urls = [];

      for (const f of files) {

        try {

          const ext = path.extname(f.originalname || f.filename) || "";

          const safeName = `${Date.now()}_${Math.random()

            .toString(36)

            .slice(2, 8)}${ext}`;

          const destFull = path.join(baseDir, safeName);

          fs.copyFileSync(f.path, destFull);

          try {

            fs.unlinkSync(f.path);

          } catch (_) {}

          const rel = `/uploads/users/${me.id}/messages/${cid}/${safeName}`;

          urls.push(rel);

        } catch (e) {

          // best-effort, skip faulty file

        }

      }

      const items = readInbox();

      const msg = {

        id: uuidv4(),

        type: "dm",

        conversationId: cid,

        participants: [me.id, other.id],

        senderId: me.id,

        text: text && String(text).trim() ? String(text).trim() : null,

        attachments: urls,

        readBy: [me.id],

        createdAt: new Date().toISOString(),

      };

      items.push(msg);

      writeInbox(items);

      return res.status(201).json(msg);

    } catch (e) {

      return res.status(500).json({ error: "message_send_failed" });

    }

  }

);



// Centralized upload storage using extracted helpers

const filenameGen = createFilenameGenerator({

  getProjectImageId: () => ProjectImageID,

});

const storage = createMulterStorage({

  uploadsDir,

  filenameFn: ({ type, fileOriginalName, projectId, activityId }) =>

    filenameGen({ type, fileOriginalName, projectId, activityId }),

});

const upload = makeMulter(storage);

// uploadMultiple moved to top of file with new multer config for ads system



app.post("/upload", upload.single("image"), async (req, res) => {

  const oldImageName = req.body.oldImageName; // may be just filename or include subpath under /uploads

  const projectId = req.body.projectId || req.body.projectID || null;

  const activityId = req.body.activityId || req.body.activityID || null;

  const uploadType = (req.body.type || "").toString();

  const baseUploads = UPLOADS_DIR;



  try {

    if (!req.file || !req.file.filename) {

      throw new Error("File upload failed. No file received.");

    }



    // Determine target directory based on type (project vs activity)

    let targetDir = baseUploads;

    if (projectId && ["projectCover", "projectAlbum"].includes(uploadType)) {

      targetDir = path.join(baseUploads, "projects", projectId);

      ensureDir(targetDir);

    } else if (

      activityId &&

      ["activityCover", "activityAlbum"].includes(uploadType)

    ) {

      targetDir = path.join(baseUploads, "activities", activityId);

      ensureDir(targetDir);

    }



    // Compute target full path and relative URL

    let targetFullPath;

    let relUnderUploads; // without leading /uploads/

    if (oldImageName && oldImageName !== "undefined") {

      // If old name already contains a path, treat it as relative under /uploads

      if (oldImageName.includes("/") || oldImageName.includes("\\")) {

        relUnderUploads = oldImageName.replace(/^\/?uploads\//i, "");

        targetFullPath = path.join(baseUploads, relUnderUploads);

        ensureDir(path.dirname(targetFullPath));

        // Delete existing file if present

        if (fs.existsSync(targetFullPath)) {

          await fs.promises.unlink(targetFullPath);

        }

      } else {

        // Place in appropriate subfolder (project or activity) if provided

        if (

          projectId &&

          ["projectCover", "projectAlbum"].includes(uploadType)

        ) {

          relUnderUploads = path.join("projects", projectId, oldImageName);

        } else if (

          activityId &&

          ["activityCover", "activityAlbum"].includes(uploadType)

        ) {

          relUnderUploads = path.join("activities", activityId, oldImageName);

        } else {

          relUnderUploads = oldImageName;

        }

        targetFullPath = path.join(baseUploads, relUnderUploads);

        ensureDir(path.dirname(targetFullPath));

        if (fs.existsSync(targetFullPath)) {

          await fs.promises.unlink(targetFullPath);

        }

      }

    } else {

      // No old name; save using multer temp name into target folder (move)

      const fileNameOnly = req.file.filename;

      if (projectId && ["projectCover", "projectAlbum"].includes(uploadType)) {

        relUnderUploads = path.join("projects", projectId, fileNameOnly);

      } else if (

        activityId &&

        ["activityCover", "activityAlbum"].includes(uploadType)

      ) {

        relUnderUploads = path.join("activities", activityId, fileNameOnly);

      } else {

        relUnderUploads = fileNameOnly;

      }

      targetFullPath = path.join(baseUploads, relUnderUploads);

      ensureDir(path.dirname(targetFullPath));

    }



    // If uploading a project cover image, proactively remove any previous cover files with any extension

    try {

      const isProjectCover =

        (req.body.type || "").toString() === "projectCover" ||

        (projectId &&

          /projectCoverImage_/i.test(

            (oldImageName || "").toString().split(/[\\/]/).pop() || ""

          ));

      if (isProjectCover && projectId) {

        removeProjectCoverVariants({

          uploadsDir: baseUploads,

          projectId,

          targetFullPath,

        });

      }

      if (uploadType === "activityCover" && activityId) {

        removeActivityCoverVariants({

          uploadsDir: baseUploads,

          activityId,

          targetFullPath,

        });

      }

    } catch (_) {}



    // Move the uploaded file to target

    await fs.promises.rename(req.file.path, targetFullPath);

    const fileUrl = `${req.protocol}://${req.get(

      "host"

    )}/uploads/${relUnderUploads.replace(/\\/g, "/")}`;



    // If activityCover upload, update activity.coverimage

    try {

      if ((req.body.type || "") === "activityCover") {

        const actId = req.body.activityId || req.body.activityID;

        const relUploads = fileUrl.replace(/^.*\/uploads\//, "/uploads/");

        await updateActivityCoverImage(actId, relUploads);

      }

    } catch (e) {

      logWarn("Failed updating activity coverimage", e);

    }

    res.json({ success: true, filePath: fileUrl });

  } catch (error) {

    console.error("Error handling image upload:", error);

    res.status(500).json({ success: false, message: "Error processing image" });

  }

});



// Endpoint to clear activity cover image

app.delete("/activitys/:id/coverimage", authenticateToken, (req, res) => {

  try {

    const { id } = req.params;

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const acts = raw ? JSON.parse(raw) : [];

    const idx = acts.findIndex((a) => a.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const prev = acts[idx].coverimage;

    acts[idx].coverimage = null;

    fs.writeFileSync(activitysFilePath, JSON.stringify(acts, null, 2));

    // Attempt delete physical file (best effort)

    if (prev && typeof prev === "string") safeRemoveUpload(prev);

    res.json({ ok: true });

  } catch (e) {

    res.status(500).json({ error: "failed_clear_cover" });

  }

});



// Set / change cover image from existing image

app.put("/activitys/:id/coverimage", authenticateToken, (req, res) => {

  try {

    const { id } = req.params;

    const { imagePath } = req.body || {};

    if (!imagePath || typeof imagePath !== "string") {

      return res.status(400).json({ error: "imagePath_required" });

    }

    const raw = fs.readFileSync(activitysFilePath, "utf8");

    const acts = raw ? JSON.parse(raw) : [];

    const idx = acts.findIndex((a) => a.id === id);

    if (idx === -1) return res.status(404).json({ error: "not_found" });

    const act = acts[idx];

    const imgs = Array.isArray(act.images) ? act.images : [];

    const candidate = imagePath;

    if (

      !imgs.includes(candidate) &&

      !/\/uploads\/activities\//i.test(candidate)

    ) {

      return res.status(400).json({ error: "not_in_images" });

    }

    const ext = candidate.split("?")[0].split(".").pop() || "jpg";

    const targetRel = `activitys/${id}/activityCoverImage_${id}_1.${ext}`;

    const targetFull = path.join(UPLOADS_DIR, targetRel);

    ensureDir(path.dirname(targetFull));

    const srcRel = candidate.replace(/^.*\/uploads\//, "");

    const srcFull = path.join(UPLOADS_DIR, srcRel);

    if (!fs.existsSync(srcFull))

      return res.status(404).json({ error: "source_not_found" });

    // Remove old cover variants

    const folder = path.dirname(targetFull);

    if (fs.existsSync(folder)) {

      for (const f of fs.readdirSync(folder)) {

        if (f.startsWith(`activityCoverImage_${id}_1`)) {

          try {

            fs.unlinkSync(path.join(folder, f));

          } catch (_) {}

        }

      }

    }

    try {

      fs.copyFileSync(srcFull, targetFull);

    } catch (e) {

      return res.status(500).json({ error: "copy_failed" });

    }

    act.coverimage = `/uploads/${targetRel.replace(/\\/g, "/")}`;

    // Optional: remove from images to avoid duplication

    act.images = imgs.filter((p) => p !== candidate);

    acts[idx] = act;

    fs.writeFileSync(activitysFilePath, JSON.stringify(acts, null, 2));

    return res.json({ coverimage: act.coverimage });

  } catch (e) {

    return res.status(500).json({ error: "failed_set_cover" });

  }

});



// ???????? ???????? slideshow.json

const slideshowFilePath = path.join(process.cwd(), "slideshow.json");



// Moves any legacy files from:

//  - uploads root (slideshow_*)

//  - /uploads/slideshow (singular)

// and normalizes slideshow.json filenames to `slideshows/<file>`.

(function migrateSlideshowFilesToPluralFolder() {

  try {

    const singularFolder = path.join(UPLOADS_DIR, "slideshow");

    const pluralFolder = path.join(UPLOADS_DIR, "slideshows");

    ensureDir(pluralFolder);



    // Load metadata

    let meta = { images: [], usedNumbers: [] };

    try {

      if (fs.existsSync(slideshowFilePath)) {

        const raw = fs.readFileSync(slideshowFilePath, "utf8");

        meta = raw ? JSON.parse(raw) : meta;

      }

    } catch (_) {}

    const images = Array.isArray(meta.images) ? meta.images : [];

    let changed = false;



    // Helper to move a single file into plural folder

    const moveIntoPlural = (srcFullPath) => {

      try {

        if (!fs.statSync(srcFullPath).isFile()) return;

      } catch (_) {

        return;

      }

      const basename = path.basename(srcFullPath);

      const destFull = path.join(pluralFolder, basename);

      if (srcFullPath === destFull) return; // already there

      try {

        if (!fs.existsSync(destFull)) fs.renameSync(srcFullPath, destFull);

      } catch (_) {}

    };



    // 1. Root-level legacy files

    let rootFiles = [];

    try {

      rootFiles = fs.readdirSync(UPLOADS_DIR);

    } catch (_) {}

    for (const f of rootFiles) {

      if (!/^slideshow_/i.test(f)) continue;

      const fullSrc = path.join(UPLOADS_DIR, f);

      if (path.dirname(fullSrc) === pluralFolder) continue;

      // Skip if it's inside singular folder (handled later)

      if (path.dirname(fullSrc) === singularFolder) continue;

      moveIntoPlural(fullSrc);

      const imgEntry = images.find(

        (im) => im && (im.filename === f || im.filename === `slideshow/${f}`)

      );

      if (imgEntry && imgEntry.filename !== `slideshows/${f}`) {

        imgEntry.filename = `slideshows/${f}`;

        changed = true;

      }

    }



    // 2. Files inside singular folder

    let singularFiles = [];

    try {

      if (fs.existsSync(singularFolder))

        singularFiles = fs.readdirSync(singularFolder);

    } catch (_) {}

    for (const f of singularFiles) {

      if (!/^slideshow_/i.test(f)) continue;

      const fullSrc = path.join(singularFolder, f);

      moveIntoPlural(fullSrc);

      const imgEntry = images.find(

        (im) => im && (im.filename === f || im.filename === `slideshow/${f}`)

      );

      if (imgEntry && imgEntry.filename !== `slideshows/${f}`) {

        imgEntry.filename = `slideshows/${f}`;

        changed = true;

      }

    }



    // 3. Normalize any remaining metadata entries still pointing to legacy paths

    for (const img of images) {

      if (!img || typeof img !== "object" || !img.filename) continue;

      if (!img.filename.includes("/")) {

        if (/^slideshow_/i.test(img.filename)) {

          img.filename = `slideshows/${img.filename}`;

          changed = true;

        }

      } else if (img.filename.startsWith("slideshow/")) {

        const base = path.basename(img.filename);

        img.filename = `slideshows/${base}`;

        changed = true;

      }

    }



    if (changed) {

      try {

        fs.writeFileSync(

          slideshowFilePath,

          JSON.stringify({ ...meta, images }, null, 2)

        );

        logInfo(

          "[migrate] consolidated slideshow files into /uploads/slideshows/"

        );

      } catch (e) {

        logWarn("[migrate] failed writing updated slideshow.json", e);

      }

    }



    // 4. Remove empty singular folder if now unused

    try {

      if (

        fs.existsSync(singularFolder) &&

        fs.readdirSync(singularFolder).length === 0

      ) {

        fs.rmdirSync(singularFolder);

      }

    } catch (_) {}

  } catch (e) {

    logWarn("[migrate] plural slideshows folder migration failed", e);

  }

})();



// Add new endpoint to get slideshow images

app.get("/slideshow", (req, res) => {

  try {

    const slideshowData = readSlideshowData();

    res.json(slideshowData.images);

  } catch (err) {

    console.error("Error reading slideshow file:", err);

    res.status(500).json({ error: "Error processing slideshow data" });

  }

});



// Delete slideshow image

app.delete("/slideshow/*", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    // Get filename from path (everything after /slideshow/)

    const filename = req.params[0];



    if (!filename) {

      return res

        .status(400)

        .json({ success: false, message: "Filename required" });

    }



    const slideshowData = readSlideshowData();



    // Find and remove the image (match both with and without path prefix)

    const imageIndex = slideshowData.images.findIndex(

      (img) =>

        img.filename === filename ||

        img.filename === `slideshows/${filename}` ||

        img.filename.endsWith(`/${filename}`)

    );



    if (imageIndex === -1) {

      return res

        .status(404)

        .json({ success: false, message: "Image not found" });

    }



    const removedImage = slideshowData.images[imageIndex];

    const removedNumber = removedImage.number;



    // Delete physical file first

    const filePath = path.join(UPLOADS_DIR, removedImage.filename);

    let fileDeleted = false;

    if (fs.existsSync(filePath)) {

      try {

        fs.unlinkSync(filePath);

        fileDeleted = true;

      } catch (err) {

        console.error(`??? Error deleting file: ${filePath}`, err.message);

      }

    }



    // Remove from array

    slideshowData.images.splice(imageIndex, 1);



    // Renumber and rename remaining files

    const slideshowsDir = path.join(UPLOADS_DIR, "slideshows");

    for (let i = 0; i < slideshowData.images.length; i++) {

      const img = slideshowData.images[i];

      const newNumber = i + 1;



      if (img.number !== newNumber) {

        const ext = path.extname(img.filename);

        const oldPath = path.join(UPLOADS_DIR, img.filename);

        const newFilename = `slideshow_${newNumber}${ext}`;

        const newPath = path.join(slideshowsDir, newFilename);



        try {

          if (fs.existsSync(oldPath)) {

            fs.renameSync(oldPath, newPath);

          }

          img.filename = `slideshows/${newFilename}`;

          img.number = newNumber;

        } catch (err) {

          console.error(`Error renaming ${img.filename}:`, err.message);

        }

      }

    }



    // Save updated data

    slideshowData.usedNumbers = slideshowData.images.map((_, i) => i + 1);

    const slideshowPath = path.join(dataDir, "slideshow.json");

    fs.writeFileSync(slideshowPath, JSON.stringify(slideshowData, null, 2));



    res.json({

      success: true,

      message: fileDeleted

        ? "Image deleted and remaining slides renumbered"

        : "Image removed and slides renumbered",

    });

  } catch (err) {

    console.error("Error deleting slideshow image:", err);

    res.status(500).json({ success: false, message: "Error deleting image" });

  }

});



// Reorder slideshow images

app.post("/slideshow/reorder", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    const { slides } = req.body;

    if (!Array.isArray(slides)) {

      return res.status(400).json({ success: false, message: "Invalid data" });

    }



    const slideshowData = readSlideshowData();

    slideshowData.images = slides;



    // Save updated order

    const slideshowPath = path.join(dataDir, "slideshow.json");

    fs.writeFileSync(slideshowPath, JSON.stringify(slideshowData, null, 2));



    res.json({ success: true, message: "Order updated successfully" });

  } catch (err) {

    console.error("Error reordering slideshow:", err);

    res.status(500).json({ success: false, message: "Error updating order" });

  }

});



// Update the upload-multiple endpoint

app.post(

  "/upload-multiple",

  authenticateToken,

  upload.array("images"),

  async (req, res) => {

    try {

      const titles = JSON.parse(req.body.titles || "[]");

      // Project documents upload: store in project.documents as {file, title}

      if (req.body.type === "projectDocs") {

        const projectId = req.body.projectId;

        if (!projectId) {

          return res.status(400).json({

            success: false,

            message: "projectId is required for projectDocs uploads",

          });

        }

        // Validate titles array presence and non-empty values

        if (

          !Array.isArray(titles) ||

          titles.length !== (req.files?.length || 0)

        ) {

          return res.status(400).json({

            success: false,

            message: "titles array with non-empty entries is required per file",

          });

        }

        const invalidIndex = titles.findIndex(

          (t) => typeof t !== "string" || t.trim().length === 0

        );

        if (invalidIndex !== -1) {

          return res.status(400).json({

            success: false,

            message: "Title is required for each document",

            index: invalidIndex,

          });

        }

        const result = await addProjectDocuments(projectId, req.files, titles, {

          visibility: req.body.visibility || "public",

          viewers: req.body.viewers ? JSON.parse(req.body.viewers) : [],

        });

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Project not found" });

        return res.json({ success: true, filePaths: result.renamedFiles });

      }

      // Activity documents upload: store in activity.documents as {file, title}

      if (req.body.type === "activityDocs") {

        const activityId = req.body.activityId;

        if (!activityId) {

          return res.status(400).json({

            success: false,

            message: "activityId is required for activityDocs uploads",

          });

        }

        if (

          !Array.isArray(titles) ||

          titles.length !== (req.files?.length || 0)

        ) {

          return res.status(400).json({

            success: false,

            message: "titles array with non-empty entries is required per file",

          });

        }

        const invalidIndex = titles.findIndex(

          (t) => typeof t !== "string" || t.trim().length === 0

        );

        if (invalidIndex !== -1) {

          return res.status(400).json({

            success: false,

            message: "Title is required for each document",

            index: invalidIndex,

          });

        }

        const result = await addActivityDocuments(

          activityId,

          req.files,

          titles,

          {

            visibility: req.body.visibility || "public",

            viewers: req.body.viewers ? JSON.parse(req.body.viewers) : [],

          }

        );

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Activity not found" });

        return res.json({

          success: true,

          filePaths: result.renamedFiles,

          activity: result.activity,

        });

      }

      // Resource documents upload: store in resource.documents as {file, title}

      if (req.body.type === "resourceDocs") {

        const resourceId = req.body.resourceId;

        if (!resourceId) {

          return res.status(400).json({

            success: false,

            message: "resourceId is required for resourceDocs uploads",

          });

        }

        if (

          !Array.isArray(titles) ||

          titles.length !== (req.files?.length || 0)

        ) {

          return res.status(400).json({

            success: false,

            message: "titles array with non-empty entries is required per file",

          });

        }

        const invalidIndex = titles.findIndex(

          (t) => typeof t !== "string" || t.trim().length === 0

        );

        if (invalidIndex !== -1) {

          return res.status(400).json({

            success: false,

            message: "Title is required for each document",

            index: invalidIndex,

          });

        }

        const result = await addResourceDocuments(

          resourceId,

          req.files,

          titles

        );

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Resource not found" });

        return res.json({

          success: true,

          filePaths: result.renamedFiles,

          resource: result.resource,

        });

      }

      if (req.body.type === "projectAlbum") {

        const projectId = req.body.projectId;

        if (!projectId) {

          return res.status(400).json({

            success: false,

            message: "projectId is required for projectAlbum uploads",

          });

        }

        const result = await addProjectAlbum(projectId, req.files, titles);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Project not found" });

        return res.json({ success: true, filePaths: result.renamedFiles });

      }

      if (req.body.type === "projectCover") {

        const projectId = req.body.projectId;

        if (!projectId) {

          return res.status(400).json({

            success: false,

            message: "projectId is required for projectCover uploads",

          });

        }

        if (!req.files || !req.files.length) {

          return res

            .status(400)

            .json({ success: false, message: "No file uploaded" });

        }

        const file = req.files[0];

        const result = await setProjectCover(projectId, file);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Project not found" });

        return res.json({

          success: true,

          filePath: result.relUrl,

          project: result.project,

        });

      }

      if (req.body.type === "activityAlbum") {

        const activityId = req.body.activityId;

        if (!activityId) {

          return res.status(400).json({

            success: false,

            message: "activityId is required for activityAlbum uploads",

          });

        }

        const result = await addActivityAlbum(activityId, req.files);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Activity not found" });

        return res.json({

          success: true,

          filePaths: result.renamedFiles,

          activity: result.activity,

        });

      }

      if (req.body.type === "resourceCover") {

        const resourceId = req.body.resourceId;

        if (!resourceId) {

          return res.status(400).json({

            success: false,

            message: "resourceId is required for resourceCover uploads",

          });

        }

        if (!req.files || !req.files.length)

          return res

            .status(400)

            .json({ success: false, message: "No file uploaded" });

        const result = await setResourceCover(resourceId, req.files[0]);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Resource not found" });

        return res.json({ success: true, resource: result.resource });

      }



      if (req.body.type === "resourceAlbum") {

        const resourceId = req.body.resourceId;

        if (!resourceId) {

          return res.status(400).json({

            success: false,

            message: "resourceId is required for resourceAlbum uploads",

          });

        }

        const result = await addResourceAlbum(resourceId, req.files || []);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Resource not found" });

        return res.json({ success: true, resource: result.resource });

      }



      

      // Resource Cover Upload

      if (req.body.type === "resourceCover") {

        const resourceId = req.body.resourceId;

        if (!resourceId) {

          return res.status(400).json({

            success: false,

            message: "resourceId is required for resourceCover uploads",

          });

        }

        if (!req.files || !req.files.length)

          return res

            .status(400)

            .json({ success: false, message: "No file uploaded" });

        const result = await setResourceCover(resourceId, req.files[0]);

        if (result.notFound)

          return res

            .status(404)

            .json({ success: false, message: "Resource not found" });

        return res.json({ success: true, resource: result.resource });

      }

      

      // User Documents Upload: store images under /uploads/users/:id/docs and append to user document arrays

      if (req.body.type === "userDocs") {

        const userId = String(req.body.userId || "").trim();

        const attachTo = String(req.body.attachTo || "").trim(); // education | courses | certifications

        const entryIndex = parseInt(String(req.body.entryIndex || "0"), 10);

        if (!userId) {

          return res

            .status(400)

            .json({

              success: false,

              message: "userId is required for userDocs uploads",

            });

        }

        if (!Array.isArray(req.files) || !req.files.length) {

          return res

            .status(400)

            .json({ success: false, message: "No file uploaded" });

        }

        const titles = (() => {

          try {

            return JSON.parse(req.body.titles || "[]");

          } catch (_) {

            return [];

          }

        })();

        const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const idx = users.findIndex((u) => String(u.id) === userId);

        if (idx === -1) {

          return res

            .status(404)

            .json({ success: false, message: "User not found" });

        }

        const userFolder = path.join(UPLOADS_DIR, "users", userId, "docs");

        ensureDir(userFolder);

        const relPaths = [];

        for (let i = 0; i < req.files.length; i++) {

          const f = req.files[i];

          const ext = path.extname(f.originalname || f.filename || "") || "";

          const baseName = `userDoc_${userId}_${Date.now()}_${i}${ext}`;

          const destFull = path.join(userFolder, baseName);

          try {

            await fs.promises.rename(f.path, destFull);

          } catch (_) {

            // If rename fails (cross-device), fallback to copy

            await fs.promises.copyFile(f.path, destFull);

            try {

              await fs.promises.unlink(f.path);

            } catch (_) {}

          }

          relPaths.push(`/uploads/users/${userId}/docs/${baseName}`);

        }

        // Attach to appropriate array on user

        const attachList = (() => {

          if (attachTo === "education") {

            users[idx].education = Array.isArray(users[idx].education)

              ? users[idx].education

              : [];

            return users[idx].education;

          }

          if (attachTo === "courses") {

            users[idx].courses = Array.isArray(users[idx].courses)

              ? users[idx].courses

              : [];

            return users[idx].courses;

          }

          users[idx].certifications = Array.isArray(users[idx].certifications)

            ? users[idx].certifications

            : Array.isArray(users[idx].certs)

            ? users[idx].certs

            : [];

          return users[idx].certifications;

        })();

        const entry = attachList[entryIndex];

        if (entry && typeof entry === "object") {

          entry.images = Array.isArray(entry.images) ? entry.images : [];

          const visibility =

            req.body.visibility === "private" ? "private" : "public";

          const viewers = (() => {

            try {

              const v = JSON.parse(req.body.viewers || "[]");

              return Array.isArray(v) ? v : [];

            } catch (_) {

              return [];

            }

          })();

          const docs = relPaths.map((p, i) => ({

            url: p,

            title: Array.isArray(titles) && titles[i] ? String(titles[i]) : "",

            visibility,

            viewers,

          }));

          entry.images.push(...docs);

        }

        users[idx].updatedAt = new Date().toISOString();

        await fs.promises.writeFile(

          usersFilePath,

          JSON.stringify(users, null, 2)

        );

        return res.json({

          success: true,

          filePaths: relPaths,

          docsAdded: (entry?.images || []).slice(-relPaths.length),

          user: users[idx],

        });

      }

      const fileNames = req.files.map((file) => file.filename);

      if (req.body.type === "slideshow") {

        const filePaths = addSlideshowFiles(fileNames);

        return res.json({ success: true, filePaths });

      }

      res.json({

        success: true,

        filePaths: req.files.map((file) => `/uploads/${file.filename}`),

      });

    } catch (err) {

      console.error("Error in /upload-multiple:", err);

      res

        .status(500)

        .json({ success: false, message: "Error processing images" });

    }

  }

);



// ???????? ???????????? ?????????? ???????? ???????????? ??????????????????? (???????? ???????? ???? ?????????? ????????)

// NOTE: Moved the PUT /activitys/:id route to top-level (it was incorrectly nested inside this POST handler before)

app.put("/activitys/:id", async (req, res) => {

  const { id } = req.params;

  const {

    activityname,

    projectID,

    client,

    startDate,

    finishDate,

    endDate,

    description,

  } = req.body || {};

  try {

    const data = await fs.promises.readFile(activitysFilePath, "utf8");

    let activitys = data ? JSON.parse(data) : [];

    const idx = activitys.findIndex((a) => a.id === id);

    if (idx === -1)

      return res.status(404).json({ message: "Activity not found" });



    // Basic editable fields

    if (typeof activityname === "string" && activityname.trim().length > 0) {

      activitys[idx].activityname = activityname.trim();

    }

    if (typeof projectID === "string" && projectID.length > 0) {

      activitys[idx].projectID = projectID;

    }

    if (typeof client === "string" && client.length > 0) {

      activitys[idx].client = client;

    }

    if (typeof description === "string") {

      const trimmed = description.trim();

      // Limit to 4000 chars to avoid accidental huge payloads

      activitys[idx].description = trimmed.slice(0, 4000);

    }



    // Update root dates with validation; accept either finishDate or endDate; keep both in sync

    const nextStart = startDate != null ? startDate : activitys[idx].startDate;

    const nextFinish =

      finishDate != null

        ? finishDate

        : endDate != null

        ? endDate

        : activitys[idx].finishDate || activitys[idx].endDate;

    if (nextStart != null && nextFinish != null) {

      const ds = new Date(nextStart);

      const df = new Date(nextFinish);

      if (

        ds.toString() !== "Invalid Date" &&

        df.toString() !== "Invalid Date" &&

        ds.getTime() > df.getTime()

      ) {

        return res.status(400).json({ error: "start_after_finish" });

      }

    }

    if (startDate != null) {

      activitys[idx].startDate = startDate;

    }

    const rootFinish =

      finishDate != null ? finishDate : endDate != null ? endDate : undefined;

    if (rootFinish !== undefined) {

      activitys[idx].finishDate = rootFinish;

      activitys[idx].endDate = rootFinish;

    }



    await fs.promises.writeFile(

      activitysFilePath,

      JSON.stringify(activitys, null, 2)

    );

    // After activity root date changes, recompute related project's milestone dates

    try {

      const projectsRaw = await fs.promises.readFile(projectsFilePath, "utf8");

      const projects = projectsRaw ? JSON.parse(projectsRaw) : [];

      const projId =

        activitys[idx].projectID ||

        activitys[idx].projectId ||

        activitys[idx].projectid;

      const pIdx = projects.findIndex((p) => String(p.id) === String(projId));

      if (pIdx !== -1) {

        const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");

        const actsAll = actsRaw ? JSON.parse(actsRaw) : [];

        const actsForProject = actsAll.filter(

          (a) =>

            String(a.projectID || a.projectId || a.projectid) === String(projId)

        );

        recomputeMilestoneDatesForProject(projects[pIdx], actsForProject);

        adjustProjectPlannedStartToEarliestActivity(

          projects[pIdx],

          actsForProject

        );

        adjustProjectPlannedFinishToLatestActivity(

          projects[pIdx],

          actsForProject

        );

        await fs.promises.writeFile(

          projectsFilePath,

          JSON.stringify(projects, null, 2)

        );

      }

    } catch (e) {

      console.error("post-activity-update recompute failed", e);

    }

    return res.json({

      message: "Activity updated successfully!",

      activity: activitys[idx],

    });

  } catch (err) {

    console.error("Error updating activity:", err);

    return res

      .status(500)

      .json({ error: "Error processing the activity data" });

  }

});



app.post("/activitys", async (req, res) => {

  const newActivity = { ...req.body };

  const coordinatorEmail = newActivity.coordinator; // Extract but don't store in activity



  try {

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");



    let users = [];



    if (usersData) {

      users = JSON.parse(usersData);

    }



    let clientExists = users.find((user) => user.email === coordinatorEmail);



    if (!clientExists) {

      const newUser = {

        id: uuidv4(),

        username: "",

        password: "",

        email: coordinatorEmail,

        role: "user",

        // Add other user properties if needed

      };

      users.push(newUser);

      await fs.promises.writeFile(

        usersFilePath,

        JSON.stringify(users, null, 2)

      );

      clientExists = newUser;

    }



    const activitysData = await fs.promises.readFile(activitysFilePath, "utf8");

    let activitys = [];



    if (activitysData) {

      activitys = JSON.parse(activitysData);

    }



    // Ensure ID

    if (

      !newActivity.id ||

      typeof newActivity.id !== "string" ||

      !newActivity.id.trim()

    ) {

      newActivity.id = uuidv4();

    }

    // Normalize project id casing

    if (newActivity.projectid && !newActivity.projectID) {

      newActivity.projectID = newActivity.projectid;

      delete newActivity.projectid;

    }

    // Remove coordinator field from activity object (should only be in assignments)

    delete newActivity.coordinator;



    newActivity.likes = 0;

    newActivity.likedBy = [];

    newActivity.images = [];

    newActivity.comments = [];

    // PMP schedule defaults for activities too

    newActivity.schedule = ensureSchedule(newActivity).schedule;



    newActivity.createdAt = new Date().toISOString();



    // Initialize assignments array with coordinator

    newActivity.assignments = newActivity.assignments || [];



    // Add coordinator assignment

    newActivity.assignments.push({

      role: "coordinator",

      masking: "pending",

      targetUserId: clientExists.id,

      createdAt: new Date().toISOString(),

      updatedAt: new Date().toISOString(),

    });



    // Legacy assignment field (kept for backward compatibility)

    newActivity.assignment = {

      coordinatorId: clientExists.id,

      masking: "pending",

      visibility: "private",

    };



    // Add creator assignment

    try {

      const authHeader = req.headers["authorization"];

      if (authHeader && typeof authHeader === "string") {

        const token = authHeader.split(" ")[1];

        if (token) {

          const decoded = jwt.verify(token, secretKey);

          const creatorEmail = decoded?.email || null;

          const creatorUser = users.find((u) => u.email === creatorEmail);



          if (creatorUser) {

            // Add creator to assignments

            newActivity.assignments.push({

              role: "creator",

              masking: "private",

              targetUserId: creatorUser.id,

              createdAt: new Date().toISOString(),

              updatedAt: new Date().toISOString(),

            });

          }

        }

      }

    } catch (e) {

      // ignore

    }



    activitys.push(newActivity);



    await fs.promises.writeFile(

      activitysFilePath,

      JSON.stringify(activitys, null, 2)

    );



    // Create inbox assignment for the coordinator user (by email)

    try {

      // Try to extract sender email from Authorization header if present

      let fromEmail = null;

      let fromUserId = null;

      const authHeader = req.headers["authorization"];

      if (authHeader && typeof authHeader === "string") {

        const token = authHeader.split(" ")[1];

        if (token) {

          try {

            const decoded = jwt.verify(token, secretKey);

            fromEmail = decoded?.email || null;

            // Resolve userId from email if possible

            if (fromEmail) {

              try {

                const usersRaw = fs.readFileSync(usersFilePath, "utf8");

                const users = usersRaw ? JSON.parse(usersRaw) : [];

                const u = users.find(

                  (x) =>

                    (x.email || "").toLowerCase() === fromEmail.toLowerCase()

                );

                if (u && u.id != null) fromUserId = u.id;

              } catch (_) {}

            }

          } catch (e) {

            // ignore token errors; keep fromEmail null

          }

        }

      }

      const toEmail = clientExists?.email;

      if (toEmail) {

        const items = readInbox();

        const newItem = {

          id: uuidv4(),

          toEmail,

          fromEmail,

          fromUserId,

          type: "activity",

          itemId: newActivity.id,

          message: `You have been assigned as coordinator for activity: ${newActivity.activityname}`,

          role: "coordinator",

          masking: "pending",

          createdAt: new Date().toISOString(),

        };

        items.push(newItem);

        writeInbox(items);

        try {

          sendInboxEmail(newItem);

        } catch (_) {}

      }

    } catch (ie) {

      console.error("Failed to create inbox item for activity:", ie);

    }



    res

      .status(200)

      .json({ message: "Activity added successfully!", activity: newActivity });

  } catch (err) {

    console.error("Error reading or writing files:", err);

    res.status(500).json({ error: "Error processing the data" });

  }

});



app.get("/public/activitys", (req, res) => {

  fs.readFile(activitysFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading activitys file" });

    }



    try {

      const activitysRaw = data ? JSON.parse(data) : [];

      const resourceId = req.query.resourceId; // ?????????? ???? ???????? resourceId



      let activitys = activitysRaw.filter(

        (a) =>

          !a.visibility ||

          a.visibility === "public" ||

          a.visibility === "private"

      );



      // ?????????? masking ?? ensureSchedule ?????????? ????????

      activitys = activitys

        .map((a) => ensureSchedule(a))

        .map((a) => applyMasking(a, "activity", { publicView: true }));



      // ?????? ?????? resourceId ???????? ???????? ?????????? ?????????? ????????

      if (resourceId) {

        const originalCount = activitys.length;



        activitys = activitys.filter((a) => {

          if (Array.isArray(a.resources)) {

            const hasResource = a.resources.some(

              (resource) =>

                resource.id === resourceId ||

                resource.resourceId === resourceId ||

                resource.resourceid === resourceId

            );

            return hasResource;

          }

          return false;

        });

      }

      res.json(activitys);

    } catch (parseError) {

      console.error("Error parsing activitys file:", parseError);

      res.status(500).json({ message: "Error processing activitys data" });

    }

  });

});



app.get("/activities", authenticateToken, (req, res) => {

  fs.readFile(activitysFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading activities file" });

    }

    try {

      const raw = data ? JSON.parse(data) : [];

      const resourceId = req.query.resourceId; // ?????????? ???? ???????? resourceId



      let acts = raw.filter(

        (a) =>

          !a.visibility ||

          a.visibility === "public" ||

          a.visibility === "private"

      );



      // ?????? resourceId ???????? ???????? ?????? ??????????????????????? ???? ???? ?????? ?????????? ?????????????? ??????????????? ???? ???????? ??????

      if (resourceId) {

        acts = acts.filter((a) => {

          if (Array.isArray(a.resources)) {

            return a.resources.some(

              (resource) =>

                resource.id === resourceId ||

                resource.resourceId === resourceId ||

                resource.resourceid === resourceId

            );

          }

          return false;

        });

      }



      acts = acts

        .map((a) => ensureSchedule(a))

        .map((a) => applyMasking(a, "activity", { publicView: true }));

      res.json(acts);

    } catch (e) {

      console.error("Error parsing activities file:", e);

      res.status(500).json({ message: "Error processing activities data" });

    }

  });

});



app.get("/activitys", authenticateToken, (req, res) => {

  fs.readFile(activitysFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading activitys file" });

    }



    try {

      const activitysRaw = data ? JSON.parse(data) : [];

      const userEmail = req.user?.email;

      const resourceId = req.query.resourceId; // ?????????? ???? ???????? resourceId



      let currentUserId = null;

      try {

        const usersRaw = fs.readFileSync(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const u = users.find((x) => x.email === userEmail);

        currentUserId = u?.id || null;

      } catch (e) {}



      let activitys = activitysRaw.filter((a) => {

        if (

          !a.visibility ||

          a.visibility === "public" ||

          a.visibility === "private"

        )

          return true;

        if (a.visibility === "hidden") {

          if (a.creatorEmail && a.creatorEmail === userEmail) return true;

          return false;

        }

        return true;

      });



      // ?????? resourceId ???????? ???????? ?????? ??????????????????????? ???? ???? ?????? ?????????? ?????????????? ??????????????? ???? ???????? ??????

      if (resourceId) {

        activitys = activitys.filter((a) => {

          if (Array.isArray(a.resources)) {

            return a.resources.some(

              (resource) =>

                resource.id === resourceId ||

                resource.resourceId === resourceId ||

                resource.resourceid === resourceId

            );

          }

          return false;

        });

      }



      activitys = activitys

        .map((a) => ensureSchedule(a))

        .map((a) =>

          applyMasking(a, "activity", { viewerUserId: currentUserId })

        );

      res.json(activitys);

    } catch (parseError) {

      console.error("Error parsing activitys file:", parseError);

      res.status(500).json({ message: "Error processing activitys data" });

    }

  });

});



// Alias: corrected English plural form for authenticated activities (/activities)

app.get("/activities", authenticateToken, (req, res) => {

  fs.readFile(activitysFilePath, "utf8", (err, data) => {

    if (err) {

      return res.status(500).json({ message: "Error reading activities file" });

    }

    try {

      const raw = data ? JSON.parse(data) : [];

      const resourceId = req.query.resourceId; // ?????????? ???? ???????? resourceId



      let currentUserId = null;

      let viewerIsAdmin = false;

      try {

        const usersRaw = fs.readFileSync(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const u = users.find((x) => x.email === req.user?.email);

        currentUserId = u?.id || null;

        viewerIsAdmin = (u?.role || "").toLowerCase() === "admin";

      } catch (_) {}



      let acts = raw;



      // ?????? resourceId ???????? ???????? ?????? ??????????????????????? ???? ???? ?????? ?????????? ?????????????? ??????????????? ???? ???????? ??????

      if (resourceId) {

        acts = acts.filter((a) => {

          if (Array.isArray(a.resources)) {

            return a.resources.some(

              (resource) =>

                resource.id === resourceId ||

                resource.resourceId === resourceId ||

                resource.resourceid === resourceId

            );

          }

          return false;

        });

      }



      acts = acts

        .map((a) => ensureSchedule(a))

        .map((a) =>

          applyMasking(a, "activity", {

            viewerUserId: currentUserId,

            viewerIsAdmin,

          })

        );

      res.json(acts);

    } catch (e) {

      console.error("Error parsing activities file:", e);

      res.status(500).json({ message: "Error processing activities data" });

    }

  });

});



app.get("/activitys/:id", async (req, res) => {

  const activityId = req.params.id;



  try {

    const data = await fs.promises.readFile(activitysFilePath, "utf8");

    const activitys = data ? JSON.parse(data) : [];

    const activity = ensureSchedule(activitys.find((p) => p.id === activityId));

    if (!activity) return res.status(404).send("Activity not found");



    // If hidden, gate detail to creator only

    if (activity.visibility === "hidden") {

      try {

        const authHeader = req.headers["authorization"];

        if (!authHeader) return res.status(404).send("Activity not found");

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, secretKey);

        const email = decoded?.email;

        if (!(activity.creatorEmail && activity.creatorEmail === email)) {

          return res.status(404).send("Activity not found");

        }

      } catch (_) {

        return res.status(404).send("Activity not found");

      }

    }

    // If hidden, gate detail to admin or creator only

    if (activity.visibility === "hidden") {

      try {

        const authHeader = req.headers["authorization"];

        if (!authHeader) return res.status(404).send("Activity not found");

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, secretKey);

        const email = decoded?.email;

        let isAdmin = false;

        try {

          const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");

          const users = usersRaw ? JSON.parse(usersRaw) : [];

          const u = users.find((x) => x.email === email);

          isAdmin = (u?.role || "").toLowerCase() === "admin";

        } catch (_) {}

        const allowed =

          isAdmin || (activity.creatorEmail && activity.creatorEmail === email);

        if (!allowed) return res.status(404).send("Activity not found");

      } catch (_) {

        return res.status(404).send("Activity not found");

      }

    }

    // Apply masking rules similar to list endpoints

    let masked = { ...activity };

    try {

      const authHeader = req.headers["authorization"];

      let currentUserId = null;

      let viewerIsAdmin = false;

      if (authHeader) {

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, secretKey);

        const email = decoded?.email;

        const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");

        const users = usersRaw ? JSON.parse(usersRaw) : [];

        const u = users.find((x) => x.email === email);

        currentUserId = u?.id || null;

        viewerIsAdmin = (u?.role || "").toLowerCase() === "admin";

      }

      masked = applyMasking(masked, "activity", {

        viewerUserId: currentUserId,

        viewerIsAdmin,

      });

    } catch (e) {

      // if any error, still return (public view) with masked client if assignment requires

      masked = applyMasking(masked, "activity", { publicView: true });

    }

    res.json(enrichWithInteractions(masked, "activity"));

  } catch (err) {

    console.error("Error reading activitys file:", err);

    res.status(500).json({ error: "Error processing the activity data" });

  }

});



app.delete(

  "/activitys/:id/images/:imagePath",

  authenticateToken,

  async (req, res) => {

    const { id, imagePath } = req.params;



    try {

      const data = await fs.promises.readFile(activitysFilePath, "utf8");

      let activitys = JSON.parse(data);



      const activity = activitys.find((a) => a.id === id);

      if (!activity) {

        return res.status(404).json({ message: "Activity not found" });

      }

      const imgs = Array.isArray(activity.images) ? activity.images : [];

      // Support entries as plain strings or objects {file: <path>, ...}

      let matched = null;

      for (const entry of imgs) {

        const val = typeof entry === "string" ? entry : entry && entry.file;

        if (val && val.includes(imagePath)) {

          matched = val;

          break;

        }

      }

      if (!matched) {

        return res.status(404).json({ message: "Image not found in activity" });

      }

      safeRemoveUpload(matched);

      activity.images = imgs.filter((entry) => {

        const val = typeof entry === "string" ? entry : entry && entry.file;

        return val !== matched;

      });



      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(activitys, null, 2)

      );



      res

        .status(200)

        .json({ message: "Image deleted successfully!", removed: matched });

    } catch (err) {

      console.error("Error deleting image:", err);

      res.status(500).json({ error: "Error deleting image" });

    }

  }

);



app.delete("/activitys/:id", authenticateToken, async (req, res) => {

  const { id } = req.params;



  try {

    const data = await fs.promises.readFile(activitysFilePath, "utf8");

    let activitys = JSON.parse(data);



    const activityExists = activitys.some((activity) => activity.id === id);



    if (!activityExists) {

      return res.status(404).json({ message: "Activity not found" });

    }



    activitys = activitys.filter((activity) => activity.id !== id);



    await fs.promises.writeFile(

      activitysFilePath,

      JSON.stringify(activitys, null, 2)

    );



    res.status(200).json({ message: "Activity deleted successfully!" });

  } catch (err) {

    console.error("Error reading or writing activitys file:", err);

    res.status(500).json({ error: "Error processing the activity data" });

  }

});



// ???????? ???????? ????????????????

app.post("/activitys/:id/like", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const userEmail = req.user.email;

  try {

    const data = await fs.promises.readFile(activitysFilePath, "utf8");

    const activitys = JSON.parse(data || "[]");

    const activity = activitys.find((a) => a.id === id);

    if (!activity)

      return res.status(404).json({ message: "Activity not found" });

    toggleLike("activity", id, userEmail);

    const masked = enrichWithInteractions(activity, "activity");

    res.status(200).json({

      message: "Activity like toggled successfully!",

      activity: masked,

    });

  } catch (err) {

    console.error("Error updating activity like:", err);

    res.status(500).json({ error: "Error processing the activity data" });

  }

});



// ?????????? ???????? ?????????? ???? ????????????????

app.post("/activitys/:id/comment", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const { comment, parentId } = req.body;

  const userEmail = req.user.email;

  if (!comment || !comment.trim())

    return res.status(400).json({ message: "Empty comment" });

  try {

    const data = await fs.promises.readFile(activitysFilePath, "utf8");

    const activitys = JSON.parse(data || "[]");

    const activity = activitys.find((a) => a.id === id);

    if (!activity)

      return res.status(404).json({ message: "Activity not found" });

    addComment("activity", id, userEmail, comment.trim(), parentId || null);

    const masked = enrichWithInteractions(activity, "activity");

    res

      .status(200)

      .json({ message: "Comment added successfully!", activity: masked });

  } catch (err) {

    console.error("Error commenting activity:", err);

    res.status(500).json({ error: "Error processing the activity data" });

  }

});



// ?????????? ???????????? ???????? ????????????????

app.post(

  "/activitys/:id/upload",

  authenticateToken,

  upload.array("images", 10),

  async (req, res) => {

    const { id } = req.params;



    try {

      if (!req.files || req.files.length === 0) {

        return res.status(400).json({ message: "No files uploaded" });

      }



      const data = await fs.promises.readFile(activitysFilePath, "utf8");

      const activitys = JSON.parse(data);



      const activity = activitys.find((a) => a.id === id);

      if (!activity) {

        return res.status(404).json({ message: "Activity not found" });

      }



      if (!activity.images) {

        activity.images = [];

      }



      // Ensure per-activity directory for images

      const activityFolder = path.join(UPLOADS_DIR, "activities", id);

      ensureDir(activityFolder);

      // Determine current count to continue sequential naming

      let imageNum = Array.isArray(activity.images)

        ? activity.images.filter((p) => typeof p === "string").length + 1

        : 1;

      const newUrls = [];

      for (const file of req.files) {

        const ext =

          path.extname(file.originalname) || path.extname(file.filename) || "";

        const newFileName = `activityAlbum_${id}_${imageNum++}${ext}`;

        const newFilePath = path.join(activityFolder, newFileName);

        try {

          fs.renameSync(file.path, newFilePath);

        } catch (e) {

          // fallback: copy then unlink

          try {

            fs.copyFileSync(file.path, newFilePath);

            fs.unlinkSync(file.path);

          } catch (_) {}

        }

        newUrls.push(`/uploads/activitys/${id}/${newFileName}`);

      }

      activity.images = [...activity.images, ...newUrls];



      await fs.promises.writeFile(

        activitysFilePath,

        JSON.stringify(activitys, null, 2)

      );



      res.status(200).json({

        message: "Images uploaded successfully",

        activity,

        newFiles: newUrls,

      });

    } catch (error) {

      console.error("Error uploading images:", error);

      res.status(500).json({ message: "Error uploading images" });

    }

  }

);



// Removed duplicate posts routes - using postsRouter instead



// Like a specific comment (by comment id)

app.post("/comments/:id/like", authenticateToken, async (req, res) => {

  const { id } = req.params;

  const userEmail = req.user.email;

  try {

    // Ensure the comment exists

    const comments = readJSON(commentsFilePath);

    const c = comments.find((x) => x.id === id);

    if (!c) return res.status(404).json({ message: "Comment not found" });



    toggleLike("comment", id, userEmail);



    // Return updated thread snapshot for the owning entity

    const entityType = c.entityType;

    const entityId = c.entityId;

    let entity = null;



    if (entityType === "activity") {

      const raw = await fs.promises.readFile(activitysFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      entity = list.find((a) => a.id === entityId);

    } else if (entityType === "project") {

      const raw = await fs.promises.readFile(projectsFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      entity = list.find((a) => a.id === entityId);

    } else if (entityType === "post") {

      const raw = await fs.promises.readFile(postsFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      entity = list.find((a) => a.id === entityId);

    } else if (entityType === "resource") {

      const raw = await fs.promises.readFile(resourcesFilePath, "utf8");

      const list = raw ? JSON.parse(raw) : [];

      entity = list.find((a) => a.id === entityId);

    }



    if (!entity) return res.status(404).json({ message: "Entity not found" });



    const enriched = enrichWithInteractions(entity, entityType);



    return res

      .status(200)

      .json({ message: "Comment like toggled", entity: enriched });

  } catch (e) {

    console.error("/comments/:id/like error:", e.message);

    console.error("Stack:", e.stack);

    return res

      .status(500)

      .json({ error: "failed_to_like_comment", details: e.message });

  }

});



// ???????? ???????????? ???????? ??????????

app.post("/login", async (req, res) => {

  const { email, password } = req.body;



  try {

    const data = await fs.promises.readFile(usersFilePath, "utf8");

    const users = JSON.parse(data);



    const user = users.find(

      (u) => u.email === email && u.password === password

    );



    if (user) {

      const token = jwt.sign(

        { email: user.email, role: user.role },

        secretKey,

        {

          expiresIn: "1h",

        }

      );



      res.json({ message: "Login successful", user, token });

    } else {

      res.status(401).json({ message: "Invalid email or password" });

    }

  } catch (err) {

    console.error("Error reading users file:", err);

    res.status(500).json({ error: "Error processing the login data" });

  }

});



// Note: authenticateToken is now provided by ./middleware/authenticate.js and imported at top.



// Lightweight refresh endpoint: client posts current (maybe expired) token in body.

// We verify ignoring expiration and issue a fresh 1h token using the embedded email/role.

// This avoids cookies / credentials complexity.

app.post("/auth/refresh", express.json(), (req, res) => {

  try {

    const { token } = req.body || {};

    if (!token) return res.status(400).json({ error: "missing_token" });

    let decoded;

    try {

      decoded = jwt.verify(token, secretKey, { ignoreExpiration: true });

    } catch (e) {

      return res.status(401).json({ error: "invalid_token" });

    }

    if (!decoded?.email)

      return res.status(401).json({ error: "invalid_payload" });

    const newToken = jwt.sign(

      { email: decoded.email, role: decoded.role },

      secretKey,

      { expiresIn: "1h" }

    );

    return res.json({ token: newToken });

  } catch (e) {

    console.error("/auth/refresh error", e);

    return res.status(500).json({ error: "refresh_failed" });

  }

});



const postUploadsDir = path.join(UPLOADS_DIR, "posts");

ensureDir(postUploadsDir);



// Enhanced multer config for posts with image and video support

const postUploadStorage = multer.diskStorage({

  destination: function (req, file, cb) {

    cb(null, postUploadsDir);

  },

  filename: function (req, file, cb) {

    const ext = path.extname(file.originalname) || "";

    const prefix = file.mimetype.startsWith("video/") ? "video" : "image";

    cb(

      null,

      `post_${prefix}_${Date.now()}_${Math.random()

        .toString(36)

        .substr(2, 9)}${ext}`

    );

  },

});



const postUpload = multer({

  storage: postUploadStorage,

  limits: {

    fileSize: 50 * 1024 * 1024, // 50MB for videos

  },

  fileFilter: (req, file, cb) => {

    const allowedTypes = [

      // Images

      "image/jpeg",

      "image/png",

      "image/gif",

      "image/webp",

      "image/bmp",

      // Videos

      "video/mp4",

      "video/mpeg",

      "video/quicktime",

      "video/webm",

      "video/avi",

    ];

    if (allowedTypes.includes(file.mimetype)) {

      cb(null, true);

    } else {

      cb(

        new Error(

          "???????? ???????? ???????????????? ???????????????. ?????? ???????????? (JPG, PNG, GIF, WebP) ?? ???????????????? ?????????? (MP4, WebM) ???????? ??????????"

        )

      );

    }

  },

});



app.post(

  "/posts/upload",

  authenticateToken,

  postUpload.array("media", 10),

  async (req, res) => {

    try {

      if (!req.files || req.files.length === 0) {

        return res.status(400).json({

          success: false,

          message: "?????? ?????????? ?????????? ??????",

        });

      }



      const mediaFiles = req.files.map((file) => {

        const isVideo = file.mimetype.startsWith("video/");

        return {

          url: `/uploads/posts/${file.filename}`,

          type: isVideo ? "video" : "image",

          mimetype: file.mimetype,

          originalName: file.originalname,

          size: file.size,

        };

      });



      res.status(200).json({

        success: true,

        message: "??????????????? ???? ???????????? ?????????? ????????",

        mediaFiles,

      });

    } catch (error) {

      console.error("Error uploading post media:", error);

      res.status(500).json({

        success: false,

        message: error.message || "?????? ???? ?????????? ???????????????",

      });

    }

  }

);



// ===== Share Endpoints =====



// Generic share endpoint (increment share count)

const createShareEndpoint = (entityType, filePath) => {

  return async (req, res) => {

    try {

      const entityId = req.params.id;

      const userEmail = req.user.email;



      const data = await fs.promises.readFile(filePath, "utf8");

      const entities = JSON.parse(data || "[]");



      const entity = entities.find((e) => e.id === entityId);

      if (!entity) {

        return res.status(404).json({ error: `${entityType} not found` });

      }



      // Initialize shares count if not exists

      if (typeof entity.shares !== "number") {

        entity.shares = 0;

      }



      // Increment share count

      entity.shares += 1;



      // Update last shared info

      entity.lastSharedAt = new Date().toISOString();

      entity.lastSharedBy = userEmail;



      // Track who shared (for analytics)

      if (!Array.isArray(entity.sharedBy)) {

        entity.sharedBy = [];

      }

      if (!entity.sharedBy.includes(userEmail)) {

        entity.sharedBy.push(userEmail);

      }



      await fs.promises.writeFile(filePath, JSON.stringify(entities, null, 2));



      res.json({

        message: "????????????????????????? ???? ???????????? ?????????? ????",

        shares: entity.shares,

        entity: entity,

      });

    } catch (error) {

      console.error(`Share ${entityType} error:`, error);

      res.status(500).json({ error: "?????? ???? ?????????????????????????" });

    }

  };

};



// Generic internal share endpoint (send notifications)

const createInternalShareEndpoint = (entityType, filePath) => {

  return async (req, res) => {

    try {

      const entityId = req.params.id;

      const userEmail = req.user.email;

      const { userIds, message, entityUrl } = req.body;



      if (!Array.isArray(userIds) || userIds.length === 0) {

        return res.status(400).json({

          error:

            "?????????? ?????????? ???? ?????????? ???? ???????????? ????????",

        });

      }



      // Read the entity to get its title

      const data = await fs.promises.readFile(filePath, "utf8");

      const entities = JSON.parse(data || "[]");

      const entity = entities.find((e) => e.id === entityId);



      if (!entity) {

        return res.status(404).json({ error: `${entityType} not found` });

      }



      // Create notification/message for each user

      const inboxData = await fs.promises.readFile(inboxFilePath, "utf8");

      const inbox = JSON.parse(inboxData || "[]");



      const entityTitle =

        entity.title ||

        entity.name ||

        entity.activityname ||

        entity.projectname ||

        entityId;



      for (const userId of userIds) {

        const notification = {

          id: uuidv4(),

          type: "share",

          fromUser: userEmail,

          toUser: userId,

          entityType: entityType,

          entityId: entityId,

          entityTitle: entityTitle,

          message:

            message ||

            `${entityType} ???? ???? ?????? ???? ???????????? ???????????? ??????`,

          entityUrl: entityUrl,

          createdAt: new Date().toISOString(),

          read: false,

        };



        inbox.push(notification);

      }



      await fs.promises.writeFile(

        inboxFilePath,

        JSON.stringify(inbox, null, 2)

      );



      res.json({

        message: "???????? ???? ???????????? ?????????? ????",

        notificationCount: userIds.length,

      });

    } catch (error) {

      console.error(`Internal share ${entityType} error:`, error);

      res.status(500).json({ error: "?????? ???? ?????????? ????????" });

    }

  };

};



// Generic bookmark endpoint

const createBookmarkEndpoint = (entityType, filePath) => {

  return async (req, res) => {

    try {

      const entityId = req.params.id;

      const userEmail = req.user.email;



      // Read user's bookmarks

      const usersData = await fs.promises.readFile(usersFilePath, "utf8");

      const users = JSON.parse(usersData || "[]");



      const user = users.find((u) => u.email === userEmail);

      if (!user) {

        return res.status(404).json({ error: "?????????? ???????? ??????" });

      }



      // Initialize bookmarks if not exists

      if (!Array.isArray(user.bookmarks)) {

        user.bookmarks = [];

      }



      // Add bookmark if not already exists

      const bookmarkKey = `${entityType}:${entityId}`;

      if (!user.bookmarks.some((b) => b.key === bookmarkKey)) {

        user.bookmarks.push({

          key: bookmarkKey,

          entityType: entityType,

          entityId: entityId,

          createdAt: new Date().toISOString(),

        });

      }



      await fs.promises.writeFile(

        usersFilePath,

        JSON.stringify(users, null, 2)

      );



      res.json({

        message: "???? ???????????? ?????????? ????",

        bookmarks: user.bookmarks,

      });

    } catch (error) {

      console.error(`Bookmark ${entityType} error:`, error);

      res.status(500).json({ error: "?????? ???? ?????????????????????" });

    }

  };

};



// Register share endpoints for all entity types

app.post(

  "/activitys/:id/share",

  authenticateToken,

  createShareEndpoint("activity", activitysFilePath)

);

app.post(

  "/activitys/:id/share/internal",

  authenticateToken,

  createInternalShareEndpoint("activity", activitysFilePath)

);

app.post(

  "/activitys/:id/bookmark",

  authenticateToken,

  createBookmarkEndpoint("activity", activitysFilePath)

);



app.post(

  "/projects/:id/share",

  authenticateToken,

  createShareEndpoint("project", projectsFilePath)

);

app.post(

  "/projects/:id/share/internal",

  authenticateToken,

  createInternalShareEndpoint("project", projectsFilePath)

);

app.post(

  "/projects/:id/bookmark",

  authenticateToken,

  createBookmarkEndpoint("project", projectsFilePath)

);



app.post(

  "/posts/:id/share",

  authenticateToken,

  createShareEndpoint("post", postsFilePath)

);

app.post(

  "/posts/:id/share/internal",

  authenticateToken,

  createInternalShareEndpoint("post", postsFilePath)

);

app.post(

  "/posts/:id/bookmark",

  authenticateToken,

  createBookmarkEndpoint("post", postsFilePath)

);



// Resources internal share endpoint (send to users)

app.post(

  "/resources/:id/share/internal",

  authenticateToken,

  createInternalShareEndpoint("resource", resourcesFilePath)

);



// ===============================================

// ADS MANAGEMENT ENDPOINTS

// ===============================================



// Get all ads (public)

app.get("/ads", (req, res) => {

  try {

    const adsData = readAdsData();

    const now = new Date();



    // Filter active ads (within date range or no dates set)

    const activeAds = adsData.ads

      .filter((ad) => {

        if (ad.startDate && new Date(ad.startDate) > now) return false;

        if (ad.endDate && new Date(ad.endDate) < now) return false;

        return true;

      })

      .sort((a, b) => (a.order || 0) - (b.order || 0));



    res.json(activeAds);

  } catch (err) {

    console.error("Error reading ads:", err);

    res.status(500).json({ error: "Error reading ads" });

  }

});



// Get all ads (admin - includes inactive)

app.get("/admin/ads", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    const adsData = readAdsData();

    res.json(adsData.ads.sort((a, b) => (a.order || 0) - (b.order || 0)));

  } catch (err) {

    console.error("Error reading ads:", err);

    res.status(500).json({ error: "Error reading ads" });

  }

});



// Upload new ad (admin only)

app.post(

  "/ads/upload",

  authenticateToken,

  uploadMultiple.array("images", 10),

  (req, res) => {

    try {

      const requesterRole = (req.user?.role || "").toLowerCase();

      if (requesterRole !== "admin") {

        return res

          .status(403)

          .json({ success: false, message: "Unauthorized" });

      }



      if (!req.files || req.files.length === 0) {

        return res

          .status(400)

          .json({ success: false, message: "No files uploaded" });

      }



      const fileNames = req.files.map((file) => file.filename);

      const newAds = addAdFiles(fileNames);



      res.json({ success: true, ads: newAds });

    } catch (err) {

      console.error("Error uploading ads:", err);

      res.status(500).json({ success: false, message: "Error uploading ads" });

    }

  }

);



// Update ad details (admin only)

app.put("/ads/:id", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    const { id } = req.params;

    const { link, startDate, endDate } = req.body;

    const adsData = readAdsData();



    const adIndex = adsData.ads.findIndex((ad) => ad.id === id);

    if (adIndex === -1) {

      return res.status(404).json({ success: false, message: "Ad not found" });

    }



    if (link !== undefined) adsData.ads[adIndex].link = link;

    if (startDate !== undefined) adsData.ads[adIndex].startDate = startDate;

    if (endDate !== undefined) adsData.ads[adIndex].endDate = endDate;



    writeAdsData(adsData);

    res.json({ success: true, ad: adsData.ads[adIndex] });

  } catch (err) {

    console.error("Error updating ad:", err);

    res.status(500).json({ success: false, message: "Error updating ad" });

  }

});



// Delete ad (admin only)

app.delete("/ads/:id", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    const { id } = req.params;

    const adsData = readAdsData();



    const adIndex = adsData.ads.findIndex((ad) => ad.id === id);

    if (adIndex === -1) {

      return res.status(404).json({ success: false, message: "Ad not found" });

    }



    const removedAd = adsData.ads[adIndex];



    // Delete physical file

    const filePath = path.join(UPLOADS_DIR, removedAd.filename);

    if (fs.existsSync(filePath)) {

      try {

        fs.unlinkSync(filePath);

      } catch (err) {

        console.error(`??? Error deleting ad file: ${filePath}`, err.message);

      }

    }



    // Remove from array

    adsData.ads.splice(adIndex, 1);



    // Reorder remaining ads

    adsData.ads.forEach((ad, i) => {

      ad.order = i;

    });



    writeAdsData(adsData);

    res.json({ success: true, message: "Ad deleted successfully" });

  } catch (err) {

    console.error("Error deleting ad:", err);

    res.status(500).json({ success: false, message: "Error deleting ad" });

  }

});



// Reorder ads (admin only)

app.post("/ads/reorder", authenticateToken, (req, res) => {

  try {

    const requesterRole = (req.user?.role || "").toLowerCase();

    if (requesterRole !== "admin") {

      return res.status(403).json({ success: false, message: "Unauthorized" });

    }



    const { ads } = req.body;

    if (!Array.isArray(ads)) {

      return res

        .status(400)

        .json({ success: false, message: "Invalid ads array" });

    }



    const adsData = readAdsData();

    adsData.ads = ads.map((ad, i) => ({ ...ad, order: i }));

    writeAdsData(adsData);



    res.json({ success: true, message: "Ads reordered successfully" });

  } catch (err) {

    console.error("Error reordering ads:", err);

    res.status(500).json({ success: false, message: "Error reordering ads" });

  }

});



// Track ad click

app.post("/ads/:id/click", (req, res) => {

  try {

    const { id } = req.params;

    const adsData = readAdsData();



    const ad = adsData.ads.find((a) => a.id === id);

    if (ad) {

      ad.clicks = (ad.clicks || 0) + 1;

      writeAdsData(adsData);

    }



    res.json({ success: true });

  } catch (err) {

    console.error("Error tracking click:", err);

    res.status(500).json({ success: false });

  }

});



// Track ad view

app.post("/ads/:id/view", (req, res) => {

  try {

    const { id } = req.params;

    const adsData = readAdsData();



    const ad = adsData.ads.find((a) => a.id === id);

    if (ad) {

      ad.views = (ad.views || 0) + 1;

      writeAdsData(adsData);

    }



    res.json({ success: true });

  } catch (err) {

    console.error("Error tracking view:", err);

    res.status(500).json({ success: false });

  }

});



// Health check endpoint

app.get("/health", (req, res) => {

  const health = {

    status: "OK",

    timestamp: new Date().toISOString(),

    uptime: Math.floor(process.uptime()),

    environment: process.env.NODE_ENV || "development",

    version: "1.0.0",

    pid: process.pid,

    memory: {

      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),

      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),

    },

    checks: {

      dataFiles: {

        users: fs.existsSync(usersFilePath),

        projects: fs.existsSync(projectsFilePath),

        activities: fs.existsSync(activitysFilePath),

      },

      uploads: fs.existsSync(UPLOADS_DIR),

    },

  };



  res.json(health);

});



if (process.env.A1_DISABLE_LISTEN !== "1") {

  // Initialize mailer before starting server

  // Support Email Endpoint

  app.post("/support/email", (req, res) => {

    try {

      const { subject, message, email: userEmail, name } = req.body;



      // Validate required fields

      if (!subject || !message || !userEmail) {

        return res.status(400).json({

          success: false,

          message: "Subject, message, and email are required",

        });

      }



      // Create timestamp for email record

      const timestamp = new Date().toISOString();

      const emailData = {

        id: Date.now() + Math.random(),

        subject,

        message,

        userEmail,

        name: name || "Anonymous",

        timestamp,

        status: "received",

      };



      // For now, save to a simple log file (you can enhance this later)

      const supportEmailsFile = path.join(

        __dirname,

        "data",

        "support-emails.json"

      );



      // Read existing emails or create empty array

      let supportEmails = [];

      if (fs.existsSync(supportEmailsFile)) {

        try {

          const data = fs.readFileSync(supportEmailsFile, "utf8");

          supportEmails = JSON.parse(data);

        } catch (err) {

          console.error("[server] Error reading support emails:", err);

          supportEmails = [];

        }

      }



      // Add new email

      supportEmails.push(emailData);



      // Save back to file

      fs.writeFileSync(

        supportEmailsFile,

        JSON.stringify(supportEmails, null, 2)

      );



      res.json({

        success: true,

        message: "Your support request has been received successfully",

      });

    } catch (error) {

      console.error("[server] Support email error:", error);

      res.status(500).json({

        success: false,

        message: "Failed to process support request",

      });

    }

  });



  initMailer().catch((err) =>

    console.error("[server] mailer init error:", err)

  );



  app.listen(port, "0.0.0.0", () => {

    console.log(`Server running on 0.0.0.0:${port}`);

    console.log(`Health check available at: http://0.0.0.0:${port}/health`);

  }).on("error", (err) => {

    if (err && (err.code === "EADDRINUSE" || /address already in use/i.test(String(err)))) {

      console.error(`[server] Port ${port} is already in use. Exiting.`);

      process.exit(1);

    } else {

      console.error("[server] Failed to start server:", err);

      process.exit(1);

    }

  });

}



export default app;

