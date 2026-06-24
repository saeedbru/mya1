import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectsFilePath = path.join(__dirname, '../data/projects.json');
const activitiesFilePath = path.join(__dirname, '../data/activitys.json');
const resourcesFilePath = path.join(__dirname, '../data/resources.json');
const usersFilePath = path.join(__dirname, '../data/users.json');
const inboxFilePath = path.join(__dirname, '../data/inbox.json');

try {
  console.log('🔍 Cleaning up stale inbox items...\n');
  
  // Load all data
  const projectsRaw = fs.readFileSync(projectsFilePath, 'utf8');
  const projects = projectsRaw ? JSON.parse(projectsRaw) : [];
  const projectIds = new Set(projects.map(p => String(p.id)));
  console.log(`✓ Loaded ${projects.length} projects`);

  const activitiesRaw = fs.readFileSync(activitiesFilePath, 'utf8');
  const activities = activitiesRaw ? JSON.parse(activitiesRaw) : [];
  const activityIds = new Set(activities.map(a => String(a.id)));
  console.log(`✓ Loaded ${activities.length} activities`);

  const resourcesRaw = fs.readFileSync(resourcesFilePath, 'utf8');
  const resources = resourcesRaw ? JSON.parse(resourcesRaw) : [];
  const resourceIds = new Set(resources.map(r => String(r.id)));
  console.log(`✓ Loaded ${resources.length} resources`);

  const usersRaw = fs.readFileSync(usersFilePath, 'utf8');
  const users = usersRaw ? JSON.parse(usersRaw) : [];
  const userIds = new Set(users.map(u => String(u.id)));
  const validEmails = new Set(users.map(u => String(u.email || "").toLowerCase()).filter(e => e));
  console.log(`✓ Loaded ${users.length} users\n`);

  // Load inbox
  const inboxRaw = fs.readFileSync(inboxFilePath, 'utf8');
  const items = inboxRaw ? JSON.parse(inboxRaw) : [];
  console.log(`📬 Total inbox items: ${items.length}`);

  // Filter out invalid items
  const filteredItems = items.filter(item => {
    // Keep items with valid itemIds
    if (!item.itemId) {
      console.log(`  ✗ Removing item with null itemId`);
      return false;
    }

    // Validate entity exists based on type
    const itemType = String(item.type || "").toLowerCase();
    if (itemType === "project" || itemType === "projectassignment" || itemType === "projectstakeholder") {
      if (!projectIds.has(String(item.itemId))) {
        console.log(`  ✗ Removing item for deleted project: ${item.itemId}`);
        return false;
      }
    } else if (itemType === "activity" || itemType === "activityassignment") {
      if (!activityIds.has(String(item.itemId))) {
        console.log(`  ✗ Removing item for deleted activity: ${item.itemId}`);
        return false;
      }
    } else if (itemType === "resource" || itemType === "resourceassignment") {
      if (!resourceIds.has(String(item.itemId))) {
        console.log(`  ✗ Removing item for deleted resource: ${item.itemId}`);
        return false;
      }
    }

    // Validate recipient exists
    if (item.toUserId && !userIds.has(String(item.toUserId))) {
      console.log(`  ✗ Removing item for deleted user: ${item.toUserId}`);
      return false;
    }

    // Validate recipient email is valid if toEmail provided
    if (item.toEmail && !validEmails.has(String(item.toEmail).toLowerCase())) {
      console.log(`  ✗ Removing item with orphaned email: ${item.toEmail}`);
      return false;
    }

    return true;
  });

  if (filteredItems.length < items.length) {
    const removed = items.length - filteredItems.length;
    console.log(`\n⚠️  Found ${removed} stale inbox items\n`);
    
    // Backup original file
    const timestamp = new Date().toISOString().split('T')[0];
    const backupPath = path.join(__dirname, `../data/inbox.backup.${timestamp}.json`);
    fs.writeFileSync(backupPath, inboxRaw);
    console.log(`📦 Backup created: ${backupPath}`);

    // Write cleaned data
    fs.writeFileSync(inboxFilePath, JSON.stringify(filteredItems, null, 2));
    console.log(`💾 Cleaned inbox saved: ${inboxFilePath}`);
    console.log(`✅ Removed ${removed} stale items (${filteredItems.length} items remaining)\n`);
  } else {
    console.log(`✅ All inbox items are valid (no cleanup needed)\n`);
  }

} catch (error) {
  console.error('❌ Error:', error.message);
  process.exit(1);
}
