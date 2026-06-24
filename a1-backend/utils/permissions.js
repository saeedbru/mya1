import fs from "fs";

import { usersFilePath, projectsFilePath, activitysFilePath } from "./paths.js";



export function isAdmin(user) {

  const role = (user?.role || "").toString().toLowerCase();

  const uname = (user?.username || user?.name || "").toString().toLowerCase();

  return role === "admin" || uname === "admin";

}



export async function loadProjectById(id) {

  try {

    const raw = await fs.promises.readFile(projectsFilePath, "utf8");

    const projects = raw ? JSON.parse(raw) : [];

    return projects.find((p) => String(p.id) === String(id)) || null;

  } catch (_) {

    return null;

  }

}

export async function loadActivityById(id) {

  try {

    const raw = await fs.promises.readFile(activitysFilePath, "utf8");

    const list = raw ? JSON.parse(raw) : [];

    return list.find((a) => String(a.id) === String(id)) || null;

  } catch (_) {

    return null;

  }

}



export function canEditProjectEntity({ requester, project }) {

  if (!requester || !project) return false;

  if (isAdmin(requester)) return true;

  const meId = String(requester.id || "");

  const meEmail = String(requester.email || "").toLowerCase();

  

  // Check both stakeholders and team arrays for Project Owner

  const allMembers = [

    ...(Array.isArray(project.stakeholders) ? project.stakeholders : []),

    ...(Array.isArray(project.team) ? project.team : [])

  ];

  

  const isOwner = allMembers.some(

    (s) =>

      s &&

      String(s.role || "").toLowerCase() === "project owner" &&

      (String(s.userId || "") === meId ||

        String(s.assignment?.targetEmail || "").toLowerCase() === meEmail) &&

      String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "rejected" &&

      String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "pending"

  );

  

  if (isOwner) return true;

  

  // Check if requester is the creator (always allow creator, regardless of project owner existence)

  if (project.creatorId && String(project.creatorId) === meId) return true;

  if (project.creatorEmail && String(project.creatorEmail).toLowerCase() === meEmail) return true;

  

  // Also check assignments for creator role

  if (Array.isArray(project.assignments)) {

    const isCreator = project.assignments.some((a) => 

      String(a.role || "").toLowerCase() === "creator" &&

      (String(a.targetUserId || "") === meId ||

       String(a.targetEmail || "").toLowerCase() === meEmail)

    );

    if (isCreator) return true;

  }

  

  const editArr = Array.isArray(project?.acl?.edit) ? project.acl.edit : [];

  const isEditor = !!(

    meEmail && editArr.some((e) => String(e).toLowerCase() === meEmail)

  );

  return isEditor;

}



export function canDeleteProjectEntity({ requester, project }) {

  if (!requester || !project) return false;

  if (isAdmin(requester)) return true;

  const meId = String(requester.id || "");

  const meEmail = String(requester.email || "").toLowerCase();

  

  // Check both stakeholders and team arrays for Project Owner

  const allMembers = [

    ...(Array.isArray(project.stakeholders) ? project.stakeholders : []),

    ...(Array.isArray(project.team) ? project.team : [])

  ];

  

  const isOwner = allMembers.some(

    (s) =>

      s &&

      String(s.role || "").toLowerCase() === "project owner" &&

      (String(s.userId || "") === meId ||

        String(s.assignment?.targetEmail || "").toLowerCase() === meEmail)

  );

  

  if (isOwner) return true;

  

  // If no Project Owner exists, allow creator to delete

  const hasProjectOwner = allMembers.some(

    (s) => s && String(s.role || "").toLowerCase() === "project owner"

  );

  

  if (!hasProjectOwner) {

    // Check if requester is the creator

    if (project.creatorId && String(project.creatorId) === meId) return true;

    if (project.creatorEmail && String(project.creatorEmail).toLowerCase() === meEmail) return true;

    

    // Also check assignments for creator role

    if (Array.isArray(project.assignments)) {

      const isCreator = project.assignments.some((a) => 

        String(a.role || "").toLowerCase() === "creator" &&

        (String(a.targetUserId || "") === meId ||

         String(a.targetEmail || "").toLowerCase() === meEmail)

      );

      if (isCreator) return true;

    }

  }

  

  return false;

}



