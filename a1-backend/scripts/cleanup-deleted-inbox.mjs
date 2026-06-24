import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inboxFilePath = path.join(__dirname, '../data/inbox.json');

try {
  // Read inbox.json
  const rawData = fs.readFileSync(inboxFilePath, 'utf8');
  const inboxItems = JSON.parse(rawData);

  console.log(`Total inbox items: ${inboxItems.length}`);

  // Count deleted items
  const deletedCount = inboxItems.filter(item => item.status === 'deleted').length;
  console.log(`Items with status "deleted": ${deletedCount}`);

  // Filter out deleted items
  const cleanedInbox = inboxItems.filter(item => item.status !== 'deleted');

  console.log(`Remaining items after cleanup: ${cleanedInbox.length}`);

  // Backup original file
  const backupPath = path.join(__dirname, '../data/inbox.backup.json');
  fs.writeFileSync(backupPath, rawData);
  console.log(`Backup created at: ${backupPath}`);

  // Write cleaned data
  fs.writeFileSync(inboxFilePath, JSON.stringify(cleanedInbox, null, 2));
  console.log(`??? Cleaned inbox saved to: ${inboxFilePath}`);
  console.log(`??? Removed ${deletedCount} deleted items`);

} catch (error) {
  console.error('Error:', error.message);
  process.exit(1);
}
