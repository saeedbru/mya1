import express from "express";



import fs from "fs";



import path from "path";



import jwt from "jsonwebtoken";



import multer from "multer";



import { v4 as uuidv4 } from "uuid";



import authenticateToken from "../middleware/authenticate.js";



import {



  usersFilePath,



  activitysFilePath,



  projectsFilePath,



  UPLOADS_DIR,



  commentsFilePath,



} from "../utils/paths.js";



import { applyMasking } from "../utils/masking.js";

import { writeFileLocked } from "../utils/fileLocking.js";

import { validateRequired, ValidationError } from "../utils/validation.js";



import {



  ensureSchedule,



  adjustActivityRootFinishFromTasks,



  mapMilestoneToTask,



  mapTaskToMilestone,



  recomputeMilestoneDatesForProject,



  adjustProjectPlannedStartToEarliestActivity,



  adjustProjectPlannedFinishToLatestActivity,



} from "../utils/schedule.js";



import {



  enrichWithInteractions,



  toggleLike,



  addComment,



} from "../utils/interactions.js";



import {



  requireActivityEditPermissionUpdated,



  loadActivityById,



  loadProjectById,



  isAdmin as isAdminUser,



} from "../utils/permissions.js";



import {



  readInbox,



  writeInbox,



  sendInboxEmail,



  deleteInboxItemsByItemId,



} from "../utils/inbox.js";



import { ensureDir, safeRemoveUpload } from "../utils/paths.js";



import {



  createSmartActivityPost,



  analyzeEntityChanges,



} from "./postsRoutes.js";







const router = express.Router(); // mounted at /activitys



export const publicActivitysRouter = express.Router(); // mounted at /public/activitys



const secretKey =



  process.env.JWT_SECRET ||



  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";







// Simple multer storage mirroring server.js naming for activity uploads



const storage = multer.diskStorage({



  destination: (req, file, cb) => cb(null, UPLOADS_DIR),



  filename: (req, file, cb) => {



    const ext = path.extname(file.originalname || file.filename || "");



    const activityId =



      req.params.id || req.body.activityId || req.body.activityID || "unknown";



    const name = `activityAlbum_${activityId}_${Date.now()}${ext}`;



    cb(null, name);



  },



});



const upload = multer({ storage });







// Create activity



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



    const newActivity = body;



    const raw = await fs.promises.readFile(activitysFilePath, "utf8");



    const list = raw ? JSON.parse(raw) : [];



    newActivity.id = newActivity.id || uuidv4();



    newActivity.createdAt = new Date().toISOString();



    ensureSchedule(newActivity);







    // Initialize assignments array



    newActivity.assignments = newActivity.assignments || [];







    // Load users once for both creator and coordinator



    let users = [];



    try {



      const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



      users = usersRaw ? JSON.parse(usersRaw) : [];



    } catch (_) {}







    // Add creator to assignments



    let creatorUserId = null;



    try {



      const authHeader = req.headers["authorization"];



      if (authHeader) {



        const token = authHeader.split(" ")[1];



        const decoded = jwt.verify(token, secretKey);



        const creatorEmail = decoded?.email || null;



        const u = users.find((x) => x.email === creatorEmail);



        if (u) {



          creatorUserId = u.id;



          // Add creator assignment (NO inbox notification - creator knows they created it)



          newActivity.assignments.push({



            role: "creator",



            masking: "private",



            targetUserId: u.id,



            createdAt: new Date().toISOString(),



            updatedAt: new Date().toISOString(),



          });;



        }



      }



    } catch (_) {}







    // Add coordinator to assignments if provided



    if (newActivity.coordinator) {



      try {



        const coordEmail = String(newActivity.coordinator).toLowerCase().trim();



        const coordUser = users.find(



          (x) =>



            (x.email || "").toLowerCase() === coordEmail ||



            (x.username || "").toLowerCase() === coordEmail



        );



        if (coordUser) {



          newActivity.assignments.push({



            role: "coordinator",



            masking: "pending",



            targetUserId: coordUser.id,



            targetEmail: coordUser.email,



            createdAt: new Date().toISOString(),



            updatedAt: new Date().toISOString(),



          });







          // Create inbox notification for coordinator (if not self-assignment)



          if (String(coordUser.id) !== String(creatorUserId)) {



            try {



              const { readInbox, writeInbox, sendInboxEmail } = await import("../utils/inbox.js");



              const inboxItems = readInbox();



              const newItem = {



                id: uuidv4(),



                toEmail: coordUser.email,



                toUserId: coordUser.id,



                fromEmail: req.user?.email || null,



                fromUserId: creatorUserId,



                type: "activity",



                itemId: newActivity.id,



                role: "coordinator",



                masking: "pending",



                createdAt: new Date().toISOString(),



              };



              inboxItems.push(newItem);



              writeInbox(inboxItems);



              try { sendInboxEmail(newItem); } catch (_) {}





            } catch (inboxError) {



              console.error("Failed to create inbox notification for coordinator:", inboxError);



            }



          }



        }



      } catch (_) {}



    }







    // Persist creatorId if available so posts can attribute to the user



    if (creatorUserId) {



      newActivity.creatorId = creatorUserId;



    }







    list.push(newActivity);



    await fs.promises.writeFile(



      activitysFilePath,



      JSON.stringify(list, null, 2)



    );







    // Create automatic post



    try {



      const { createActivityPost } = await import("./postsRoutes.js");



      await createActivityPost("activity_created", newActivity, creatorUserId);



    } catch (e) {



      console.error("Failed to create activity post:", e);



    }







    return res



      .status(200)



      .json({ message: "Activity added successfully!", activity: newActivity });



  } catch (e) {



    return res.status(500).json({ error: "Error processing the data" });



  }



});







