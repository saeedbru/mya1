#!/usr/bin/env node
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { performUploadsAudit } from "./uploadsAudit.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendDir = path.join(__dirname, "..");
const dataDir = path.join(backendDir, "data");
const uploadsDir = path.join(backendDir, "..", "uploads");

function loadJson(p, fallback) {
  try {
    if (!fs.existsSync(p)) return fallback;
    const raw = fs.readFileSync(p, "utf8");
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const projects = loadJson(path.join(dataDir, "projects.json"), []);
const activities = loadJson(path.join(dataDir, "activitys.json"), []);
const tools = loadJson(path.join(dataDir, "tools.json"), []);
const materials = loadJson(path.join(dataDir, "materials.json"), []);
const users = loadJson(path.join(dataDir, "users.json"), []);
const slideshow = loadJson(path.join(backendDir, "slideshow.json"), null);

const audit = performUploadsAudit({
  uploadsDir,
  data: { projects, activities, tools, materials, users, slideshow },
});

console.log(JSON.stringify(audit, null, 2));
