import express from "express";
import fs from "fs";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import authenticateToken from "../middleware/authenticate.js";
import {
  usersFilePath,
  postsFilePath,
  projectsFilePath,
  activitysFilePath,
  resourcesFilePath,
} from "../utils/paths.js";
import { applyMasking } from "../utils/masking.js";
import { enrichWithInteractions } from "../utils/interactions.js";
import { sendEmail } from "../utils/mailer.js";
import { getAppUrl } from "../utils/appUrl.js";
import { renderEmail } from "../utils/emailTemplate.js";
import { chooseLocaleForUser } from "../utils/locale.js";

const router = express.Router(); // mounted at /posts
export const publicPostsRouter = express.Router(); // mounted at /public/posts

// Ensure JWT secret default matches server/auth
const JWT_SECRET =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";

// Best-effort author email notification
async function sendPostCreatedEmail(author, post) {
  try {
    const to = String(author?.email || "").trim();
    if (!to) {
      return;
    }
    if (author?.id === "system") {
      return;
    }
    if (/@a1\.local$/i.test(to)) {
      return;
    }

    const title =
      post.projectName || post.activityName || post.entityType || "Post";
    const contentFa = post.contentFa || post.content || "";
    const contentEn = post.contentEn || "";

    // Build app URL (prefer production domains/https when available)
    const appUrl = getAppUrl();

    // Build deep links
    const postsLink = `${appUrl}/posts?postId=${encodeURIComponent(post.id)}`;
    let entityLink = null;
    try {
      const type = (post.entityType || post.entity?.type || "").toLowerCase();
      const id = post.entityId || post.entity?.id;
      if (id && type) {
        const map = {
          project: (id) => `${appUrl}/projects/${id}`,
          activity: (id) => `${appUrl}/activitys/${id}`,
          resource: (id) => `${appUrl}/resources/${id}`,
        };
        if (map[type]) entityLink = map[type](id);
      }
    } catch (_) {}

    const locale = chooseLocaleForUser(author);
    const isFa = String(locale).startsWith("fa");
    const subject = isFa ? "پست شما آماده است" : "Your post is ready";
    const chosen = isFa ? (contentFa || contentEn || "") : (contentEn || contentFa || "");
    const contentHtml = `<div>${chosen}</div>`;

    const html = renderEmail({
      subject,
      previewText: "Your post on A1 is ready",
      heading: (title || (isFa ? "پست ایجاد شد" : "Post Created")),
      contentHtml,
      primaryCtaUrl: postsLink,
      primaryCtaLabel: isFa ? "مشاهده پست" : "Open Post",
      secondaryCtaUrl: entityLink || undefined,
      secondaryCtaLabel: entityLink ? (isFa ? "مشاهده مورد مرتبط" : "Open Related") : undefined,
      locale,
    });

    await sendEmail(to, subject, html);
  } catch (_) {
    // ignore email errors
  }
}

// Smart posting system constants
const MAJOR_CHANGES = {
  PROJECT_STATUS_CHANGE: "project_status_changed",
  MEDIA_ADDED: "media_added",
  TITLE_CHANGED: "title_changed",
  DESCRIPTION_MAJOR_UPDATE: "description_major_update",
  NEW_COLLABORATOR: "collaborator_added",
  DEADLINE_CHANGED: "deadline_changed",
  BUDGET_CHANGED: "budget_changed",
};

const MINOR_CHANGES = {
  DESCRIPTION_MINOR_UPDATE: "description_minor_update",
  TAGS_UPDATED: "tags_updated",
  CATEGORY_CHANGED: "category_changed",
  SMALL_EDITS: "small_edits",
};

const BATCH_TIME_WINDOW = 30 * 60 * 1000; // 30 minutes
const pendingBatches = new Map(); // userId-entityType-entityId -> batch info

// Helper function to ensure posts file exists
const ensurePostsFile = async () => {
  try {
    await fs.promises.access(postsFilePath);
  } catch {
      let author = users.find((u) => candidateAuthorIds.includes(u.id));
  }
};