// Authenticated list with masking



router.get("/", authenticateToken, (req, res) => {



  fs.readFile(activitysFilePath, "utf8", async (err, data) => {



    if (err)



      return res.status(500).json({ message: "Error reading activities file" });



    try {



      const raw = data ? JSON.parse(data) : [];



      // resolve current userId for viewer mask



      let currentUserId = null;



      try {



        const usersRaw = fs.readFileSync(usersFilePath, "utf8");



        const users = usersRaw ? JSON.parse(usersRaw) : [];



        const u = users.find((x) => x.email === req.user?.email);



        currentUserId = u?.id || null;



      } catch (_) {}



      const acts = raw



        .map((a) => ensureSchedule(a))



        .map((a) =>



          applyMasking(a, "activity", { viewerUserId: currentUserId })



        );



      return res.json(acts);



    } catch (e) {



      return res



        .status(500)



        .json({ message: "Error processing activities data" });



    }



  });



});







// Get by id with masking



router.get("/:id", async (req, res) => {



  const { id } = req.params;



  try {



    const data = await fs.promises.readFile(activitysFilePath, "utf8");



    const activitys = data ? JSON.parse(data) : [];



    const activity = ensureSchedule(activitys.find((p) => p.id === id));



    if (!activity) return res.status(404).send("Activity not found");



    // Determine requester (if any)



    let requesterEmail = null;



    try {



      const authHeader = req.headers["authorization"];



      if (authHeader) {



        const token = authHeader.split(" ")[1];



        if (token) {



          const decoded = jwt.verify(token, secretKey);



          requesterEmail = decoded?.email || null;



        }



      }



    } catch (_) {}







    // Gate private/hidden detail strictly by activity.visibility



    if (activity.visibility === "private" || activity.visibility === "hidden") {



      try {



        const authHeader = req.headers["authorization"];



        if (!authHeader) return res.status(404).send("Activity not found");



        const token = authHeader.split(" ")[1];



        const decoded = jwt.verify(token, secretKey);



        const email = decoded?.email || null;



        let isAdmin = false;



        try {



          const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



          const users = usersRaw ? JSON.parse(usersRaw) : [];



          const u = users.find((x) => x.email === email);



          isAdmin = (u?.role || "").toLowerCase() === "admin";



        } catch (_) {}



        // Allow if admin, or activity creator, or ACL.view contains viewer



        const aclView = Array.isArray(activity?.acl?.view)



          ? activity.acl.view.map((e) => String(e).toLowerCase())



          : [];



        const allowed =



          isAdmin ||



          (activity.creatorEmail && activity.creatorEmail === email) ||



          (email && aclView.includes(String(email).toLowerCase()));



        if (!allowed) return res.status(404).send("Activity not found");



      } catch (_) {



        return res.status(404).send("Activity not found");



      }



    }







    let masked = { ...activity };



    try {



      let currentUserId = null;



      if (requesterEmail) {



        const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



        const users = usersRaw ? JSON.parse(usersRaw) : [];



        const u = users.find((x) => x.email === requesterEmail);



        currentUserId = u?.id || null;



      }



      masked = applyMasking(masked, "activity", {



        viewerUserId: currentUserId,



        viewerEmail: requesterEmail,



      });



    } catch (_) {



      masked = applyMasking(masked, "activity", { publicView: true });



    }



    return res.json(enrichWithInteractions(masked, "activity"));



  } catch (e) {



    return res



      .status(500)



      .json({ error: "Error processing the activity data" });



  }



});







// Update activity basic fields



