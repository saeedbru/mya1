#!/usr/bin/env node
/**
 * sync-coordinator-to-assignments.mjs
 * Sync coordinator field to assignments array for all activities
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, "../data");
const activitysPath = path.join(dataDir, "activitys.json");
const usersPath = path.join(dataDir, "users.json");

console.log("[sync-coordinator] Starting...");

// Read activities
let activities = [];
try {
  const raw = fs.readFileSync(activitysPath, "utf8");
  activities = JSON.parse(raw);
} catch (e) {
  console.error("Failed to read activitys.json:", e);
  process.exit(1);
}

// Read users
let users = [];
try {
  const raw = fs.readFileSync(usersPath, "utf8");
  users = JSON.parse(raw);
} catch (e) {
  console.error("Failed to read users.json:", e);
  process.exit(1);
}

console.log(`[sync-coordinator] Found ${activities.length} activities`);

let syncedCount = 0;

activities.forEach((activity) => {
  // Skip if no coordinator field
  if (!activity.coordinator) return;
  
  // Check if coordinator assignment already exists
  const assignments = Array.isArray(activity.assignments) ? activity.assignments : [];
  const coordAssignment = assignments.find(
    (a) => String(a?.role || "").toLowerCase() === "coordinator"
  );
  
  if (coordAssignment) {
    console.log(`[sync-coordinator] Activity ${activity.id} already has coordinator assignment`);
    return;
  }
  
  // Find coordinator user by email
  const coordEmail = activity.coordinator;
  const coordUser = users.find(
    (u) => String(u.email || "").toLowerCase() === String(coordEmail).toLowerCase()
  );
  
  if (!coordUser) {
    console.warn(`[sync-coordinator] User not found for coordinator: ${coordEmail} (activity ${activity.id})`);
    return;
  }
  
  // Add coordinator assignment
  if (!Array.isArray(activity.assignments)) {
    activity.assignments = [];
  }
  
  activity.assignments.push({
    role: "coordinator",
    masking: "public", // default to public for existing coordinators
    targetUserId: coordUser.id,
    createdAt: activity.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  
  console.log(`[sync-coordinator] ??? Added coordinator assignment for activity ${activity.id} (${coordUser.email})`);
  syncedCount++;
});

console.log(`[sync-coordinator] Synced ${syncedCount} coordinator assignments`);

// Write back
try {
  fs.writeFileSync(activitysPath, JSON.stringify(activities, null, 2));
  console.log("[sync-coordinator] ??? activitys.json updated successfully");
} catch (e) {
  console.error("Failed to write activitys.json:", e);
  process.exit(1);
}

console.log("[sync-coordinator] Done!");