// Helper function to check if user can view post based on entity permissions and privacy
const canViewPost = async (user, post, isPublicView = true) => {
  // If no user provided for public view, check if post allows public viewing
  if (!user && isPublicView) {
    // Check post privacy level
    const privacyLevel = post.privacyLevel || "public";
    if (privacyLevel === "private" || privacyLevel === "entity_only") {
      return false;
    }

      try {
        console.log(
          "[posts] createActivityPost",
          JSON.stringify({
            type,
            entityId: entityData?.id,
            authorId: author?.id,
          })
        );
      } catch (_) {}

    // For entity-restricted posts, check if entity itself is public
    if (privacyLevel === "entity_members") {
      return await isEntityPublic(post);
    }

    return true; // public posts are viewable by everyone
  }

  if (!user) return false;

  // Post author can always view their own posts
  if (
    post.author &&
    (post.author.email === user.email || post.author.id === user.id)
  ) {
    return true;
  }

  // Admin can view all posts
  if (user.role === "Admin") {
    return true;
  }

  // Check privacy level
  const privacyLevel = post.privacyLevel || "public";

  switch (privacyLevel) {
    case "public":
      return true;

    case "followers_only":
      // Check if viewer follows the author
      return await isFollowing(user, post.author);

    case "entity_members":
      // Check if user is member of related entity
      return await isEntityMember(user, post);

    case "entity_only":
      // Check if user has specific role in entity
      return await hasEntityRole(user, post);

    case "private":
      // Only author and admin can view
      return false;

    default:
      return true;
  }
};

// Helper function to check if entity is public
const isEntityPublic = async (post) => {
  const entityType = post.entity?.type || post.entityType;
  const entityId = post.entity?.id || post.entityId;

  if (!entityType || !entityId) return true;

  try {
    switch (entityType) {
      case "project": {
        const projectsData = await fs.promises.readFile(
          projectsFilePath,
          "utf8"
        );
        const projects = JSON.parse(projectsData || "[]");
        const project = projects.find((p) => String(p.id) === String(entityId));
        return project?.visibility === "public" || project?.status === "public";
      }
      // Add other entity types as needed
      default:
        return true;
    }
  } catch (error) {
    console.error("Error checking entity public status:", error);
    return true;
  }
};

// Helper function to check if user follows author
const isFollowing = async (user, author) => {
  try {
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const currentUser = users.find((u) => u.email === user.email);
    const followingIds = currentUser?.following || [];
    return followingIds.includes(author.id);
  } catch (error) {
    console.error("Error checking following status:", error);
    return false;
  }
};

// Helper function to check if user is member of entity
const isEntityMember = async (user, post) => {
  const entityType = post.entity?.type || post.entityType;
  const entityId = post.entity?.id || post.entityId;

  if (!entityType || !entityId) return false;

  const userEmail = user.email.toLowerCase();
  const userId = String(user.id || "");

  try {
    switch (entityType) {
      case "project": {
        const projectsData = await fs.promises.readFile(
          projectsFilePath,
          "utf8"
        );
        const projects = JSON.parse(projectsData || "[]");
        const project = projects.find((p) => String(p.id) === String(entityId));

        if (project) {
          const allMembers = [
            ...(Array.isArray(project.stakeholders)
              ? project.stakeholders
              : []),
            ...(Array.isArray(project.team) ? project.team : []),
          ];

          return allMembers.some(
            (member) =>
              member &&
              (String(member.userId || "") === userId ||
                String(member.assignment?.targetEmail || "").toLowerCase() ===
                  userEmail)
          );
        }
        break;
      }

      case "activity": {
        const activitiesData = await fs.promises.readFile(
          activitysFilePath,
          "utf8"
        );
        const activities = JSON.parse(activitiesData || "[]");
        const activity = activities.find(
          (a) => String(a.id) === String(entityId)
        );

        if (activity) {
          // Check if user is coordinator or assigned to activity
          return (
            activity.coordinator?.toLowerCase() === userEmail ||
            String(activity.coordinatorId || "") === userId ||
            (activity.assignedTo && activity.assignedTo.includes(userId))
          );
        }
        break;
      }

      // Add other entity types as needed
    }
  } catch (error) {
    console.error(`Error checking entity membership for ${entityType}:`, error);
  }

  return false;
};

