import fs from 'fs';

// Read users.json
const raw = fs.readFileSync('./data/users.json', 'utf8');
const users = JSON.parse(raw);

console.log('Migrating to new linkedUsers structure...');

let changedCount = 0;

users.forEach(user => {
  let changed = false;
  
  // For legal users, convert roles array to separate entries
  if (user.type === 'legal' && user.linkedUsers) {
    const newLinkedUsers = [];
    
    user.linkedUsers.forEach(linkedUser => {
      // Handle old structure: roles as array of objects
      if (linkedUser.roles && Array.isArray(linkedUser.roles)) {
        linkedUser.roles.forEach(roleObj => {
          const role = typeof roleObj === 'object' ? roleObj.role : roleObj;
          const status = typeof roleObj === 'object' ? roleObj.status : 'approved';
          const addedAt = typeof roleObj === 'object' ? roleObj.addedAt : new Date().toISOString();
          
          newLinkedUsers.push({
            id: linkedUser.id,
            name: linkedUser.name,
            email: linkedUser.email,
            role: role,
            status: status,
            addedAt: addedAt
          });
        });
      }
      // Handle new structure: role as direct field
      else if (linkedUser.role) {
        newLinkedUsers.push({
          id: linkedUser.id,
          name: linkedUser.name,
          email: linkedUser.email,
          role: linkedUser.role,
          status: linkedUser.status || 'approved',
          addedAt: linkedUser.addedAt || new Date().toISOString()
        });
      }
    });
    
    if (newLinkedUsers.length !== user.linkedUsers.length) {
      user.linkedUsers = newLinkedUsers;
      changed = true;
    }
  }
  
  // For real users, ensure roles field is removed
  if (user.type === 'real' && user.roles !== undefined) {
    delete user.roles;
    changed = true;
  }
  
  if (changed) {
    changedCount++;
    console.log(`Migrated user: ${user.name || user.username || user.id}`);
  }
});

// Write back to file
fs.writeFileSync('./data/users.json', JSON.stringify(users, null, 2));

console.log(`\nMigration complete! Migrated ${changedCount} users.`);
console.log('New structure: each role is a separate entry in linkedUsers array.');
