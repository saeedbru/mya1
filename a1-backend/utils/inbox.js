import fs from "fs";
import { inboxFilePath, ensureFile, usersFilePath, projectsFilePath, activitysFilePath, resourcesFilePath } from "./paths.js";
import { getAppUrl } from "./appUrl.js";
import { renderEmail } from "./emailTemplate.js";
import { chooseLocaleForUser } from "./locale.js";
import { sendEmail } from "./mailer.js";
import { writeFileLocked } from "./fileLocking.js";

export function readInbox() {
  try {
    ensureFile(inboxFilePath, []);
    const raw = fs.readFileSync(inboxFilePath, "utf8");
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

export function writeInbox(items) {
  try {
    fs.writeFileSync(inboxFilePath, JSON.stringify(items || [], null, 2));
  } catch (_) {}
}

// Async version using file locking for atomic writes
export async function writeInboxAsync(items) {
  try {
    await writeFileLocked(inboxFilePath, JSON.stringify(items || [], null, 2));
  } catch (e) {
    console.error("Error writing inbox asynchronously:", e);
  }
}

// Delete all inbox items related to a specific content
export function deleteInboxItemsByItemId(itemId, type) {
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

/**
 * Update inbox items when a user's email changes
 * Finds all items with old email and updates them to new email
 */
export async function handleUserEmailChange(userId, oldEmail, newEmail) {
  try {
    if (!oldEmail || !newEmail || oldEmail === newEmail) return false;
    
    const items = readInbox();
    let updated = false;
    
    for (const item of items) {
      // Update items sent TO this user
      if (item.toEmail && String(item.toEmail).toLowerCase() === String(oldEmail).toLowerCase()) {
        item.toEmail = newEmail;
        updated = true;
      }
      // Update items from this user (if applicable)
      if (item.fromEmail && String(item.fromEmail).toLowerCase() === String(oldEmail).toLowerCase()) {
        item.fromEmail = newEmail;
        updated = true;
      }
    }
    
    if (updated) {
      await writeInboxAsync(items);
      console.log(`[handleUserEmailChange] Updated inbox items for user ${userId}: ${oldEmail} → ${newEmail}`);
    }
    
    return updated;
  } catch (e) {
    console.error("[handleUserEmailChange] Error:", e);
    return false;
  }
}

/**
 * Clean up stale inbox items:
 * - Items for deleted projects/activitys/resources
 * - Items for deleted users
 * - Items with null/undefined itemIds
 */
export async function cleanupStaleInboxItems() {
  try {
    const items = readInbox();
    
    // Load all entity data
    try {
      const projectsRaw = fs.readFileSync(projectsFilePath, "utf8");
      const projects = projectsRaw ? JSON.parse(projectsRaw) : [];
      const projectIds = new Set(projects.map(p => String(p.id)));
      
      const activitiesRaw = fs.readFileSync(activitysFilePath, "utf8");
      const activities = activitiesRaw ? JSON.parse(activitiesRaw) : [];
      const activityIds = new Set(activities.map(a => String(a.id)));
      
      const resourcesRaw = fs.readFileSync(resourcesFilePath, "utf8");
      const resources = resourcesRaw ? JSON.parse(resourcesRaw) : [];
      const resourceIds = new Set(resources.map(r => String(r.id)));
      
      const usersRaw = fs.readFileSync(usersFilePath, "utf8");
      const users = usersRaw ? JSON.parse(usersRaw) : [];
      const userIds = new Set(users.map(u => String(u.id)));
      
      const validEmails = new Set(users.map(u => String(u.email || "").toLowerCase()).filter(e => e));
      
      // Filter out invalid items
      const filteredItems = items.filter(item => {
        // Keep items with valid itemIds
        if (!item.itemId) return false;
        
        // Validate entity exists based on type
        const itemType = String(item.type || "").toLowerCase();
        if (itemType === "project" || itemType === "projectassignment" || itemType === "projectstakeholder") {
          if (!projectIds.has(String(item.itemId))) {
            console.log(`[cleanupStaleInboxItems] Removing item for deleted project: ${item.itemId}`);
            return false;
          }
        } else if (itemType === "activity" || itemType === "activityassignment") {
          if (!activityIds.has(String(item.itemId))) {
            console.log(`[cleanupStaleInboxItems] Removing item for deleted activity: ${item.itemId}`);
            return false;
          }
        } else if (itemType === "resource" || itemType === "resourceassignment") {
          if (!resourceIds.has(String(item.itemId))) {
            console.log(`[cleanupStaleInboxItems] Removing item for deleted resource: ${item.itemId}`);
            return false;
          }
        }
        
        // Validate recipient exists
        if (item.toUserId && !userIds.has(String(item.toUserId))) {
          console.log(`[cleanupStaleInboxItems] Removing item for deleted user: ${item.toUserId}`);
          return false;
        }
        
        // Validate recipient email is valid if toEmail provided
        if (item.toEmail && !validEmails.has(String(item.toEmail).toLowerCase())) {
          console.log(`[cleanupStaleInboxItems] Removing item with orphaned email: ${item.toEmail}`);
          return false;
        }
        
        return true;
      });
      
      if (filteredItems.length < items.length) {
        const removed = items.length - filteredItems.length;
        await writeInboxAsync(filteredItems);
        console.log(`[cleanupStaleInboxItems] Removed ${removed} stale inbox items`);
        return true;
      }
    } catch (e) {
      console.error("[cleanupStaleInboxItems] Error validating entities:", e);
      // Continue without cleanup rather than fail
    }
    
    return false;
  } catch (e) {
    console.error("[cleanupStaleInboxItems] Error:", e);
    return false;
  }
}

// Best-effort email notification for a newly created inbox item
export async function sendInboxEmail(item) {
  try {
    if (!item || !(item.toEmail || item.toUserId)) return;
    // Resolve recipient user to pick locale
    let user = null;
    try {
      const raw = fs.readFileSync(usersFilePath, "utf8");
      const users = raw ? JSON.parse(raw) : [];
      user = users.find(
        (u) =>
          (item.toEmail && String(u.email || "").toLowerCase() === String(item.toEmail || "").toLowerCase()) ||
          (item.toUserId != null && String(u.id) === String(item.toUserId))
      );
    } catch (_) {}

    const locale = chooseLocaleForUser(user);
    const isFa = String(locale || "").toLowerCase().startsWith("fa");
    const appUrl = getAppUrl();

    const entityPath = (() => {
      const id = item.itemId;
      switch (String(item.type || "")) {
        case "activity":
          return id ? `/activitys/${id}` : "/activitys";
        case "project":
        case "projectAssignment":
          return id ? `/projects/${id}` : "/projects";
        case "resource":
          return id ? `/resources/${id}` : "/resources";
        default:
          return "/inbox";
      }
    })();

    const labels = isFa
      ? {
          genericSubject: "اعلان جدید در صندوق ورودی",
          assignmentSubject: "وظیفه جدید برای شما ثبت شد",
          projectRoleSubject: "نقش پروژه به شما واگذار شد",
          activityCoordinatorSubject: "شما به‌عنوان هماهنگ‌کننده فعالیت تعیین شدید",
          resourceAssignedSubject: "انتصاب در یک خدمت",
          openItem: "باز کردن مورد",
          openInbox: "باز کردن صندوق ورودی",
        }
      : {
          genericSubject: "New inbox notification",
          assignmentSubject: "You have a new assignment",
          projectRoleSubject: "Project role assigned to you",
          activityCoordinatorSubject: "You're assigned coordinator of an activity",
          resourceAssignedSubject: "Assigned to a resource",
          openItem: "Open item",
          openInbox: "Open inbox",
        };

    const subject = (() => {
      const t = String(item.type || "");
      const role = String(item.role || "").toLowerCase();
      if (t === "projectAssignment") return labels.projectRoleSubject;
      if (t === "activity" && role === "coordinator")
        return labels.activityCoordinatorSubject;
      if (t === "resource") return labels.resourceAssignedSubject;
      return labels.assignmentSubject;
    })();

    const heading = subject;
    const contentHtml = (() => {
      const msg = String(item.message || "").trim();
      if (msg) {
        // Wrap message in a paragraph, basic escape for angle brackets
        const safeMsg = msg.replace(/</g, "&lt;").replace(/>/g, "&gt;");
        return `<p>${safeMsg}</p>`;
      }
      return isFa
        ? `<p>یک مورد جدید برای شما ایجاد شده است. برای بررسی جزئیات، روی دکمه زیر کلیک کنید.</p>`
        : `<p>A new item has been created for you. Click the button below to review details.</p>`;
    })();

    const html = renderEmail({
      subject,
      previewText: subject,
      heading,
      contentHtml,
      primaryCtaUrl: `${appUrl}${entityPath}`,
      primaryCtaLabel: labels.openItem,
      secondaryCtaUrl: `${appUrl}/inbox`,
      secondaryCtaLabel: labels.openInbox,
      locale,
    });

    await sendEmail(item.toEmail, subject, html);
  } catch (e) {
    try {
      console.warn("[inboxEmail] send failed:", e?.message || e);
    } catch (_) {}
  }
}

// Sync project assignment masking between project and inbox
export function syncProjectAssignmentMasking(projectId, stakeholderId, newMasking) {
  try {
   
    // Read projects file
    const projectsRaw = fs.readFileSync(projectsFilePath, "utf8");
    const projects = projectsRaw ? JSON.parse(projectsRaw) : [];
    
    // Find the project
    const project = projects.find(p => String(p.id) === String(projectId));
    if (!project) {
      console.warn(`[syncMasking] Project not found: ${projectId}`);
      return false;
    }

    let projectUpdated = false;
    const now = new Date().toISOString();

    // Update in team array
    if (Array.isArray(project.team)) {
      const teamMember = project.team.find(m => String(m.id) === String(stakeholderId));
      if (teamMember) {
        const currentMasking = teamMember.assignment ? teamMember.assignment.masking : null;
        if (teamMember.assignment) {
          teamMember.assignment.masking = newMasking;
          projectUpdated = true;
        } else {
          teamMember.assignment = {
            masking: newMasking,
            targetUserId: teamMember.userId,
            updatedAt: now,
            createdAt: now
          };
          projectUpdated = true;
        }
      }
    }

    // Update in stakeholders array
    if (Array.isArray(project.stakeholders)) {
      const stakeholder = project.stakeholders.find(s => String(s.id) === String(stakeholderId));
      if (stakeholder && stakeholder.assignment) {
        stakeholder.assignment.masking = newMasking;
        stakeholder.assignment.updatedAt = now;
        projectUpdated = true;
      }
    }

    // Save projects if updated
    if (projectUpdated) {
      project.updatedAt = now;
      fs.writeFileSync(projectsFilePath, JSON.stringify(projects, null, 2));
    } else {
    }

    // Update corresponding inbox items
    const inboxItems = readInbox();
    let inboxUpdated = false;

    for (const item of inboxItems) {
      if (
        (item.type === "projectAssignment" || item.type === "projectStakeholder" ||
         item.type === "projectassignment" || item.type === "projectstakeholder") &&
        String(item.itemId) === String(projectId) &&
        String(item.stakeholderId) === String(stakeholderId)
      ) {
        item.masking = newMasking;
        item.updatedAt = now;
        
        // Set timestamps based on masking value
        if (newMasking === "public") {
          item.acceptedAt = now;
          delete item.rejectedAt;
        } else if (newMasking === "rejected") {
          item.rejectedAt = now;
          delete item.acceptedAt;
        }
        
        inboxUpdated = true;
      }
    }

    // Save inbox if updated
    if (inboxUpdated) {
      writeInbox(inboxItems);
    }

    return projectUpdated || inboxUpdated;

  } catch (e) {
    console.error("[syncMasking] Error syncing project assignment masking:", e);
    return false;
  }
}

// Sync activity assignment masking between activity and inbox
export function syncActivityAssignmentMasking(activityId, targetUserId, newMasking, role = null) {
  try {
    
    // Read activities file
    const activitiesRaw = fs.readFileSync(activitysFilePath, "utf8");
    const activities = activitiesRaw ? JSON.parse(activitiesRaw) : [];
    
    // Find the activity
    const activity = activities.find(a => String(a.id) === String(activityId));
    if (!activity) {
      console.warn(`[syncActivityMasking] Activity not found: ${activityId}`);
      return false;
    }

    let activityUpdated = false;
    const now = new Date().toISOString();

    // Update in assignments array
    if (Array.isArray(activity.assignments)) {
      // Find assignment by targetUserId and optionally by role
      const assignment = activity.assignments.find(a => {
        const userIdMatch = String(a.targetUserId) === String(targetUserId);
        const roleMatch = !role || String(a.role || "").trim() === String(role).trim();
        return userIdMatch && roleMatch;
      });
      
      if (assignment) {
        assignment.masking = newMasking;
        assignment.updatedAt = now;
        activityUpdated = true;
      }
    }

    // Save activities if updated
    if (activityUpdated) {
      activity.updatedAt = now;
      fs.writeFileSync(activitysFilePath, JSON.stringify(activities, null, 2));
    }

    // Update corresponding inbox items
    const inboxItems = readInbox();
    let inboxUpdated = false;

    for (const item of inboxItems) {
      if (
        item.type === "activity" &&
        String(item.itemId) === String(activityId) &&
        String(item.toUserId) === String(targetUserId)
      ) {
        // Also check role if provided
        const roleMatch = !role || String(item.role || "").trim() === String(role).trim();
        if (roleMatch) {
          item.masking = newMasking;
          item.updatedAt = now;
          
          // Set timestamps based on masking value
          if (newMasking === "public") {
            item.acceptedAt = now;
            delete item.rejectedAt;
          } else if (newMasking === "rejected") {
            item.rejectedAt = now;
            delete item.acceptedAt;
          }
          
          inboxUpdated = true;
        }
      }
    }

    // Save inbox if updated
    if (inboxUpdated) {
      writeInbox(inboxItems);
    }

    return activityUpdated || inboxUpdated;

  } catch (e) {
    console.error("[syncActivityMasking] Error syncing activity assignment masking:", e);
    return false;
  }
}

// Sync resource assignment masking between resource and inbox
export function syncResourceAssignmentMasking(resourceId, targetUserId, newMasking, role = null) {
  try {
    
    // Read resources file
    const resourcesRaw = fs.readFileSync(resourcesFilePath, "utf8");
    const resources = resourcesRaw ? JSON.parse(resourcesRaw) : [];
    
    // Find the resource
    const resource = resources.find(r => String(r.id) === String(resourceId));
    if (!resource) {
      console.warn(`[syncResourceMasking] Resource not found: ${resourceId}`);
      return false;
    }

    let resourceUpdated = false;
    const now = new Date().toISOString();

    // Update in assignments array
    if (Array.isArray(resource.assignments)) {
      // Find assignment by targetUserId and optionally by role
      const assignment = resource.assignments.find(a => {
        const userIdMatch = String(a.targetUserId) === String(targetUserId);
        const roleMatch = !role || String(a.role || "").trim() === String(role).trim();
        return userIdMatch && roleMatch;
      });
      
      if (assignment) {
        assignment.masking = newMasking;
        assignment.updatedAt = now;
        resourceUpdated = true;
      }
    }

    // Save resources if updated
    if (resourceUpdated) {
      resource.updatedAt = now;
      fs.writeFileSync(resourcesFilePath, JSON.stringify(resources, null, 2));
    }

    // Update corresponding inbox items
    const inboxItems = readInbox();
    let inboxUpdated = false;

    for (const item of inboxItems) {
      if (
        item.type === "resource" &&
        String(item.itemId) === String(resourceId) &&
        String(item.toUserId) === String(targetUserId)
      ) {
        // Also check role if provided
        const roleMatch = !role || String(item.role || "").trim() === String(role).trim();
        if (roleMatch) {
          item.masking = newMasking;
          item.updatedAt = now;
          
          // Set timestamps based on masking value
          if (newMasking === "public") {
            item.acceptedAt = now;
            delete item.rejectedAt;
          } else if (newMasking === "rejected") {
            item.rejectedAt = now;
            delete item.acceptedAt;
          }
          
          inboxUpdated = true;
        }
      }
    }

    // Save inbox if updated
    if (inboxUpdated) {
      writeInbox(inboxItems);
    }

    return resourceUpdated || inboxUpdated;

  } catch (e) {
    console.error("[syncResourceMasking] Error syncing resource assignment masking:", e);
    return false;
  }
}