// Helper function to check if user can manage post based on entity role
const canManagePostByEntity = async (user, post) => {
  // Handle both old format (entity.type/entity.id) and new format (entityType/entityId)
  const entityType = post.entity?.type || post.entityType;
  const entityId = post.entity?.id || post.entityId;

  if (!entityType || !entityId) {
    return false;
  }

  const userEmail = user.email.toLowerCase();
  const userId = String(user.id || "");

  try {
    switch (entityType) {
      case "project": {
        const projectsData = await fs.promises.readFile(
          projectsFilePath,
          "utf8"
        );
        const projects = JSON.parse(projectsData || "[]");
        const project = projects.find((p) => String(p.id) === String(entityId));

        if (project) {
          const allMembers = [
            ...(Array.isArray(project.stakeholders)
              ? project.stakeholders
              : []),
            ...(Array.isArray(project.team) ? project.team : []),
          ];

          return allMembers.some(
            (member) =>
              member &&
              String(member.role || "").toLowerCase() === "project owner" &&
              (String(member.userId || "") === userId ||
                String(
                  member.assignment?.targetEmail || ""
                ).toLowerCase() === userEmail)
          );
        }
        break;
      }

      case "activity": {
        const activitiesData = await fs.promises.readFile(
          activitysFilePath,
          "utf8"
        );
        const activities = JSON.parse(activitiesData || "[]");
        const activity = activities.find(
          (a) => String(a.id) === String(entityId)
        );

        if (activity) {
          return (
            activity.coordinator?.toLowerCase() === userEmail ||
            String(activity.coordinatorId || "") === userId
          );
        }
        break;
      }

      case "resource": {
        const resourcesData = await fs.promises.readFile(
          "./data/resources.json",
          "utf8"
        );
        const resources = JSON.parse(resourcesData || "[]");
        const resource = resources.find((s) => String(s.id) === String(entityId));

        if (resource) {
          return (
            resource.provider?.toLowerCase() === userEmail ||
            String(resource.providerId || "") === userId
          );
        }
        break;
      }
    }
  } catch (error) {
    console.error(
      `Error checking entity permissions for ${entityType}:`,
      error
    );
  }

  return false;
};

// Helper to create activity posts from various entities
const createActivityPost = async (type, entityData, userId) => {
  await ensurePostsFile();

  const postsData = await fs.promises.readFile(postsFilePath, "utf8");
  const posts = JSON.parse(postsData || "[]");

  const usersData = await fs.promises.readFile(usersFilePath, "utf8");
  const users = JSON.parse(usersData || "[]");

  // Resolve author with robust fallbacks
  const candidateAuthorIds = [];
  if (userId) candidateAuthorIds.push(userId);
  if (entityData?.creatorId) candidateAuthorIds.push(entityData.creatorId);

  // Project Owner fallback (for project entities that include team/stakeholders)
  try {
    const team = Array.isArray(entityData?.team) ? entityData.team : [];
    const stakeholders = Array.isArray(entityData?.stakeholders)
      ? entityData.stakeholders
      : [];
    const allMembers = [...team, ...stakeholders];
    const owner = allMembers.find(
      (m) => m && String(m.role || "").toLowerCase() === "project owner"
    );
    if (owner?.userId) candidateAuthorIds.push(owner.userId);
  } catch (_) {}

  // Activity coordinator fallback
  if (entityData?.coordinatorId) candidateAuthorIds.push(entityData.coordinatorId);

  // Tool/Resource role fallbacks
  if (entityData?.ownerId) candidateAuthorIds.push(entityData.ownerId);
  if (entityData?.providerId) candidateAuthorIds.push(entityData.providerId);

  let author = users.find((u) => candidateAuthorIds.includes(u.id));

  // Fallback: try creatorEmail on entity if available
  if (!author && entityData?.creatorEmail) {
    const byEmail = users.find(
      (u) => String(u.email || "").toLowerCase() === String(entityData.creatorEmail).toLowerCase()
    );
    if (byEmail) author = byEmail;
  }

  // Final fallback: system author (ensures post is created even without a matched user)
  if (!author) {
    author = {
      id: "system",
      username: "system",
      name: "System",
      email: "system@a1.local",
      avatar: null,
      avatarThumb: null,
    };
  }

  // Load projects and activities to get complete context
  let projects = [];
  let activities = [];
  try {
    const projectsData = await fs.promises.readFile(projectsFilePath, "utf8");
    projects = JSON.parse(projectsData || "[]");
    const activitiesData = await fs.promises.readFile(
      activitysFilePath,
      "utf8"
    );
    activities = JSON.parse(activitiesData || "[]");
  } catch (e) {
    console.error("Error loading projects/activities:", e);
  }

  // Find related project and activity
  let project = null;
  let activity = null;

  if (type === "project_created") {
    project = entityData;
  } else if (type === "activity_created") {
    activity = entityData;
    if (activity?.projectId) {
      project = projects.find((p) => p.id === activity.projectId);
    }
  } else if (
    type === "resource_added"
  ) {
    // Find activity that contains this entity
    if (entityData?.activityId) {
      activity = activities.find((a) => a.id === entityData.activityId);
      if (activity?.projectId) {
        project = projects.find((p) => p.id === activity.projectId);
      }
    }
  }

  // Build detailed content
  const projectName = project?.projectname || project?.name || "";
  const activityName = activity?.activityname || activity?.name || "";

  // Bilingual content map with complete context
  const contentMap = {
    project_created: {
      fa: `پروژه "${
        entityData.projectname || entityData.name
      }" ایجاد شد`,
      en: `New project "${entityData.projectname || entityData.name}" created`,
    },
    activity_created: {
      fa: projectName
        ? `فعالیت "${
            entityData.activityname || entityData.name
          }" به پروژه "${projectName}" اضافه شد`
        : `فعالیت "${
            entityData.activityname || entityData.name
          }" ایجاد شد`,
      en: projectName
        ? `Activity "${
            entityData.activityname || entityData.name
          }" added to project "${projectName}"`
        : `New activity "${
            entityData.activityname || entityData.name
          }" created`,
    },
    resource_added: {
      fa:
        activityName && projectName
          ? `سرویس "${
              entityData.resourcename || entityData.name
            }" به فعالیت "${activityName}" در پروژه "${projectName}" اضافه شد`
          : activityName
          ? `سرویس "${
              entityData.resourcename || entityData.name
            }" به فعالیت "${activityName}" اضافه شد`
          : `سرویس "${
              entityData.resourcename || entityData.name
            }" اضافه شد`,
      en:
        activityName && projectName
          ? `Resource "${
              entityData.resourcename || entityData.name
            }" added to activity "${activityName}" in project "${projectName}"`
          : activityName
          ? `Resource "${
              entityData.resourcename || entityData.name
            }" added to activity "${activityName}"`
          : `Resource "${entityData.resourcename || entityData.name}" added`,
    },
    user_followed: {
      fa: `یک کاربر جدید را دنبال کرد`,
      en: `Followed a new user`,
    },
  };

  const content = contentMap[type] || {
    fa: "فعالیت جدید",
    en: "New activity",
  };

  const newPost = {
    id: uuidv4(),
    type,
    content: content.fa, // Default to Persian for backward compatibility
    contentFa: content.fa,
    contentEn: content.en,
    mediaFiles: [], // Activity posts don't have media by default, but structure is consistent
    author: {
      id: author.id,
      username: author.username,
      name: author.name,
      email: author.email,
      avatar: author.avatar,
      avatarThumb: author.avatarThumb,
    },
    entityId: entityData.id,
    entityType: type.split("_")[0], // project, activity, resource
    projectId: project?.id || null,
    projectName: projectName || null,
    activityId: activity?.id || null,
    activityName: activityName || null,
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: 0,
    shares: 0,
  };

  posts.unshift(newPost); // Add to beginning

  // Keep only last 1000 posts to prevent file from growing too large
  if (posts.length > 1000) {
    posts.splice(1000);
  }

  await fs.promises.writeFile(postsFilePath, JSON.stringify(posts, null, 2));
  // Notify author by email (best-effort)
  try {
    await sendPostCreatedEmail(author, newPost);
    // Fallback: also notify entity creator by email if different
    try {
      const creatorEmail = String(entityData?.creatorEmail || "").trim();
      if (creatorEmail && creatorEmail.toLowerCase() !== String(author.email || "").toLowerCase()) {
        await sendPostCreatedEmail({ id: entityData?.creatorId || "creator", email: creatorEmail }, newPost);
      }
    } catch (fallbackErr) {
      console.error("[posts] Fallback creator email failed:", fallbackErr);
    }
  } catch (emailErr) {
    console.error("[posts] Failed to send post email:", emailErr);
  }
  return newPost;
};