export function requireProjectEditPermission() {

  return async (req, res, next) => {

    try {

      const requester = req.user || {};

      const { id, projectId } = req.params;

      const pid = projectId || id;

      const project = await loadProjectById(pid);

      if (!project) return res.status(404).json({ error: "project_not_found" });

      if (!canEditProjectEntity({ requester, project })) {

        return res.status(403).json({ error: "forbidden" });

      }

      req.project = project;

      return next();

    } catch (e) {

      return res.status(500).json({ error: "permission_check_failed" });

    }

  };

}



export function requireProjectDeletePermission() {

  return async (req, res, next) => {

    try {

      const requester = req.user || {};

      const { id } = req.params;

      const project = await loadProjectById(id);

      if (!project) return res.status(404).json({ error: "project_not_found" });

      if (!canDeleteProjectEntity({ requester, project })) {

        return res.status(403).json({ error: "forbidden" });

      }

      req.project = project;

      return next();

    } catch (e) {

      return res.status(500).json({ error: "permission_check_failed" });

    }

  };

}



export function requireActivityEditPermission() {

  return async (req, res, next) => {

    try {

      const requester = req.user || {};

      const { id, projectId } = req.params;

      const activity = await loadActivityById(id);

      if (!activity)

        return res.status(404).json({ error: "activity_not_found" });

      const pid =

        activity.projectID ||

        activity.projectId ||

        activity.projectid ||

        projectId;

      const project = pid ? await loadProjectById(pid) : null;



      // If activity is not assigned to any project, allow Admin or the creator to edit

      if (!project) {

        const isAdminUserRole = isAdmin(requester);

        const meId = requester?.id != null ? String(requester.id) : null;

        const creatorId = activity?.creatorId

          ? String(activity.creatorId)

          : (() => {

              try {

                const as = Array.isArray(activity?.assignments)

                  ? activity.assignments

                  : [];

                const c = as.find(

                  (a) => String(a?.role || "").toLowerCase() === "creator"

                );

                return c?.targetUserId != null ? String(c.targetUserId) : null;

              } catch (_) {

                return null;

              }

            })();

        if (!isAdminUserRole && (!meId || !creatorId || meId !== creatorId)) {

          return res.status(403).json({ error: "forbidden" });

        }

        req.activity = activity;

        req.project = null;

        return next();

      }



      // Otherwise, enforce project-based edit permission

      if (!canEditProjectEntity({ requester, project })) {

        return res.status(403).json({ error: "forbidden" });

      }

      req.activity = activity;

      req.project = project;

      return next();

    } catch (e) {

      return res.status(500).json({ error: "permission_check_failed" });

    }

  };

}



export async function loadresourceById(id) {

  try {

    const { resourcesFilePath } = await import("./paths.js");

    const raw = await fs.promises.readFile(resourcesFilePath, "utf8");

    const resources = raw ? JSON.parse(resources) : [];

    return resources.find((s) => String(s.id) === String(id)) || null;

  } catch (_) {

    return null;

  }

}





export function canEditresourceEntity({ requester, resource }) {

  if (!requester || !resource) return false;

  if (isAdmin(requester)) return true;

  

  const meId = String(requester.id || "");

  const meEmail = String(requester.email || "").toLowerCase();

  

  // Check assignments for provider role

  let hasProvider = false;

  if (Array.isArray(resource.assignments)) {

    const isProvider = resource.assignments.some((a) => 

      String(a.role || "").toLowerCase() === "provider" &&

      (String(a.targetUserId || "") === meId ||

       String(a.targetEmail || "").toLowerCase() === meEmail) &&

      (String(a.masking || a.status || "").toLowerCase() !== "rejected" &&

       String(a.masking || a.status || "").toLowerCase() !== "pending" &&

       String(a.masking || a.status || "").toLowerCase() !== "hidden")

    );

    if (isProvider) return true;

    

    // Check if any provider exists (only count non-rejected ones)

    hasProvider = resource.assignments.some((a) => 

      String(a.role || "").toLowerCase() === "provider" &&

      (String(a.masking || a.status || "").toLowerCase() !== "rejected" &&

       String(a.masking || a.status || "").toLowerCase() !== "pending" &&

       String(a.masking || a.status || "").toLowerCase() !== "hidden")

    );

  }

  

  // If no provider exists, allow creator to edit

  if (!hasProvider) {

    // Creator can edit

    if (resource.creatorId && String(resource.creatorId) === meId) return true;

    if (resource.creatorEmail && String(resource.creatorEmail).toLowerCase() === meEmail) return true;

    

    // Also check assignments for creator role

    if (Array.isArray(resource.assignments)) {

      const isCreator = resource.assignments.some((a) => 

        String(a.role || "").toLowerCase() === "creator" &&

        (String(a.targetUserId || "") === meId ||

         String(a.targetEmail || "").toLowerCase() === meEmail)

      );

      if (isCreator) return true;

    }

  }

  

  // ACL edit list

  const editArr = Array.isArray(resource?.acl?.edit) ? resource.acl.edit : [];

  const isEditor = !!(

    meEmail && editArr.some((e) => String(e).toLowerCase() === meEmail)

  );

  return isEditor;

}



