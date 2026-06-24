import fs from "fs";
import { inboxFilePath, usersFilePath } from "./paths.js";

/**
 * Migration script to clean stale inbox items
 */
async function cleanupStaleInboxItems() {
  try {
    const inboxItems = JSON.parse(fs.readFileSync(inboxFilePath, "utf8") || "[]");
    const users = JSON.parse(fs.readFileSync(usersFilePath, "utf8") || "[]");
    const userIds = new Set(users.map(user => user.id));

    // Filter out items with invalid toUserId references
    const validInboxItems = inboxItems.filter(item => 
      !item.toUserId || userIds.has(item.toUserId)
    );

    const removedCount = inboxItems.length - validInboxItems.length;

    if (removedCount > 0) {
      fs.writeFileSync(inboxFilePath, JSON.stringify(validInboxItems, null, 2));
      console.log(`Removed ${removedCount} stale inbox items.`);
    } else {
      console.log("No stale inbox items found.");
    }

  } catch (error) {
    console.error("Error during inbox cleanup:", error);
  }
}

cleanupStaleInboxItems();