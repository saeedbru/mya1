import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, '../data');

// Files to migrate
const files = [
  'inbox.json',
  'projects.json',
  'activities.json',
  'resources.json'
];

/**
 * Migration rules:
 * status: "accepted" + masking: "public" -> masking: "public"
 * status: "accepted" + masking: "masked" -> masking: "masked"
 * status: "accepted" + masking: "rejected" -> masking: "masked"
 * status: "pending" -> masking: "pending"
 * status: "rejected" -> masking: "rejected"
 * status: "deleted" -> DELETE item (for inbox only)
 */
function migrateInboxItem(item) {
  // If deleted, mark for deletion
  if (item.status === 'deleted') {
    return null;
  }

  // Determine new masking value based on status
  if (item.status === 'pending') {
    item.masking = 'pending';
  } else if (item.status === 'rejected') {
    item.masking = 'rejected';
  } else if (item.status === 'accepted') {
    // Keep existing masking or default to public
    if (!item.masking || item.masking === 'rejected') {
      item.masking = 'public';
    }
    // masking can be: public, private, masked
  }

  // Remove status field
  delete item.status;
  
  return item;
}

function migrateAssignment(assignment) {
  if (!assignment) return assignment;

  const status = assignment.status;
  
  if (status === 'pending') {
    assignment.masking = 'pending';
  } else if (status === 'rejected') {
    assignment.masking = 'rejected';
  } else if (status === 'accepted' || status === 'public') {
    // Keep existing masking or default to public
    if (!assignment.masking || assignment.masking === 'rejected') {
      assignment.masking = 'public';
    }
  }

  delete assignment.status;
  
  return assignment;
}

function migrateProjects(projects) {
  return projects.map(project => {
    // Migrate stakeholders
    if (Array.isArray(project.stakeholders)) {
      project.stakeholders = project.stakeholders.map(s => {
        s.assignment = migrateAssignment(s.assignment);
        return s;
      });
    }

    // Migrate team
    if (Array.isArray(project.team)) {
      project.team = project.team.map(t => {
        t.assignment = migrateAssignment(t.assignment);
        return t;
      });
    }

    return project;
  });
}

function migrateEntities(entities) {
  return entities.map(entity => {
    // Migrate main assignment
    entity.assignment = migrateAssignment(entity.assignment);

    // Migrate users array (for resources)
    if (Array.isArray(entity.users)) {
      entity.users = entity.users.map(u => {
        u.assignment = migrateAssignment(u.assignment);
        return u;
      });
    }

    return entity;
  });
}

console.log('???? Starting migration: status -> masking only\n');

files.forEach(filename => {
  const filePath = path.join(dataDir, filename);
  
  if (!fs.existsSync(filePath)) {
    console.log(`??????  Skipping ${filename} (not found)`);
    return;
  }

  console.log(`???? Processing ${filename}...`);
  
  try {
    // Backup
    const backupPath = path.join(dataDir, `${filename}.backup-masking`);
    fs.copyFileSync(filePath, backupPath);
    
    // Read and parse
    const rawData = fs.readFileSync(filePath, 'utf8');
    let data = JSON.parse(rawData);
    
    let migratedData;
    let removedCount = 0;
    
    if (filename === 'inbox.json') {
      // Migrate inbox items and remove deleted
      const originalCount = data.length;
      migratedData = data.map(migrateInboxItem).filter(item => item !== null);
      removedCount = originalCount - migratedData.length;
    } else if (filename === 'projects.json') {
      migratedData = migrateProjects(data);
    } else {
      // activities, resources
      migratedData = migrateEntities(data);
    }
    
    // Write back
    fs.writeFileSync(filePath, JSON.stringify(migratedData, null, 2));
    
    console.log(`   ??? Migrated successfully`);
    if (removedCount > 0) {
      console.log(`   ??? Removed ${removedCount} deleted items`);
    }
    console.log(`   ??? Backup: ${backupPath}\n`);
    
  } catch (error) {
    console.error(`   ??? Error: ${error.message}\n`);
  }
});

console.log('??? Migration complete!');
console.log('\nNew masking rules:');
console.log('  - public: ?????? ?? ?????? ???????? ??????');
console.log('  - private: ?????? ?? ?????? ???????? viewers ???? settings');
console.log('  - pending: ?????? ?? ?????? ???????? ?????????? ???????????? ?? ?????? ???? assign ????????');
console.log('  - rejected: ?????? ?? ?????? ???????? ??????????');
console.log('  - masked: ?????? ?? ?????? ?????? ???????? ???????? ?? ??????????');
