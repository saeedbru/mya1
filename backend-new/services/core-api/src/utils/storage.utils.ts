import path from 'path';
import fs from 'fs';
import { getDatabase } from '@shared/database/connection';

const UPLOADS_ROOT = path.resolve(process.cwd(), '../../uploads');

export interface EntityStorage {
  entityType: 'project' | 'activity' | 'resource' | 'user';
  entityId: string;
  folderPath: string;
  sizeBytes: number;
}

export interface UserStorageSummary {
  totalBytes: number;
  entities: EntityStorage[];
}

export function calculateFolderSize(folderPath: string): number {
  if (!fs.existsSync(folderPath)) {
    return 0;
  }

  let totalSize = 0;
  let stats: fs.Stats;
  try {
    stats = fs.statSync(folderPath);
  } catch {
    return 0;
  }

  if (stats.isFile()) {
    return stats.size;
  }

  let items: string[];
  try {
    items = fs.readdirSync(folderPath);
  } catch {
    return 0;
  }
  for (const item of items) {
    const itemPath = path.join(folderPath, item);
    let itemStats: fs.Stats;
    try {
      itemStats = fs.statSync(itemPath);
    } catch {
      continue;
    }

    if (itemStats.isDirectory()) {
      totalSize += calculateFolderSize(itemPath);
    } else {
      totalSize += itemStats.size;
    }
  }

  return totalSize;
}

export async function getUserStorageBreakdown(userId: string): Promise<UserStorageSummary> {
  const db = getDatabase();
  const entities: EntityStorage[] = [];

  const [ownerProjects, coordinatorActivities, providerResources] = await Promise.all([
    db.query(
      `SELECT id FROM projects WHERE deleted_at IS NULL AND team @> $1::jsonb`,
      [JSON.stringify([{ role: 'Project Owner', userId }])]
    ),
    db.query(
      `SELECT id FROM activities WHERE deleted_at IS NULL AND coordinator_id = $1`,
      [userId]
    ),
    db.query(
      `SELECT id FROM resources WHERE deleted_at IS NULL AND users @> $1::jsonb`,
      [JSON.stringify([{ role: 'provider', userId }])]
    )
  ]);

  const projectIds = ownerProjects.rows.map((row: any) => row.id);
  const activityIds = coordinatorActivities.rows.map((row: any) => row.id);
  const resourceIds = providerResources.rows.map((row: any) => row.id);

  const entityFolders = [
    { type: 'project' as const, dir: 'projects', ids: projectIds },
    { type: 'activity' as const, dir: 'activities', ids: activityIds },
    { type: 'resource' as const, dir: 'resources', ids: resourceIds },
    { type: 'user' as const, dir: 'users', ids: [userId] }
  ];

  for (const { type, dir, ids } of entityFolders) {
    const typeDir = path.join(UPLOADS_ROOT, dir);

    if (!fs.existsSync(typeDir)) {
      continue;
    }

    for (const entityId of ids) {
      const entityPath = path.join(typeDir, entityId);

      if (!fs.existsSync(entityPath)) {
        continue;
      }

      let entityStats: fs.Stats;
      try {
        entityStats = fs.statSync(entityPath);
      } catch {
        continue;
      }

      if (!entityStats.isDirectory()) {
        continue;
      }

      const size = calculateFolderSize(entityPath);

      entities.push({
        entityType: type,
        entityId,
        folderPath: entityPath,
        sizeBytes: size
      });
    }
  }

  const totalBytes = entities.reduce((sum, entity) => sum + entity.sizeBytes, 0);

  return {
    totalBytes,
    entities
  };
}