// Helper functions for smart posting system
function detectChangeSignificance(oldData, newData, field) {
  switch (field) {
    case "title":
    case "name":
    case "projectname":
    case "activityname":
    case "resourcename":
      return (oldData[field] || "") !== (newData[field] || "");

    case "description":
      const oldLen = (oldData.description || "").length;
      const newLen = (newData.description || "").length;
      const lengthDiff = Math.abs(oldLen - newLen);

      // If difference is more than 100 characters, it's significant
      return (
        lengthDiff > 100 ||
        calculateTextSimilarity(oldData.description, newData.description) < 0.6
      );

    case "media":
    case "mediaFiles":
      return (newData[field] || []).length > (oldData[field] || []).length;

    case "status":
      return oldData.status !== newData.status;

    case "stakeholders":
    case "assignedUsers":
      const oldCount = (oldData[field] || []).length;
      const newCount = (newData[field] || []).length;
      return newCount > oldCount;

    default:
      return false;
  }
}

function calculateTextSimilarity(text1, text2) {
  if (!text1 && !text2) return 1;
  if (!text1 || !text2) return 0;

  // Convert to string if not already
  const str1 = String(text1 || "");
  const str2 = String(text2 || "");

  const words1 = str1.toLowerCase().split(/\s+/);
  const words2 = str2.toLowerCase().split(/\s+/);
  const intersection = words1.filter((word) => words2.includes(word));
  const union = [...new Set([...words1, ...words2])];

  return intersection.length / union.length;
}

