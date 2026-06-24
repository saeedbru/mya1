#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// File paths
const dataDir = path.join(__dirname, "..", "data");
const postsFilePath = path.join(dataDir, "posts.json");
const projectsFilePath = path.join(dataDir, "projects.json");
const materialsFilePath = path.join(dataDir, "materials.json");
const toolsFilePath = path.join(dataDir, "tools.json");
const activitiesFilePath = path.join(dataDir, "activitys.json");

async function cleanupOrphanedEntityReferences() {
  try {
    console.log("🔄 Cleaning up orphaned entity references in posts...");

    // Read all data files
    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const [projects, materials, tools, activities] = await Promise.all([
      fs.promises
        .readFile(projectsFilePath, "utf8")
        .then((data) => JSON.parse(data || "[]"))
        .catch(() => []),
      fs.promises
        .readFile(materialsFilePath, "utf8")
        .then((data) => JSON.parse(data || "[]"))
        .catch(() => []),
      fs.promises
        .readFile(toolsFilePath, "utf8")
        .then((data) => JSON.parse(data || "[]"))
        .catch(() => []),
      fs.promises
        .readFile(activitiesFilePath, "utf8")
        .then((data) => JSON.parse(data || "[]"))
        .catch(() => []),
    ]);

    console.log(`📊 Found ${posts.length} posts`);
    console.log(
      `📊 Found ${projects.length} projects, ${materials.length} materials, ${tools.length} tools, ${activities.length} activities`
    );

    let cleanedCount = 0;

    // Check each post for valid entity references
    for (const post of posts) {
      if (post.entityId && post.entityType) {
        let entityExists = false;

        switch (post.entityType) {
          case "project":
            entityExists = projects.some((p) => p.id === post.entityId);
            break;
          case "material":
            entityExists = materials.some((m) => m.id === post.entityId);
            break;
          case "tool":
            entityExists = tools.some((t) => t.id === post.entityId);
            break;
          case "activity":
            entityExists = activities.some((a) => a.id === post.entityId);
            break;
        }

        if (!entityExists) {
          console.log(
            `🧹 Cleaning orphaned ${post.entityType} reference: ${post.entityId} from post ${post.id}`
          );
          delete post.entityId;
          delete post.entityType;
          post.mediaFiles = [];
          cleanedCount++;
        }
      }
    }

    // Save cleaned posts
    await fs.promises.writeFile(
      postsFilePath,
      JSON.stringify(posts, null, 2),
      "utf8"
    );

    console.log(
      `✅ Cleanup completed! Cleaned ${cleanedCount} orphaned entity references`
    );
    console.log("🎉 Posts no longer reference missing entities");
  } catch (error) {
    console.error("❌ Cleanup failed:", error);
    process.exit(1);
  }
}

// Run cleanup
cleanupOrphanedEntityReferences();
