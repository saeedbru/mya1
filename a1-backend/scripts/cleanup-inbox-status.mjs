#!/usr/bin/env node
/**
 * cleanup-inbox-status.mjs
 * Remove legacy "status" field from all inbox items
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, "../data");
const inboxPath = path.join(dataDir, "inbox.json");

// Read inbox
let inbox = [];
try {
  const raw = fs.readFileSync(inboxPath, "utf8");
  inbox = JSON.parse(raw);
} catch (e) {
  console.error("Failed to read inbox.json:", e);
  process.exit(1);
}

// Remove status field from all items
let cleanedCount = 0;
inbox = inbox.map((item) => {
  if (item.hasOwnProperty("status")) {
    const { status, ...rest } = item;
    cleanedCount++;
    return rest;
  }
  return item;
});

// Write back
try {
  fs.writeFileSync(inboxPath, JSON.stringify(inbox, null, 2));
} catch (e) {
  console.error("Failed to write inbox.json:", e);
  process.exit(1);
}

console.log("[cleanup-inbox-status] Done!");