function analyzeEntityChanges(oldData, newData, entityType) {
  const changes = [];

  // Check title/name changes
  const nameField =
    entityType === "project"
      ? "projectname"
      : entityType === "activity"
      ? "activityname"
      : entityType === "resource"
      ? "resourcename"
      : entityType === "user"
      ? "name"
      : "name";

  if (detectChangeSignificance(oldData, newData, nameField)) {
    changes.push({
      type: "TITLE_CHANGED",
      data: {
        oldTitle: oldData[nameField],
        newTitle: newData[nameField],
      },
    });
  }

  // Check media additions
  if (
    detectChangeSignificance(oldData, newData, "media") ||
    detectChangeSignificance(oldData, newData, "mediaFiles")
  ) {
    const oldMediaCount = (oldData.media || oldData.mediaFiles || []).length;
    const newMediaCount = (newData.media || newData.mediaFiles || []).length;
    changes.push({
      type: "MEDIA_ADDED",
      data: {
        addedCount: newMediaCount - oldMediaCount,
        newMedia: (newData.media || newData.mediaFiles || []).slice(
          oldMediaCount
        ),
      },
    });
  }

  // Check description changes
  if (detectChangeSignificance(oldData, newData, "description")) {
    changes.push({
      type: "DESCRIPTION_MAJOR_UPDATE",
      data: { hasSignificantChange: true },
    });
  } else if ((oldData.description || "") !== (newData.description || "")) {
    changes.push({
      type: "DESCRIPTION_MINOR_UPDATE",
      data: { hasMinorChange: true },
    });
  }

  // Check status changes
  if (detectChangeSignificance(oldData, newData, "status")) {
    changes.push({
      type: "PROJECT_STATUS_CHANGE",
      data: {
        oldStatus: oldData.status,
        newStatus: newData.status,
      },
    });
  }

  // Check collaborator additions
  if (
    detectChangeSignificance(oldData, newData, "stakeholders") ||
    detectChangeSignificance(oldData, newData, "assignedUsers")
  ) {
    changes.push({
      type: "NEW_COLLABORATOR",
      data: { collaboratorAdded: true },
    });
  }

  return changes;
}

async function createSmartActivityPost(
  changeLevel, // 'MAJOR_CHANGES' or 'MINOR_CHANGES'
  actionType, // e.g., 'media_added'
  entityData, // the entity object
  entityType, // 'project', 'activity', etc.
  userContext, // null for automated posts
  metadata // additional data like cover_image, album_images, etc.
) {
  // Extract entity ID and creator ID from entityData
  const entityId = entityData.id;
  const userId = entityData.creatorId || entityData.userId;

  if (!userId) {
    console.warn(`No creator ID found for ${entityType} ${entityId}`);
    return;
  }

  const batchKey = `${userId}-${entityType}-${entityId}`;

  // If change is major, post immediately
  if (changeLevel === "MAJOR_CHANGES") {
    return await createImmediatePost(
      userId,
      entityType,
      entityId,
      actionType,
      metadata,
      entityData
    );
  }

  // For minor changes, add to batch
  if (changeLevel === "MINOR_CHANGES") {
    return await addToBatch(
      batchKey,
      userId,
      entityType,
      entityId,
      actionType,
      metadata,
      entityData
    );
  }
}

async function createImmediatePost(
  userId,
  entityType,
  entityId,
  changeType,
  data,
  entityData
) {
  await ensurePostsFile();

  const postsData = await fs.promises.readFile(postsFilePath, "utf8");
  const posts = JSON.parse(postsData || "[]");

  const usersData = await fs.promises.readFile(usersFilePath, "utf8");
  const users = JSON.parse(usersData || "[]");
  const author = users.find((u) => u.id === userId);

  if (!author) return;

  const content = generatePostContent(changeType, data, entityData);

  // Prepare media files for the post
  let mediaFiles = [];
  if (data.cover_image) {
    mediaFiles = [data.cover_image];
  } else if (data.album_images) {
    mediaFiles = data.album_images;
  } else if (data.newMedia) {
    mediaFiles = data.newMedia;
  }

  const newPost = {
    id: uuidv4(),
    type: changeType,
    content: content.fa,
    contentFa: content.fa,
    contentEn: content.en,
    mediaFiles: mediaFiles,
    author: {
      id: author.id,
      username: author.username,
      name: author.name,
      email: author.email,
      avatar: author.avatar,
      avatarThumb: author.avatarThumb,
    },
    entityId: entityId,
    entityType: entityType,
    createdAt: new Date().toISOString(),
    likes: 0,
    comments: 0,
    shares: 0,
  };

  posts.unshift(newPost);

  if (posts.length > 1000) {
    posts.splice(1000);
  }

  await fs.promises.writeFile(postsFilePath, JSON.stringify(posts, null, 2));
  try {
    await sendPostCreatedEmail(author, newPost);
  } catch (_) {}
  return newPost;
}

