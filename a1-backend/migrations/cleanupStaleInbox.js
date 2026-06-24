
// Migration script to clean stale inbox items.
import { cleanupStaleInboxItems } from './utils/inbox.js';

async function runMigration() {
    console.log('Starting cleanup of stale inbox items...');
    await cleanupStaleInboxItems();
    console.log('Cleanup completed.');
}

runMigration();