router.put("/:id", async (req, res) => {



  const { id } = req.params;



  try {



    const data = await fs.promises.readFile(activitysFilePath, "utf8");



    const activitys = JSON.parse(data || "[]");



    const idx = activitys.findIndex((a) => a.id === id);



    if (idx === -1)



      return res.status(404).json({ message: "Activity not found" });







    // Store old data for change analysis



    const oldActivity = JSON.parse(JSON.stringify(activitys[idx]));



    // If attempting to change projectID directly and requester is not Admin, block



    try {



      const incoming = req.body || {};



      const hasProjectIdChange = Object.prototype.hasOwnProperty.call(



        incoming,



        "projectID"



      );



      if (hasProjectIdChange) {



        // Check auth header



        let requester = null;



        try {



          const authHeader = req.headers["authorization"];



          if (authHeader) {



            const token = authHeader.split(" ")[1];



            const decoded = jwt.verify(token, secretKey);



            requester = decoded || null;



          }



        } catch (_) {}



        if (!requester || !isAdminUser(requester)) {



          return res.status(403).json({



            error: "forbidden_project_assignment_direct",



            message:



              "Direct project assignment is restricted. Coordinators must request owner approval.",



          });



        }



      }



    } catch (_) {}



    activitys[idx] = {



      ...activitys[idx],



      ...(req.body || {}),



      updatedAt: new Date().toISOString(),



    };







    // Remove coordinator field if present (should only be in assignments)



    delete activitys[idx].coordinator;







    await fs.promises.writeFile(



      activitysFilePath,



      JSON.stringify(activitys, null, 2)



    );







    // If coordinator changed, update assignments array and create inbox item



    try {



      const incoming = req.body || {};



      const oldActivity = activitys[idx];



      const oldCoordAssignment = (oldActivity?.assignments || []).find(



        (a) => String(a?.role || "").toLowerCase() === "coordinator"



      );



      const newCoordinatorEmail = incoming.coordinator;



      const oldCoordUserId = oldCoordAssignment?.targetUserId;







      if (newCoordinatorEmail) {



        // Resolve coordinator user



        const usersData = await fs.promises.readFile(usersFilePath, "utf8");



        const users = usersData ? JSON.parse(usersData) : [];



        const coordUser = users.find(



          (user) => user.email === newCoordinatorEmail



        );







        if (coordUser?.email) {



          // Update assignments array - remove old coordinator and add new one



          activitys[idx].assignments = activitys[idx].assignments || [];



          activitys[idx].assignments = activitys[idx].assignments.filter(



            (a) => String(a?.role || "").toLowerCase() !== "coordinator"



          );



          activitys[idx].assignments.push({



            role: "coordinator",



            masking: "pending",



            targetUserId: coordUser.id,



            createdAt: new Date().toISOString(),



            updatedAt: new Date().toISOString(),



          });







          // Save updated assignments



          await fs.promises.writeFile(



            activitysFilePath,



            JSON.stringify(activitys, null, 2)



          );







          // Get requester info



          let fromEmail = null;



          let fromUserId = null;



          try {



            const authHeader = req.headers["authorization"];



            if (authHeader) {



              const token = authHeader.split(" ")[1];



              const decoded = jwt.verify(token, secretKey);



              fromEmail = decoded?.email || null;



              const u = users.find((x) => x.email === fromEmail);



              if (u?.id) fromUserId = u.id;



            }



          } catch (_) {}







          const { readInbox, writeInbox } = await import("../utils/inbox.js");



          const items = readInbox();



          const newItem = {



            id: uuidv4(),



            toEmail: coordUser.email,



            toUserId: coordUser.id,



            fromEmail,



            fromUserId,



            type: "activity",



            itemId: activitys[idx].id,



            message: `You were assigned as coordinator to activity: ${activitys[idx].activityname}`,



            role: "coordinator",



            masking: "pending",



            createdAt: new Date().toISOString(),



          };



          items.push(newItem);



          writeInbox(items);



          try { sendInboxEmail(newItem); } catch (_) {}



        }



      }



    } catch (ie) {



      console.error("Failed to create inbox item for coordinator change:", ie);



    }







    // Analyze changes and create smart posts



    try {



      const changes = analyzeEntityChanges(



        oldActivity,



        activitys[idx],



        "activity"



      );



      let userId = null;







      try {



        const authHeader = req.headers["authorization"];



        if (authHeader) {



          const token = authHeader.split(" ")[1];



          const decoded = jwt.verify(token, secretKey);



          const usersData = await fs.promises.readFile(usersFilePath, "utf8");



          const users = usersData ? JSON.parse(usersData) : [];



          const user = users.find((u) => u.email === decoded?.email);



          userId = user?.id;



        }



      } catch (_) {}







      userId = userId || activitys[idx].creatorId;







      for (const change of changes) {



        await createSmartActivityPost(



          userId,



          "activity",



          id,



          change.type,



          change.data,



          activitys[idx]



        );



      }



    } catch (postError) {



      console.error("Failed to create smart activity posts:", postError);



      // Don't fail the update if posting fails



    }







    return res.json({



      message: "Activity updated successfully!",



      activity: activitys[idx],



    });



  } catch (e) {



    return res



      .status(500)



      .json({ error: "Error processing the activity data" });



  }



});