async function addToBatch(
  batchKey,
  userId,
  entityType,
  entityId,
  changeType,
  data,
  entityData
) {
  const now = Date.now();

  if (!pendingBatches.has(batchKey)) {
    pendingBatches.set(batchKey, {
      userId,
      entityType,
      entityId,
      entityData,
      changes: [],
      startTime: now,
      timer: null,
    });
  }

  const batch = pendingBatches.get(batchKey);
  batch.changes.push({ changeType, data, timestamp: now });

  // Reset timer
  if (batch.timer) clearTimeout(batch.timer);

  batch.timer = setTimeout(() => {
    createBatchPost(batchKey);
  }, BATCH_TIME_WINDOW);

  // If too many changes accumulated, post immediately
  if (batch.changes.length >= 5) {
    clearTimeout(batch.timer);
    createBatchPost(batchKey);
  }
}

async function createBatchPost(batchKey) {
  const batch = pendingBatches.get(batchKey);
  if (!batch || batch.changes.length === 0) return;

  const { userId, entityType, entityId, entityData, changes } = batch;

  try {
    const content = generateBatchContent(entityType, entityData, changes);
    await createImmediatePost(
      userId,
      entityType,
      entityId,
      "batch_update",
      { changes },
      entityData
    );
  } catch (error) {
    console.error("Failed to create batch post:", error);
  }

  // Clear batch
  pendingBatches.delete(batchKey);
}

function generatePostContent(changeType, data, entityData) {
  const entityTitle =
    entityData?.projectname ||
    entityData?.activityname ||
    entityData?.resourcename ||
    entityData?.name ||
    "محتوا";

  const templates = {
    media_added: {
      fa: `${
        data?.image_count || data?.addedCount || 1
      } تصویر/فیلم جدید به "${entityTitle}" اضافه شد`,
      en: `${
        data?.image_count || data?.addedCount || 1
      } new media added to "${entityTitle}"`,
    },
    MEDIA_ADDED: {
      fa: `${
        data?.image_count || data?.addedCount || 1
      } تصویر/فیلم جدید به "${entityTitle}" اضافه شد`,
      en: `${
        data?.image_count || data?.addedCount || 1
      } new media added to "${entityTitle}"`,
    },
    TITLE_CHANGED: {
      fa: `عنوان از "${data.oldTitle}" به "${data.newTitle}" تغییر کرد`,
      en: `Title changed from "${data.oldTitle}" to "${data.newTitle}"`,
    },
    DESCRIPTION_MAJOR_UPDATE: {
      fa: `توضیحات "${entityTitle}" به‌روزرسانی مهمی دریافت کرد`,
      en: `"${entityTitle}" received a major description update`,
    },
    PROJECT_STATUS_CHANGE: {
      fa: `وضعیت "${entityTitle}" از "${data.oldStatus}" به "${data.newStatus}" تغییر کرد`,
      en: `"${entityTitle}" status changed from "${data.oldStatus}" to "${data.newStatus}"`,
    },
    NEW_COLLABORATOR: {
      fa: `همکار جدیدی به "${entityTitle}" اضافه شد`,
      en: `New collaborator added to "${entityTitle}"`,
    },
  };

  return (
    templates[changeType] || {
      fa: `تغییری در "${entityTitle}" اعمال شد`,
      en: `Update applied to "${entityTitle}"`,
    }
  );
}

function generateBatchContent(entityType, entityData, changes) {
  const entityTitle =
    entityData?.projectname ||
    entityData?.activityname ||
    entityData?.resourcename ||
    entityData?.name ||
    "محتوا";

  return {
    fa: `${changes.length} تغییر کوچک در "${entityTitle}" اعمال شد`,
    en: `${changes.length} minor updates applied to "${entityTitle}"`,
  };
}

// Export createActivityPost and new smart posting functions for use in other routes
export { createActivityPost, createSmartActivityPost, analyzeEntityChanges };

