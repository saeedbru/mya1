import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_DIR = path.resolve(__dirname, "..");

// Uploads directory under backend folder: a1-backend/uploads
export const UPLOADS_DIR = path.join(BACKEND_DIR, "uploads");

export function ensureDir(p) {
  try {
    fs.mkdirSync(p, { recursive: true });
  } catch (_) {}
}

// Allow override of data directory via DATA_DIR
export const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(BACKEND_DIR, "data");

export const usersFilePath = path.join(dataDir, "users.json");
export const projectsFilePath = path.join(dataDir, "projects.json");
export const activitysFilePath = path.join(dataDir, "activitys.json");
export const resourcesFilePath = path.join(dataDir, "resources.json");
export const postsFilePath = path.join(dataDir, "posts.json");
export const inboxFilePath = path.join(dataDir, "inbox.json");
export const likesFilePath = path.join(dataDir, "likes.json");
export const commentsFilePath = path.join(dataDir, "comments.json");

// Ensure a JSON file exists with default content
export function ensureFile(filePath, defaultContent = []) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(defaultContent, null, 2));
    }
  } catch (e) {
    console.error("Failed ensuring file", filePath, e);
  }
}

// Safe removal helper for files inside /uploads
export function safeRemoveUpload(candidate) {
  try {
    if (!candidate) return false;
    const rel = candidate.replace(/^.*\/uploads\//, "");
    if (!rel) return false;
    const full = path.join(UPLOADS_DIR, rel);
    if (!full.startsWith(UPLOADS_DIR)) return false;
    if (fs.existsSync(full)) {
      fs.unlinkSync(full);
      return true;
    }
  } catch (e) {}
  return false;
}
