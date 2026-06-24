import fs from 'fs';
import { writeJsonFileAtomic } from './utils/fileLock';

// Read users.json
const raw = fs.readFileSync('./data/users.json', 'utf8');
const users = JSON.parse(raw);

console.log('Cleaning up user data...');

let changedCount = 0;

users.forEach(user => {
  let changed = false;
  
  // For real users, clear orgId and remove roles field completely
  if (user.type === 'real') {
    if (user.orgId !== undefined && user.orgId !== null) {
      user.orgId = null;
      changed = true;
    }
    
    if (user.roles !== undefined) {
      delete user.roles; // Remove roles field completely
      changed = true;
    }
  }
  
  // For legal users, ensure they have linkedUsers array
  if (user.type === 'legal') {
    if (!user.linkedUsers) {
      user.linkedUsers = [];
      changed = true;
    }
  }
  
  if (changed) {
    changedCount++;
    console.log(`Updated user: ${user.name || user.username || user.id}`);
  }
});

// Write back to file
await writeJsonFileAtomic('./data/users.json', users);
console.log(`\nCleanup complete! Updated ${changedCount} users.`);
console.log('Real users now have null orgId and no roles field.');
console.log('Legal users now have linkedUsers arrays.');