// Create manual post
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      content,
      type = "user_post",
      mediaFiles = [],
      privacyLevel = "public",
    } = req.body;

    // Allow posts with either content or media
    if (!content?.trim() && (!mediaFiles || mediaFiles.length === 0)) {
      return res.status(400).json({
        error:
          "?????? ???????? ?????????? ???????? ?????? ???? ?????????? ????????",
      });
    }

    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const author = users.find((u) => u.email === req.user.email);

    if (!author) {
      return res.status(404).json({ error: "?????????? ???????? ??????" });
    }

    // Validate privacy level
    const validPrivacyLevels = [
      "public",
      "followers_only",
      "entity_members",
      "entity_only",
      "private",
    ];
    const finalPrivacyLevel = validPrivacyLevels.includes(privacyLevel)
      ? privacyLevel
      : "public";

    const newPost = {
      id: uuidv4(),
      type,
      content: content?.trim() || "",
      mediaFiles: Array.isArray(mediaFiles) ? mediaFiles : [],
      privacyLevel: finalPrivacyLevel,
      author: {
        id: author.id,
        username: author.username,
        name: author.name,
        email: author.email,
        avatar: author.avatar,
        avatarThumb: author.avatarThumb,
      },
      createdAt: new Date().toISOString(),
      likes: 0,
      comments: 0,
      shares: 0,
    };

    posts.unshift(newPost);

    if (posts.length > 1000) {
      posts.splice(1000);
    }

    await fs.promises.writeFile(postsFilePath, JSON.stringify(posts, null, 2));

    // Email notify the author (best-effort)
    try {
      await sendPostCreatedEmail(author, newPost);
    } catch (_) {}

    res.status(201).json(newPost);
  } catch (error) {
    console.error("Error creating post:", error);
    res.status(500).json({ error: "?????? ???? ?????????? ??????" });
  }
});