// Delete activity



router.delete("/:id", authenticateToken, async (req, res) => {



  const { id } = req.params;



  try {



    const data = await fs.promises.readFile(activitysFilePath, "utf8");



    let activitys = JSON.parse(data || "[]");



    if (!activitys.some((a) => a.id === id))



      return res.status(404).json({ message: "Activity not found" });



    activitys = activitys.filter((a) => a.id !== id);



    await fs.promises.writeFile(



      activitysFilePath,



      JSON.stringify(activitys, null, 2)



    );



    // Purge related inbox items



    try {



      deleteInboxItemsByItemId(id, "activity");



      deleteInboxItemsByItemId(id, "activityProjectLink");



    } catch (ie) {



      console.warn("[inbox][purge on activity delete] failed", ie);



    }



    return res.status(200).json({ message: "Activity deleted successfully!" });



  } catch (e) {



    return res



      .status(500)



      .json({ error: "Error processing the activity data" });



  }



});







// Likes/comments moved to interactionsRoutes via server mounting







// Activity schedule



router.get("/:id/schedule", async (req, res) => {



  const { id } = req.params;



  try {



    const raw = await fs.promises.readFile(activitysFilePath, "utf8");



    const list = raw ? JSON.parse(raw) : [];



    const act = list.find((a) => a.id === id);



    if (!act) return res.status(404).json({ error: "activity_not_found" });



    ensureSchedule(act);



    return res.json(act.schedule);



  } catch (e) {



    return res.status(500).json({ error: "server_error" });



  }



});







router.put(



  "/:id/schedule",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



        /* ignore */



      }



      return res.json({ success: true, schedule: s });



    } catch (e) {



      return res.status(500).json({ error: "server_error" });



    }



  }



);







// Milestones and tasks CRUD for activity



router.post(



  "/:id/schedule/milestones",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







// Helper to check if requester is a Coordinator on an activity (by userId/email)



async function isCoordinatorForActivity(activity, requester) {



  try {



    const assignments = Array.isArray(activity?.assignments)



      ? activity.assignments



      : [];



    const meId = requester?.id != null ? String(requester.id) : null;



    const meEmail = (requester?.email || "").toLowerCase();



    return assignments.some((a) => {



      const roleLc = String(a?.role || "").toLowerCase();



      if (roleLc !== "coordinator") return false;



      const st = String(a?.status || "public").toLowerCase();



      if (["rejected"].includes(st)) return false;



      const tu = a?.targetUserId != null ? String(a.targetUserId) : null;



      const te = (a?.targetEmail || "").toLowerCase();



      if (meId && tu && meId === tu) return true;



      if (meEmail && te && meEmail === te) return true;



      return false;



    });



  } catch (_) {



    return false;



  }



}







// POST /activitys/:id/project-link/request



// Body: { projectId }



// Only a Coordinator (or Admin) can request linking an activity to a project.



// Creates activity.projectLink = { projectId, status: 'pending', requestedByUserId, requestedByEmail, requestedAt }



// Sends inbox items to Project Owner(s) of the target project.



router.post(



  "/:id/project-link/request",



  authenticateToken,



  async (req, res) => {



    try {



      const requester = req.user || {};



      const { id } = req.params;



      const { projectId } = req.body || {};



      if (!projectId)



        return res.status(400).json({ error: "projectId_required" });



      const activity = await loadActivityById(id);



      if (!activity)



        return res.status(404).json({ error: "activity_not_found" });



      const project = await loadProjectById(projectId);



      if (!project) return res.status(404).json({ error: "project_not_found" });



      const admin = isAdminUser(requester);



      const allowed =



        admin || (await isCoordinatorForActivity(activity, requester));



      if (!allowed)



        return res.status(403).json({



          error: "forbidden",



          message: "Only Coordinators can request project assignment.",



        });







      // Persist projectLink pending on activity



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const list = raw ? JSON.parse(raw) : [];



      const aIdx = list.findIndex((a) => String(a.id) === String(id));



      if (aIdx === -1)



        return res.status(404).json({ error: "activity_not_found" });



      const now = new Date().toISOString();



      list[aIdx].projectLink = {



        projectId: String(projectId),



        status: "pending",



        requestedByUserId: requester?.id || null,



        requestedByEmail: requester?.email || null,



        requestedAt: now,



        updatedAt: now,



      };



      list[aIdx].updatedAt = now;



      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(list, null, 2)



      );







      // Create inbox items for all Project Owner(s)



      try {



        const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



        const users = usersRaw ? JSON.parse(usersRaw) : [];



        const owners = Array.isArray(project?.stakeholders)



          ? project.stakeholders.filter(



              (s) => String(s?.role || "").toLowerCase() === "project owner"



            )



          : [];



        const ownerEmails = owners



          .map((s) => {



            const e = s?.assignment?.targetEmail || s?.email || null;



            if (e) return String(e);



            const uid = s?.userId != null ? String(s.userId) : null;



            if (!uid) return null;



            const u = users.find((x) => String(x.id) === uid);



            return u?.email || null;



          })



          .filter(Boolean);



        if (ownerEmails.length > 0) {



          const inboxItems = readInbox();



          ownerEmails.forEach((toEmail) => {



            const newItem = {



              id: uuidv4(),



              type: "activityProjectLink",



              itemId: String(activity.id),



              toEmail,



              fromEmail: requester?.email || null,



              masking: "pending",



              createdAt: now,



              meta: {



                projectId: String(projectId),



                projectName: project?.projectname || project?.name || "",



                activityName:



                  activity?.activityname ||



                  activity?.name ||



                  String(activity.id),



              },



            };



            inboxItems.push(newItem);



            try { sendInboxEmail(newItem); } catch (_) {}



          });



          writeInbox(inboxItems);



        }



      } catch (e) {



        // best-effort



        console.warn("[project-link][inbox] failed", e?.message || e);



      }







      return res.json({ success: true, projectLink: list[aIdx].projectLink });



    } catch (e) {



      console.error("[project-link][request] error", e);



      return res.status(500).json({ error: "server_error" });



    }



  }



);







