import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { likesFilePath, commentsFilePath } from "./paths.js";
import path from "path";

const sharesFilePath = path.join(process.cwd(), "data", "shares.json");

export const readJSON = (file) => {
  try {
    const raw = fs.readFileSync(file, "utf8");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const writeJSON = (file, data) => {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
};

export function toggleLike(entityType, entityId, userEmail) {
  const likes = readJSON(likesFilePath);
  const idx = likes.findIndex(
    (l) =>
      l.entityType === entityType &&
      l.entityId === entityId &&
      (l.userEmail || l.email) === userEmail
  );
  if (idx !== -1) {
    likes.splice(idx, 1);
  } else {
    likes.push({
      id: uuidv4(),
      entityType,
      entityId,
      userEmail,
      createdAt: new Date().toISOString(),
    });
  }
  writeJSON(likesFilePath, likes);
  return likes.filter(
    (l) => l.entityType === entityType && l.entityId === entityId
  );
}

export function getLikes(entityType, entityId) {
  const likes = readJSON(likesFilePath).filter(
    (l) => l.entityType === entityType && l.entityId === entityId
  );
  const likedBy = likes.map((l) => l.userEmail || l.email).filter(Boolean);
  return { count: likes.length, likedBy };
}

export function addComment(
  entityType,
  entityId,
  userEmail,
  comment,
  parentId = null
) {
  const comments = readJSON(commentsFilePath);
  const rec = {
    id: uuidv4(),
    entityType,
    entityId,
    userEmail,
    comment,
    parentId,
    createdAt: new Date().toISOString(),
  };
  comments.push(rec);
  writeJSON(commentsFilePath, comments);
  return comments.filter(
    (c) => c.entityType === entityType && c.entityId === entityId
  );
}

export function getComments(entityType, entityId) {
  return readJSON(commentsFilePath).filter(
    (c) => c.entityType === entityType && c.entityId === entityId
  );
}

export function getShares(entityType, entityId) {
  const shares = readJSON(sharesFilePath).filter(
    (s) => s.entityType === entityType && s.entityId === entityId
  );
  return { count: shares.length };
}

export function enrichWithInteractions(entity, entityType) {
  const likes = getLikes(entityType, entity.id);
  const flatComments = getComments(entityType, entity.id);
  const shares = getShares(entityType, entity.id);
  
  // Get all interaction dates
  const allLikes = readJSON(likesFilePath).filter(
    (l) => l.entityType === entityType && l.entityId === entity.id
  );
  const allComments = readJSON(commentsFilePath).filter(
    (c) => c.entityType === entityType && c.entityId === entity.id
  );
  const allShares = readJSON(sharesFilePath).filter(
    (s) => s.entityType === entityType && s.entityId === entity.id
  );
  
  // Find most recent interaction
  const allInteractionDates = [
    ...allLikes.map(l => l.createdAt),
    ...allComments.map(c => c.createdAt),
    ...allShares.map(s => s.createdAt)
  ].filter(Boolean);
  
  const lastInteractionAt = allInteractionDates.length > 0
    ? allInteractionDates.sort((a, b) => new Date(b) - new Date(a))[0]
    : null;
  
  const byId = {};
  flatComments.forEach((c) => {
    const cLikes = getLikes("comment", c.id);
    byId[c.id] = {
      id: c.id,
      email: c.userEmail,
      comment: c.comment,
      createdAt: c.createdAt,
      likes: cLikes.count,
      likedBy: cLikes.likedBy,
      replies: [],
      parentId: c.parentId || null,
    };
  });
  const roots = [];
  Object.values(byId).forEach((c) => {
    if (c.parentId && byId[c.parentId]) {
      byId[c.parentId].replies.push(c);
    } else {
      roots.push(c);
    }
  });
  const sortByDate = (a, b) => new Date(a.createdAt) - new Date(b.createdAt);
  const sortTree = (nodes) => {
    nodes.sort(sortByDate);
    nodes.forEach((n) => sortTree(n.replies));
  };
  sortTree(roots);
  return {
    ...entity,
    likes: likes.count,
    likedBy: likes.likedBy,
    comments: roots,
    shares: shares.count,
    lastInteractionAt,
  };
}

export function recordShare(entityType, entityId, userEmail) {
  const shares = readJSON(sharesFilePath);
  const shareRecord = {
    id: uuidv4(),
    entityType,
    entityId,
    userEmail,
    createdAt: new Date().toISOString(),
  };
  shares.push(shareRecord);
  writeJSON(sharesFilePath, shares);
  return shareRecord;
}

export async function recordShareToUsers(entityType, entityId, userEmail, targetUserEmails, message, entityUrl) {
  const shares = readJSON(sharesFilePath);
  const newShares = [];

  // Record a share for each target user
  for (const targetEmail of targetUserEmails) {
    const shareRecord = {
      id: uuidv4(),
      entityType,
      entityId,
      userEmail,
      targetUserEmail: targetEmail,
      createdAt: new Date().toISOString(),
    };
    shares.push(shareRecord);
    newShares.push(shareRecord);
  }

  writeJSON(sharesFilePath, shares);

  // Send inbox message to each user
  const { readInbox, writeInbox } = await import("./inbox.js");
  const inbox = readInbox();
  
  for (const targetEmail of targetUserEmails) {
    const inboxMessage = {
      id: uuidv4(),
      recipientEmail: targetEmail,
      type: "share",
      title: message || `${entityType} shared with you`,
      body: entityUrl || "",
      link: entityUrl,
      senderEmail: userEmail,
      entityType,
      entityId,
      read: false,
      createdAt: new Date().toISOString(),
    };
    inbox.push(inboxMessage);
  }
  
  writeInbox(inbox);

  return newShares;
}
