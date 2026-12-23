import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

import { Pool } from 'pg';
import fs from 'fs';

interface Migration {
  id: string;
  name: string;
  filename: string;
  applied_at: Date | null;
}

function readTextFile(filePath: string): string {
  const content = fs.readFileSync(filePath, 'utf8');
  // Guard: strip UTF-8 BOM so SQL/JSON markers are parsed consistently.
  if (content.charCodeAt(0) === 0xfeff) {
    console.warn(`Warning: stripped UTF-8 BOM from ${path.basename(filePath)}`);
    return content.slice(1);
  }
  return content;
}

class MigrationRunner {
  private db: Pool;
  private migrationsPath: string;

  constructor(db: Pool) {
    this.db = db;
    this.migrationsPath = path.join(__dirname, 'migrations');
  }

  async ensureMigrationTable(): Promise<void> {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        filename VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
  }

  async getAppliedMigrations(): Promise<Migration[]> {
    const result = await this.db.query(
      'SELECT * FROM schema_migrations ORDER BY id'
    );
    return result.rows;
  }

  private loadRenames(files: string[]): Record<string, string[]> {
    const map: Record<string, string[]> = {};
    const renamesPath = path.join(this.migrationsPath, 'renames.json');
    if (fs.existsSync(renamesPath)) {
      try {
        const raw = JSON.parse(readTextFile(renamesPath)) as Record<string, string | string[]>;
        for (const [newName, old] of Object.entries(raw)) {
          const oldNames = Array.isArray(old) ? old : [old];
          map[newName] = [...(map[newName] || []), ...oldNames.filter((v): v is string => typeof v === 'string' && v.length > 0)];
        }
      } catch {
        console.warn(`Warning: could not parse ${renamesPath}; ignoring migration renames map`);
      }
    }

    // Also support in-file marker: -- @renamed-from: <filename>
    for (const file of files) {
      try {
        const head = readTextFile(path.join(this.migrationsPath, file)).slice(0, 500);
        const match = head.match(/^--\s*@renamed-from:\s*(.+)$/m);
        if (match?.[1]?.trim()) {
          const oldName = match[1].trim();
          map[file] = [...(map[file] || []), oldName];
        }
      } catch {
        // ignore unreadable migration file; normal pending/apply flow will surface it
      }
    }
    return map;
  }

  async getPendingMigrations(): Promise<string[]> {
    const applied = await this.getAppliedMigrations();
    const appliedNames = new Set(applied.map(m => m.filename));

    const files = fs.readdirSync(this.migrationsPath)
      .filter(file => file.endsWith('.sql'))
      .sort();

    const renames = this.loadRenames(files);
    return files.filter(file => {
      if (appliedNames.has(file)) return false;
      const oldNames = renames[file] || [];
      if (oldNames.some(old => appliedNames.has(old))) {
        console.log(`Skipping renamed migration already applied as: ${oldNames.find(old => appliedNames.has(old))} -> ${file}`);
        return false;
      }
      return true;
    });
  }

  async runMigration(filename: string): Promise<void> {
    const filePath = path.join(this.migrationsPath, filename);
    const sql = readTextFile(filePath);

    console.log(`Running migration: ${filename}`);

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      
      // Execute the migration SQL
      await client.query(sql);
      
      // Record the migration
      const migrationName = filename.replace('.sql', '').replace(/^\d+_/, '');
      await client.query(
        'INSERT INTO schema_migrations (name, filename) VALUES ($1, $2)',
        [migrationName, filename]
      );
      
      await client.query('COMMIT');
      console.log(`✓ Migration completed: ${filename}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`✗ Migration failed: ${filename}`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  async rollbackMigration(filename: string): Promise<void> {
    const filePath = path.join(this.migrationsPath, filename);
    const sql = fs.readFileSync(filePath, 'utf8');

    console.log(`Rolling back migration: ${filename}`);

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      
      // Note: This is a simple rollback that just removes the record
      // In production, you'd want actual rollback SQL scripts
      await client.query(
        'DELETE FROM schema_migrations WHERE filename = $1',
        [filename]
      );
      
      await client.query('COMMIT');
      console.log(`✓ Rollback completed: ${filename}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`✗ Rollback failed: ${filename}`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  async migrate(): Promise<void> {
    await this.ensureMigrationTable();
    
    const pending = await this.getPendingMigrations();
    
    if (pending.length === 0) {
      console.log('No pending migrations to run');
      return;
    }

    console.log(`Found ${pending.length} pending migration(s)`);
    
    for (const filename of pending) {
      await this.runMigration(filename);
    }

    console.log('All migrations completed successfully');
  }

  async status(): Promise<void> {
    await this.ensureMigrationTable();
    
    const applied = await this.getAppliedMigrations();
    const pending = await this.getPendingMigrations();

    console.log('\n=== Migration Status ===');
    console.log(`Applied: ${applied.length}`);
    console.log(`Pending: ${pending.length}`);
    
    if (applied.length > 0) {
      console.log('\nApplied migrations:');
      applied.forEach(m => {
        console.log(`  ✓ ${m.filename} (${m.applied_at?.toISOString()})`);
      });
    }

    if (pending.length > 0) {
      console.log('\nPending migrations:');
      pending.forEach(filename => {
        console.log(`  ○ ${filename}`);
      });
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2] || 'migrate';
  
  const dbConfig: any = {
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
  };

  if (process.env.DATABASE_URL) {
    dbConfig.connectionString = process.env.DATABASE_URL;
  } else {
    dbConfig.host = process.env.DATABASE_HOST || 'localhost';
    dbConfig.port = parseInt(process.env.DATABASE_PORT || '5432');
    dbConfig.database = process.env.DATABASE_NAME || 'a1platform';
    dbConfig.user = process.env.DATABASE_USER || 'user';
    dbConfig.password = process.env.DATABASE_PASSWORD || 'password';
  }

  const db = new Pool(dbConfig);

  const runner = new MigrationRunner(db);

  try {
    switch (command) {
      case 'migrate':
        await runner.migrate();
        break;
      case 'status':
        await runner.status();
        break;
      case 'create':
        const migrationName = process.argv[3];
        if (!migrationName) {
          console.error('Please provide a migration name');
          process.exit(1);
        }
        await createMigration(migrationName);
        break;
      default:
        console.error(`Unknown command: ${command}`);
        console.error('Available commands: migrate, status, create');
        process.exit(1);
    }
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await db.end();
  }
}

async function createMigration(name: string): Promise<void> {
  const timestamp = new Date().toISOString().replace(/[-:.]/g, '').slice(0, 14);
  const filename = `${timestamp}_${name.replace(/\s+/g, '_').toLowerCase()}.sql`;
  const filePath = path.join(__dirname, 'migrations', filename);

  const template = `-- Migration: ${name}
-- Description: Add description here

-- Add your SQL here
`;

  fs.writeFileSync(filePath, template);
  console.log(`Created migration: ${filename}`);
}

// Works on Windows + Unix (file:// vs path comparison)
const isDirectRun = (() => {
  try {
    const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
    const self = fileURLToPath(import.meta.url);
    return entry !== '' && path.resolve(self) === entry;
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  main();
}

export default MigrationRunner;