router.put(



  "/:id/schedule/milestones/:mid",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







router.delete(



  "/:id/schedule/milestones/:mid",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







router.post(



  "/:id/schedule/tasks",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      if (idx === -1) {



        return res.status(404).json({ error: "activity_not_found" });



      }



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







router.put(



  "/:id/schedule/tasks/:tid",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



          delete up.assignees;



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







router.delete(



  "/:id/schedule/tasks/:tid",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      return res.status(500).json({ error: "server_error" });



    }



  }



);







// Cover image endpoints



router.delete("/:id/coverimage", authenticateToken, async (req, res) => {



  try {



    const { id } = req.params;



    const raw = await fs.promises.readFile(activitysFilePath, "utf8");



    const acts = raw ? JSON.parse(raw) : [];



    const idx = acts.findIndex((a) => a.id === id);



    if (idx === -1) return res.status(404).json({ error: "not_found" });



    const prev = acts[idx].coverimage;



    acts[idx].coverimage = null;



    await writeFileLocked(activitysFilePath, JSON.stringify(acts, null, 2));



    if (prev && typeof prev === "string") safeRemoveUpload(prev);



    return res.json({ ok: true });



  } catch (_) {



    return res.status(500).json({ error: "failed_clear_cover" });



  }



});







router.put("/:id/coverimage", authenticateToken, async (req, res) => {



  try {



    const { id } = req.params;



    const { imagePath } = req.body || {};



    if (!imagePath || typeof imagePath !== "string")



      return res.status(400).json({ error: "imagePath_required" });



    const raw = await fs.promises.readFile(activitysFilePath, "utf8");



    const acts = raw ? JSON.parse(raw) : [];



    const idx = acts.findIndex((a) => a.id === id);



    if (idx === -1) return res.status(404).json({ error: "not_found" });



    const act = acts[idx];



    const imgs = Array.isArray(act.images) ? act.images : [];



    const candidate = imagePath;



    if (



      !imgs.includes(candidate) &&



      !/\/uploads\/activities\//i.test(candidate)



    )



      return res.status(400).json({ error: "not_in_images" });



    const ext = candidate.split("?")[0].split(".").pop() || "jpg";



    const targetRel = `activitys/${id}/activityCoverImage_${id}_1.${ext}`;



    const targetFull = path.join(UPLOADS_DIR, targetRel);



    ensureDir(path.dirname(targetFull));



    const srcRel = candidate.replace(/^.*\/uploads\//, "");



    const srcFull = path.join(UPLOADS_DIR, srcRel);



    if (!fs.existsSync(srcFull))



      return res.status(404).json({ error: "source_not_found" });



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



    act.images = imgs.filter((p) => p !== candidate);



    acts[idx] = act;



    await writeFileLocked(activitysFilePath, JSON.stringify(acts, null, 2));



    return res.json({ coverimage: act.coverimage });



  } catch (e) {



    return res.status(500).json({ error: "failed_set_cover" });



  }



});







// Delete a single image entry and file



router.delete("/:id/images/:imagePath", authenticateToken, async (req, res) => {



  const { id, imagePath } = req.params;



  try {



    const data = await fs.promises.readFile(activitysFilePath, "utf8");



    let activitys = JSON.parse(data || "[]");



    const activity = activitys.find((a) => a.id === id);



    if (!activity)



      return res.status(404).json({ message: "Activity not found" });



    const imgs = Array.isArray(activity.images) ? activity.images : [];



    let matched = null;



    for (const entry of imgs) {



      const val = typeof entry === "string" ? entry : entry && entry.file;



      if (val && val.includes(imagePath)) {



        matched = val;



        break;



      }



    }



    if (!matched)



      return res.status(404).json({ message: "Image not found in activity" });



    safeRemoveUpload(matched);



    activity.images = imgs.filter((entry) => {



      const val = typeof entry === "string" ? entry : entry && entry.file;



      return val !== matched;



    });



    await fs.promises.writeFile(



      activitysFilePath,



      JSON.stringify(activitys, null, 2)



    );



    return res



      .status(200)



      .json({ message: "Image deleted successfully!", removed: matched });



  } catch (e) {



    return res.status(500).json({ error: "Error deleting image" });



  }



});







// Upload images to activity album



router.post(



  "/:id/upload",



  authenticateToken,



  upload.array("images", 10),



  async (req, res) => {



    const { id } = req.params;



    try {



      if (!req.files || req.files.length === 0)



        return res.status(400).json({ message: "No files uploaded" });



      const data = await fs.promises.readFile(activitysFilePath, "utf8");



      const activitys = JSON.parse(data || "[]");



      const activity = activitys.find((a) => a.id === id);



      if (!activity)



        return res.status(404).json({ message: "Activity not found" });



      if (!activity.images) activity.images = [];



      const activityFolder = path.join(UPLOADS_DIR, "activities", id);



      ensureDir(activityFolder);



      // sequential naming base on count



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



        } catch (_) {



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







      // Create post for new images



      try {



        const userId = req.user?.id || activity.creatorId;



        if (userId && newUrls.length > 0) {



          await createSmartActivityPost(



            userId,



            "activity",



            id,



            "media_added",



            {



              addedCount: newUrls.length,



              newMedia: newUrls,



            },



            activity



          );



        }



      } catch (postError) {



        console.error("Failed to create post for uploaded images:", postError);



        // Don't fail the upload if posting fails



      }







      return res.status(200).json({



        message: "Images uploaded successfully",



        activity,



        newFiles: newUrls,



      });



    } catch (e) {



      return res.status(500).json({ message: "Error uploading images" });



    }



  }



);







// ===== Visibility Management =====



router.patch(



  "/:id/visibility",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



  async (req, res) => {



    const { id } = req.params;



    const { visibility } = req.body || {};







    // Validate visibility value



    const validVisibility = ["public", "private", "hidden"];



    if (!validVisibility.includes(visibility)) {



      return res.status(400).json({ error: "Invalid visibility value" });



    }







    try {



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const activities = raw ? JSON.parse(raw) : [];



      const activityIndex = activities.findIndex((a) => a.id === id);







      if (activityIndex === -1) {



        return res.status(404).json({ error: "Activity not found" });



      }







      activities[activityIndex].visibility = visibility;



      activities[activityIndex].updatedAt = new Date().toISOString();







      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(activities, null, 2)



      );







      res.json({



        message: "Activity visibility updated successfully",



        activityId: id,



        visibility: visibility,



      });



    } catch (error) {



      console.error("Error updating activity visibility:", error);



      res.status(500).json({ error: "Failed to update activity visibility" });



    }



  }



);







// ===== ACL Management =====



router.patch(



  "/:id/acl",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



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



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const activities = raw ? JSON.parse(raw) : [];



      const activityIndex = activities.findIndex((a) => a.id === id);







      if (activityIndex === -1) {



        return res.status(404).json({ error: "Activity not found" });



      }







      activities[activityIndex].acl = validatedACL;



      activities[activityIndex].updatedAt = new Date().toISOString();







      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(activities, null, 2)



      );







      res.json({



        message: "Activity ACL updated successfully",



        activityId: id,



        acl: validatedACL,



      });



    } catch (error) {



      console.error("Error updating activity ACL:", error);



      res.status(500).json({ error: "Failed to update activity ACL" });



    }



  }



);







