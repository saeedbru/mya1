import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const usersPath = join(__dirname, "../data/users.json");

// Get username and password from command line
const [, , username, newPassword] = process.argv;

if (!username || !newPassword) {
  console.log("Usage: node set-password.mjs <username> <password>");
  console.log("Example: node set-password.mjs behrad 12345678");
  process.exit(1);
}

if (newPassword.length < 8) {
  console.error("??? Password must be at least 8 characters");
  process.exit(1);
}

try {
  // Read users
  const users = JSON.parse(readFileSync(usersPath, "utf8"));

  // Find user
  const userIndex = users.findIndex(
    (u) =>
      u.username === username ||
      u.email === username ||
      u.mobile === username
  );

  if (userIndex === -1) {
    console.error(`??? User '${username}' not found`);
    process.exit(1);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(newPassword, 10);

  // Update user
  users[userIndex].passwordHash = passwordHash;
  delete users[userIndex].password; // Remove old plaintext password if exists

  // Save
  writeFileSync(usersPath, JSON.stringify(users, null, 2));

  console.log("??? Password updated successfully!");
  console.log(`Username: ${users[userIndex].username}`);
  console.log(`Email: ${users[userIndex].email || "(none)"}`);
  console.log(`Mobile: ${users[userIndex].mobile || "(none)"}`);
  console.log(`\n???? You can now login with:`);
  console.log(`   Username: ${users[userIndex].username}`);
  console.log(`   Password: ${newPassword}`);
} catch (error) {
  console.error("??? Error:", error.message);
  process.exit(1);
}