// Get user's feed (following users' posts)
router.get("/feed", authenticateToken, async (req, res) => {
  try {
    await ensurePostsFile();

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const currentUser = users.find((u) => u.email === req.user.email);

    if (!currentUser) {
      return res.status(404).json({ error: "?????????? ???????? ??????" });
    }

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    let posts = JSON.parse(postsData || "[]");

    // Filter posts based on privacy settings and following
    const viewablePosts = [];
    for (const post of posts) {
      if (await canViewPost(currentUser, post, false)) {
        viewablePosts.push(post);
      }
    }
    posts = viewablePosts;

    // Apply masking and enrich with interactions
    posts = posts.map((post) =>
      applyMasking(post, "post", {
        viewerEmail: req.user.email,
        viewerIsAdmin: false,
      })
    );

    posts = posts.map((post) => enrichWithInteractions(post, "post"));

    // Sort by creation date (newest first)
    posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;

    const paginatedPosts = posts.slice(startIndex, endIndex);

    res.json({
      posts: paginatedPosts,
      pagination: {
        page,
        limit,
        total: posts.length,
        totalPages: Math.ceil(posts.length / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching feed:", error);
    res.status(500).json({ error: "?????? ???? ???????????? ??????" });
  }
});

// Get all posts (public)
publicPostsRouter.get("/", async (req, res) => {
  try {
    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    let posts = JSON.parse(postsData || "[]");

    const { filter, page = 1, limit = 20 } = req.query;

    // Filter posts based on privacy settings (public view)
    const viewablePosts = [];
    for (const post of posts) {
      if (await canViewPost(null, post, true)) {
        viewablePosts.push(post);
      }
    }
    posts = viewablePosts;

    // Apply masking (public view)
    posts = posts.map((post) =>
      applyMasking(post, "post", { publicView: true })
    );

    // Enrich with interactions first
    posts = posts.map((post) => enrichWithInteractions(post, "post"));

    // Apply filters after enrichment
    if (filter === "trending") {
      // Sort by engagement (likes + comments + shares)
      // Priority: posts with interactions in the last 7 days, then by engagement
      const now = new Date();
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      posts.sort((a, b) => {
        const engagementA =
          (a.likes || 0) + (a.comments?.length || 0) + (a.shares || 0);
        const engagementB =
          (b.likes || 0) + (b.comments?.length || 0) + (b.shares || 0);

        const lastInteractionA = a.lastInteractionAt
          ? new Date(a.lastInteractionAt)
          : null;
        const lastInteractionB = b.lastInteractionAt
          ? new Date(b.lastInteractionAt)
          : null;

        const isRecentA =
          lastInteractionA && lastInteractionA >= oneWeekAgo && engagementA > 0;
        const isRecentB =
          lastInteractionB && lastInteractionB >= oneWeekAgo && engagementB > 0;

        // If one is recent with engagement and the other is not, recent wins
        if (isRecentA && !isRecentB) return -1;
        if (!isRecentA && isRecentB) return 1;

        // Both recent or both old: sort by engagement
        return engagementB - engagementA;
      });
    } else {
      // Default: sort by creation date
      posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    // Pagination
    const startIndex = (parseInt(page) - 1) * parseInt(limit);
    const endIndex = startIndex + parseInt(limit);
    const paginatedPosts = posts.slice(startIndex, endIndex);

    res.json({
      posts: paginatedPosts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: posts.length,
        totalPages: Math.ceil(posts.length / parseInt(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching posts:", error);
    res.status(500).json({ error: "?????? ???? ???????????? ?????????????" });
  }
});

// Get single post by ID
router.get("/:id", async (req, res) => {
  try {
    const postId = req.params.id;

    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const post = posts.find((p) => p.id === postId);
    if (!post) {
      return res.status(404).json({ error: "پست پیدا نشد" });
    }

    // Check if user can view this post
    const authHeader = req.headers.authorization;
    let currentUser = null;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        const usersData = await fs.promises.readFile(usersFilePath, "utf8");
        const users = JSON.parse(usersData || "[]");
        currentUser = users.find((u) => u.email === decoded.email);
      } catch (error) {
        // Token invalid, treat as public view
      }
    }

    const canView = await canViewPost(currentUser, post, !currentUser);
    if (!canView) {
      return res.status(403).json({
        error: "شما اجازه مشاهده این پست را ندارید",
      });
    }

    // Apply masking and enrich with interactions
    const masked = applyMasking(post, "post", {
      publicView: !currentUser,
      viewerEmail: currentUser?.email,
    });
    const enriched = enrichWithInteractions(masked, "post");

    res.json(enriched);
  } catch (error) {
    console.error("Error fetching post:", error);
    res.status(500).json({ error: "?????? ???? ???????????? ??????" });
  }
});

// Like/Unlike post
router.post("/:id/like", authenticateToken, async (req, res) => {
  try {
    const postId = req.params.id;

    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const post = posts.find((p) => p.id === postId);
    if (!post) {
      return res.status(404).json({ error: "?????? ???????? ??????" });
    }

    // Use interactions system for likes
    const { toggleLike } = await import("../utils/interactions.js");
    const likes = toggleLike("post", postId, req.user.email);

    res.json({
      message: "???????????? ???? ???????????? ?????????? ????",
      likes: likes.length,
    });
  } catch (error) {
    console.error("Error liking post:", error);
    res.status(500).json({ error: "?????? ???? ???????? ??????" });
  }
});

// Update post
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const postId = req.params.id;
    const { content, contentType, entityType, entityData } = req.body;

    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const postIndex = posts.findIndex((p) => p.id === postId);
    if (postIndex === -1) {
      return res.status(404).json({ error: "?????? ???????? ??????" });
    }

    const post = posts[postIndex];

    // Load current user to check admin status
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const currentUser = users.find((u) => u.email === req.user.email);
    const isAdmin = currentUser?.role === "Admin";

    // Check if user owns the post, is admin, or has entity-based permission
    const canManageByEntity = await canManagePostByEntity(currentUser, post);

    if (
      post.author.email !== req.user.email &&
      !isAdmin &&
      !canManageByEntity
    ) {
      return res
        .status(403)
        .json({ error: "شما اجازه ویرایش این پست را ندارید" });
    }

    // Update post data
    posts[postIndex] = {
      ...post,
      content,
      contentType: contentType || post.contentType,
      entityType: entityType || post.entityType,
      entityData: entityData || post.entityData,
      updatedAt: new Date().toISOString(),
      isEdited: true,
    };

    await fs.promises.writeFile(postsFilePath, JSON.stringify(posts, null, 2));

    res.json({
      message: "?????? ???? ???????????? ???????????? ????",
      post: posts[postIndex],
    });
  } catch (error) {
    console.error("Error updating post:", error);
    res.status(500).json({ error: "?????? ???? ???????????? ??????" });
  }
});

// Delete post
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const postId = req.params.id;

    await ensurePostsFile();

    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const postIndex = posts.findIndex((p) => p.id === postId);
    if (postIndex === -1) {
      return res.status(404).json({ error: "?????? ???????? ??????" });
    }

    const post = posts[postIndex];

    // Check if user owns the post, is admin, or has entity-based permission
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const currentUser = users.find((u) => u.email === req.user.email);
    const isAdmin = currentUser?.role === "Admin";
    const canManageByEntity = await canManagePostByEntity(currentUser, post);

    if (
      post.author.email !== req.user.email &&
      !isAdmin &&
      !canManageByEntity
    ) {
      return res.status(403).json({
        error: "شما اجازه حذف این پست را ندارید",
      });
    }

    posts.splice(postIndex, 1);
    await fs.promises.writeFile(postsFilePath, JSON.stringify(posts, null, 2));

    res.json({ message: "?????? ???? ???????????? ?????? ????" });
  } catch (error) {
    console.error("Error deleting post:", error);
    res.status(500).json({ error: "?????? ???? ?????? ??????" });
  }
});

export default router;