// Add a new assignment



router.post(



  "/:id/assignments",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



  async (req, res) => {



    const { id } = req.params;



    const { role, targetUserId, masking } = req.body || {};







    if (!role || !targetUserId) {



      return res



        .status(400)



        .json({ error: "role and targetUserId are required" });



    }







    try {



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const activities = raw ? JSON.parse(raw) : [];



      const activityIndex = activities.findIndex((a) => a.id === id);







      if (activityIndex === -1) {



        return res.status(404).json({ error: "Activity not found" });



      }







      const activity = activities[activityIndex];



      if (!Array.isArray(activity.assignments)) {



        activity.assignments = [];



      }







      // Check if assignment with same role and targetUserId already exists



      const existingIndex = activity.assignments.findIndex(



        (a) =>



          String(a?.role || "").toLowerCase() ===



            String(role || "").toLowerCase() &&



          String(a?.targetUserId || "") === String(targetUserId || "")



      );







      if (existingIndex !== -1) {



        return res.status(400).json({ error: "Assignment already exists" });



      }







      // Get assignedByUserId from token



      let assignedByUserId = null;



      try {



        const authHeader = req.headers["authorization"];



        if (authHeader) {



          const token = authHeader.split(" ")[1];



          const decoded = jwt.verify(token, secretKey);



          const assignerEmail = decoded?.email || null;



          const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



          const users = usersRaw ? JSON.parse(usersRaw) : [];



          const assigner = users.find((x) => x.email === assignerEmail);



          if (assigner) {



            assignedByUserId = assigner.id;



          }



        }



      } catch (_) {}







      // Create new assignment



      const newAssignment = {



        role: String(role),



        targetUserId: String(targetUserId),



        masking: masking || "pending",



        assignedByUserId: assignedByUserId,



        createdAt: new Date().toISOString(),



        updatedAt: new Date().toISOString(),



      };







      activity.assignments.push(newAssignment);



      activity.updatedAt = new Date().toISOString();







      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(activities, null, 2)



      );







      // Create inbox notification for the assigned user



      try {



        const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");



        const users = usersRaw ? JSON.parse(usersRaw) : [];



        const targetUser = users.find((u) => u.id === targetUserId);







        if (targetUser && targetUser.email) {



          const { readInbox, writeInbox } = await import("../utils/inbox.js");



          const inboxItems = readInbox();



          const newItem = {



            id: uuidv4(),



            toEmail: targetUser.email,



            toUserId: targetUser.id,



            fromEmail: req.user?.email || null,



            fromUserId: assignedByUserId,



            type: "activity",



            itemId: id,



            role: String(role),



            masking: "pending",



            createdAt: new Date().toISOString(),



          };



          inboxItems.push(newItem);



          writeInbox(inboxItems);



          try { sendInboxEmail(newItem); } catch (_) {}



        }



      } catch (inboxError) {



        console.error("Failed to create inbox notification:", inboxError);



      }







      res.json({



        message: "Assignment created successfully",



        assignment: newAssignment,



      });



    } catch (error) {



      console.error("Error creating assignment:", error);



      res.status(500).json({ error: "Failed to create assignment" });



    }



  }



);