export function canEditActivityEntity({ requester, activity }) {

  if (!requester || !activity) return false;

  if (isAdmin(requester)) return true;

  

  const meId = String(requester.id || "");

  const meEmail = String(requester.email || "").toLowerCase();

  

  // Check assignments for coordinator role

  let hasCoordinator = false;

  if (Array.isArray(activity.assignments)) {

    const isCoordinator = activity.assignments.some((a) => 

      String(a.role || "").toLowerCase() === "coordinator" &&

      (String(a.targetUserId || "") === meId ||

       String(a.targetEmail || "").toLowerCase() === meEmail) &&

      (String(a.masking || a.status || "").toLowerCase() !== "rejected" &&

       String(a.masking || a.status || "").toLowerCase() !== "pending" &&

       String(a.masking || a.status || "").toLowerCase() !== "hidden")

    );

    if (isCoordinator) return true;

    

    // Check if any coordinator exists (only count non-rejected ones)

    hasCoordinator = activity.assignments.some((a) => 

      String(a.role || "").toLowerCase() === "coordinator" &&

      String(a.masking || a.status || "").toLowerCase() !== "rejected"

    );

  }

  

  // If no coordinator exists, allow creator to edit

  if (!hasCoordinator) {

    // Creator can edit

    if (activity.creatorId && String(activity.creatorId) === meId) return true;

    if (activity.creatorEmail && String(activity.creatorEmail).toLowerCase() === meEmail) return true;

    

    // Also check assignments for creator role

    if (Array.isArray(activity.assignments)) {

      const isCreator = activity.assignments.some((a) => 

        String(a.role || "").toLowerCase() === "creator" &&

        (String(a.targetUserId || "") === meId ||

         String(a.targetEmail || "").toLowerCase() === meEmail)

      );

      if (isCreator) return true;

    }

  }

  

  // ACL edit list

  const editArr = Array.isArray(activity?.acl?.edit) ? activity.acl.edit : [];

  const isEditor = !!(

    meEmail && editArr.some((e) => String(e).toLowerCase() === meEmail)

  );

  return isEditor;

}



export function requireresourceEditPermission() {

  return async (req, res, next) => {

    try {

      const requester = req.user || {};

      const { id } = req.params;

      const resource = await loadresourceById(id);

      if (!resource) return res.status(404).json({ error: "resource_not_found" });

      if (!canEditresourceEntity({ requester, resource })) {

        return res.status(403).json({ error: "forbidden" });

      }

      req.resource = resource;

      return next();

    } catch (e) {

      return res.status(500).json({ error: "permission_check_failed" });

    }

  };

}



export function requireActivityEditPermissionUpdated() {

  return async (req, res, next) => {

    try {

      const requester = req.user || {};

      const { id, projectId } = req.params;

      const activity = await loadActivityById(id);

      if (!activity) return res.status(404).json({ error: "activity_not_found" });



      // Check activity-specific permissions first

      if (canEditActivityEntity({ requester, activity })) {

        req.activity = activity;

        req.project = null;

        return next();

      }



      // Fall back to project-based permissions if activity doesn't have specific permissions

      const pid = activity.projectID || activity.projectId || activity.projectid || projectId;

      const project = pid ? await loadProjectById(pid) : null;



      if (project && canEditProjectEntity({ requester, project })) {

        req.activity = activity;

        req.project = project;

        return next();

      }



      return res.status(403).json({ error: "forbidden" });

    } catch (e) {

      return res.status(500).json({ error: "permission_check_failed" });

    }

  };

}

