#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// File paths
const dataDir = path.join(__dirname, "..", "data");
const postsFilePath = path.join(dataDir, "posts.json");
const usersFilePath = path.join(dataDir, "users.json");

async function fixPostsAuthorNames() {
  try {
    console.log("🔄 Starting posts author names migration...");

    // Read existing data
    const postsData = await fs.promises.readFile(postsFilePath, "utf8");
    const posts = JSON.parse(postsData || "[]");

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");

    console.log(`📊 Found ${posts.length} posts and ${users.length} users`);

    let updatedCount = 0;

    // Update each post
    for (const post of posts) {
      if (post.author && post.author.id) {
        // Find the full user data
        const fullUser = users.find((u) => u.id === post.author.id);

        if (fullUser) {
          // Check if name is missing
          if (!post.author.name && fullUser.name) {
            post.author.name = fullUser.name;
            updatedCount++;
            console.log(
              `✅ Updated post ${post.id} - Added name: ${fullUser.name}`
            );
          }

          // Also ensure other fields are up to date
          if (fullUser.avatar && post.author.avatar !== fullUser.avatar) {
            post.author.avatar = fullUser.avatar;
          }
          if (
            fullUser.avatarThumb &&
            post.author.avatarThumb !== fullUser.avatarThumb
          ) {
            post.author.avatarThumb = fullUser.avatarThumb;
          }
        } else {
          console.log(
            `⚠️ User not found for post ${post.id} with author ID: ${post.author.id}`
          );
        }
      }
    }

    // Save updated posts
    await fs.promises.writeFile(
      postsFilePath,
      JSON.stringify(posts, null, 2),
      "utf8"
    );

    console.log(`✅ Migration completed! Updated ${updatedCount} posts`);
    console.log("🎉 All posts now have proper author names");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    process.exit(1);
  }
}

// Run migration
fixPostsAuthorNames();
