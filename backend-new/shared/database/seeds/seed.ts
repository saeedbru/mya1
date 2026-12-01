import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: 'F:/mya1/backend-new/.env' });

import { Pool } from 'pg';
import crypto, { randomBytes, pbkdf2Sync } from 'crypto';

interface HashResult {
  hash: string;
  salt: string;
}

const hashPassword = (password: string): HashResult => {
  const salt = randomBytes(64).toString('hex');
  const hash = pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return { hash, salt };
};

interface SeedUser {
  email: string;
  username: string;
  password: string;
  name: string;
  role: string;
  type: 'individual' | 'legal';
}

class DatabaseSeeder {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async seedUsers(): Promise<void> {
    console.log('Seeding users...');

    const users: SeedUser[] = [
      {
        email: 'admin@a1platform.com',
        username: 'sysadmin',
        password: 'Admin@123',
        name: 'System Administrator',
        role: 'admin',
        type: 'individual'
      },
      {
        email: 'user@a1platform.com',
        username: 'user',
        password: 'User@123',
        name: 'Test User',
        role: 'user',
        type: 'individual'
      }
    ];

    for (const userData of users) {
      await this.createUser(userData);
    }

    console.log('✓ Users seeded successfully');
  }

  private async createUser(userData: SeedUser): Promise<void> {
    const { hash, salt } = hashPassword(userData.password);

    const result = await this.db.query(
      `INSERT INTO users (email, username, password_hash, password_salt, name, role, type, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [
        userData.email.toLowerCase(),
        userData.username.toLowerCase(),
        hash,
        salt,
        userData.name,
        userData.role,
        userData.type,
        'active'
      ]
    );

    if (result.rows.length > 0) {
      console.log(`  ✓ Created user: ${userData.email}`);
    } else {
      console.log(`  ○ User already exists: ${userData.email}`);
    }
  }

  async seedSettings(): Promise<void> {
    console.log('Seeding settings...');

    const settings = [
      {
        scope: 'system',
        key: 'masking',
        value: {
          enabled: true,
          roleConfig: {
            activity: ['client'],
            project: [],
            resource: ['provider'],
            post: ['author', 'editor']
          }
        }
      },
      {
        scope: 'system',
        key: 'registration',
        value: {
          enabled: true,
          requireEmailVerification: false,
          requireMFA: false
        }
      }
    ];

    for (const setting of settings) {
      await this.db.query(
        `INSERT INTO settings (scope, user_id, key, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $4`,
        [setting.scope, null, setting.key, JSON.stringify(setting.value)]
      );
    }

    console.log('✓ Settings seeded successfully');
  }

  async seedResources(): Promise<void> {
    console.log('Seeding resources...');

    const usersResult = await this.db.query("SELECT id, email FROM users WHERE email LIKE '%@a1platform.com' LIMIT 2");
    const adminUser = usersResult.rows.find((u: any) => u.email === 'admin@a1platform.com') || usersResult.rows[0];
    const regularUser = usersResult.rows.find((u: any) => u.email === 'user@a1platform.com') || usersResult.rows[1] || adminUser;

    if (!adminUser) {
      console.log('  ○ No users found for resource seeding');
      return;
    }

    const resources = [
      {
        title: 'Sample Project Document',
        description: 'A sample document resource for testing the platform.',
        type: 'document',
        visibility: 'public',
        status: 'active',
        creator_id: adminUser.id,
        creator_email: adminUser.email,
        file_url: 'https://example.com/sample-document.pdf',
        external_url: null,
        project_id: null,
        activity_id: null,
        servicename: null,
        provider: null,
        metadata: { tags: ['sample', 'document'] },
        image_album: [],
        images: [],
        users: [],
        acl: { view: [], edit: [], delete: [] },
        assignment: { status: 'pending', masking: 'private', updatedAt: new Date().toISOString() },
        offered_count: 1,
        sold_count: 0,
        available_count: 1
      },
      {
        title: 'Design Mockups',
        description: 'High-fidelity mockups for the platform redesign.',
        type: 'image',
        visibility: 'public',
        status: 'active',
        creator_id: regularUser.id,
        creator_email: regularUser.email,
        file_url: null,
        external_url: 'https://example.com/mockups',
        project_id: null,
        activity_id: null,
        servicename: null,
        provider: null,
        metadata: { tags: ['design', 'mockup'] },
        image_album: [],
        images: [],
        users: [],
        acl: { view: [], edit: [], delete: [] },
        assignment: { status: 'pending', masking: 'private', updatedAt: new Date().toISOString() },
        offered_count: 1,
        sold_count: 0,
        available_count: 1
      },
      {
        title: 'API Integration Guide',
        description: 'Technical guide for integrating with the A1 Platform API.',
        type: 'link',
        visibility: 'public',
        status: 'active',
        creator_id: adminUser.id,
        creator_email: adminUser.email,
        file_url: null,
        external_url: 'https://docs.example.com/api-guide',
        project_id: null,
        activity_id: null,
        servicename: null,
        provider: null,
        metadata: { tags: ['api', 'guide'] },
        image_album: [],
        images: [],
        users: [],
        acl: { view: [], edit: [], delete: [] },
        assignment: { status: 'pending', masking: 'private', updatedAt: new Date().toISOString() },
        offered_count: 0,
        sold_count: 0,
        available_count: 1
      }
    ];

    for (const resource of resources) {
      await this.db.query(
        `INSERT INTO resources (title, description, type, visibility, status, creator_id, creator_email, file_url, external_url, metadata, image_album, images, users, acl, assignment, offered_count, sold_count, available_count)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
         ON CONFLICT (id) DO NOTHING`,
        [
          resource.title,
          resource.description,
          resource.type,
          resource.visibility,
          resource.status,
          resource.creator_id,
          resource.creator_email,
          resource.file_url,
          resource.external_url,
          JSON.stringify(resource.metadata),
          JSON.stringify(resource.image_album),
          JSON.stringify(resource.images),
          JSON.stringify(resource.users),
          JSON.stringify(resource.acl),
          JSON.stringify(resource.assignment),
          resource.offered_count,
          resource.sold_count,
          resource.available_count
        ]
      );
    }

    console.log('✓ Resources seeded successfully');
  }

  async clearData(): Promise<void> {
    console.log('Clearing existing data...');

    await this.db.query('DELETE FROM sessions');
    await this.db.query('DELETE FROM password_reset_tokens');
    await this.db.query('DELETE FROM email_verification_tokens');
    await this.db.query('DELETE FROM resources WHERE creator_id IN (SELECT id FROM users WHERE email LIKE \'%@a1platform.com\')');
    await this.db.query("DELETE FROM users WHERE email LIKE '%@a1platform.com'");

    console.log('✓ Data cleared successfully');
  }

  async seed(): Promise<void> {
    try {
      await this.clearData();
      await this.seedUsers();
      await this.seedSettings();
      await this.seedResources();
      console.log('\n✓ Database seeded successfully');
    } catch (error) {
      console.error('✗ Seeding failed:', error);
      throw error;
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2] || 'seed';
  
  console.log('Resolved .env path:', path.resolve(__dirname, '../../.env'));
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  console.log('DATABASE_USER:', process.env.DATABASE_USER);
  console.log('DATABASE_PASSWORD:', process.env.DATABASE_PASSWORD);
  
  const db = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  });

  if (!process.env.DATABASE_URL) {
    db.host = process.env.DATABASE_HOST || 'localhost';
    db.port = parseInt(process.env.DATABASE_PORT || '5432');
    db.database = process.env.DATABASE_NAME || 'a1platform';
    db.user = process.env.DATABASE_USER || 'user';
    db.password = process.env.DATABASE_PASSWORD || 'password';
  }

  const seeder = new DatabaseSeeder(db);

  try {
    switch (command) {
      case 'seed':
        await seeder.seed();
        break;
      case 'clear':
        await seeder.clearData();
        break;
      default:
        console.error(`Unknown command: ${command}`);
        console.error('Available commands: seed, clear');
        process.exit(1);
    }
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await db.end();
  }
}

main();

export default DatabaseSeeder;