// Update a specific assignment (role + targetUserId)



router.put(



  "/:id/assignments/:role/:targetUserId",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



  async (req, res) => {



    const { id, role: oldRole, targetUserId: oldTargetUserId } = req.params;



    const {



      role: newRole,



      targetUserId: newTargetUserId,



      masking,



    } = req.body || {};







    try {



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const activities = raw ? JSON.parse(raw) : [];



      const activityIndex = activities.findIndex((a) => a.id === id);







      if (activityIndex === -1) {



        return res.status(404).json({ error: "Activity not found" });



      }







      const activity = activities[activityIndex];



      if (!Array.isArray(activity.assignments)) {



        activity.assignments = [];



      }







      // Find the assignment to update



      const assignmentIndex = activity.assignments.findIndex(



        (a) =>



          String(a?.role || "").toLowerCase() ===



            String(oldRole || "").toLowerCase() &&



          String(a?.targetUserId || "") === String(oldTargetUserId || "")



      );







      if (assignmentIndex === -1) {



        return res.status(404).json({ error: "Assignment not found" });



      }







      // Update the assignment



      activity.assignments[assignmentIndex] = {



        ...activity.assignments[assignmentIndex],



        role: newRole || activity.assignments[assignmentIndex].role,



        targetUserId:



          newTargetUserId || activity.assignments[assignmentIndex].targetUserId,



        masking: masking || activity.assignments[assignmentIndex].masking,



        updatedAt: new Date().toISOString(),



      };







      activity.updatedAt = new Date().toISOString();







      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(activities, null, 2)



      );







      res.json({



        message: "Assignment updated successfully",



        assignment: activity.assignments[assignmentIndex],



      });



    } catch (error) {



      console.error("Error updating assignment:", error);



      res.status(500).json({ error: "Failed to update assignment" });



    }



  }



);







// Delete a specific assignment (role + targetUserId)



router.delete(



  "/:id/assignments/:role/:targetUserId",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



  async (req, res) => {



    const { id, role, targetUserId } = req.params;







    // Prevent deletion of coordinator role (similar to how it's protected in frontend)



    if (String(role || "").toLowerCase() === "coordinator") {



      return res.status(403).json({



        error: "coordinator_role_protected",



        message:



          "Coordinator role cannot be deleted. You can only change the assigned user.",



      });



    }







    try {



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const activities = raw ? JSON.parse(raw) : [];



      const activityIndex = activities.findIndex((a) => a.id === id);







      if (activityIndex === -1) {



        return res.status(404).json({ error: "Activity not found" });



      }







      const activity = activities[activityIndex];



      if (!Array.isArray(activity.assignments)) {



        return res.status(404).json({ error: "No assignments found" });



      }







      // Filter out the assignment



      const initialLength = activity.assignments.length;



      activity.assignments = activity.assignments.filter(



        (a) =>



          !(



            String(a?.role || "").toLowerCase() ===



              String(role || "").toLowerCase() &&



            String(a?.targetUserId || "") === String(targetUserId || "")



          )



      );







      if (activity.assignments.length === initialLength) {



        return res.status(404).json({ error: "Assignment not found" });



      }







      activity.updatedAt = new Date().toISOString();







      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(activities, null, 2)



      );







      res.json({



        message: "Assignment deleted successfully",



      });



    } catch (error) {



      console.error("Error deleting assignment:", error);



      res.status(500).json({ error: "Failed to delete assignment" });



    }



  }



);







export default router;







// DISABLED: Labor endpoints removed (labor field removed from activities)



/*



// ===== Labor endpoints (inline Users List editing) =====



// PUT /activitys/:id/labor/:rowNumber ??? update a labor row in place (preserve row order)



router.put(



  "/:id/labor/:rowNumber",



  authenticateToken,



  requireActivityEditPermissionUpdated(),



  async (req, res) => {



    try {



      const { id, rowNumber } = req.params;



      const rn = Number(rowNumber);



      const { userEmail, role } = req.body || {};



      if (!rn || !userEmail || !role)



        return res.status(400).json({ error: "invalid_payload" });



      const raw = await fs.promises.readFile(activitysFilePath, "utf8");



      const list = raw ? JSON.parse(raw) : [];



      const idx = list.findIndex((a) => String(a.id) === String(id));



      if (idx === -1) return res.status(404).json({ error: "not_found" });



      const a = list[idx];



      const labor = Array.isArray(a.labor) ? a.labor : [];



      const lIdx = labor.findIndex(



        (r) => Number(r?.rowNumber || 0) === Number(rn)



      );



      if (lIdx === -1) return res.status(404).json({ error: "row_not_found" });







      // Resolve user by email (create if missing)



      let users = [];



      try {



        const uraw = await fs.promises.readFile(usersFilePath, "utf8");



        users = uraw ? JSON.parse(uraw) : [];



      } catch (_) {}



      let user = users.find(



        (u) =>



          String(u?.email || "").toLowerCase() ===



          String(userEmail).toLowerCase()



      );



      if (!user) {



        user = {



          id: uuidv4(),



          username: "",



          password: "",



          email: userEmail,



          role: "user",



        };



        users.push(user);



        await fs.promises.writeFile(



          usersFilePath,



          JSON.stringify(users, null, 2)



        );



      }







      // Update labor row in place



      const now = new Date().toISOString();



      labor[lIdx] = {



        ...(labor[lIdx] || {}),



        rowNumber: rn,



        role: String(role),



        user: user.id || userEmail, // prefer id when available



        userEmail: user.email,



        updatedAt: now,



      };



      a.labor = labor;



      a.updatedAt = now;



      list[idx] = a;



      await fs.promises.writeFile(



        activitysFilePath,



        JSON.stringify(list, null, 2)



      );



      return res.json({ success: true, labor: a.labor });



    } catch (e) {



      return res.status(500).json({ error: "server_error" });



    }



  }



);



*/







// Public list (no auth) with masking



publicActivitysRouter.get("/", (req, res) => {



  fs.readFile(activitysFilePath, "utf8", (err, data) => {



    if (err)



      return res.status(500).json({ message: "Error reading activities file" });



    try {



      const raw = data ? JSON.parse(data) : [];



      const acts = raw



        .map((a) => ensureSchedule(a))



        .map((a) => applyMasking(a, "activity", { publicView: true }));



      return res.json(acts);



    } catch (e) {



      return res



        .status(500)



        .json({ message: "Error processing activities data" });



    }



  });



});







// Public get single activity by ID (no auth) with masking



publicActivitysRouter.get("/:id", (req, res) => {



  fs.readFile(activitysFilePath, "utf8", (err, data) => {



    if (err)



      return res.status(500).json({ message: "Error reading activities file" });



    try {



      const raw = data ? JSON.parse(data) : [];



      const activity = raw.find((a) => a.id === req.params.id);



      if (!activity) {



        return res.status(404).json({ message: "Activity not found" });



      }



      const processedActivity = applyMasking(



        ensureSchedule(activity),



        "activity",



        { publicView: true }



      );



      return res.json(processedActivity);



    } catch (e) {



      return res



        .status(500)



        .json({ message: "Error processing activity data" });



    }



  });



});



