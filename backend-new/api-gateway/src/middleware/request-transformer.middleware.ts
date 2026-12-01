import { Request, Response, NextFunction } from 'express';

/**
 * Request Transformer Middleware
 * Handles backward compatibility transformations for incoming requests from old frontend
 */

// Field name mappings for backward compatibility (old -> new)
const FIELD_MAPPINGS: Record<string, Record<string, string>> = {
  projects: {
    projectname: 'title',
    coverImage: 'cover_image_url',
    creatorId: 'creator_id',
    creatorEmail: 'creator_email'
  },
  activities: {
    projectId: 'project_id',
    creatorId: 'creator_id',
    creatorEmail: 'creator_email'
  },
  resources: {
    resourcename: 'title',
    creatorId: 'creator_id',
    creatorEmail: 'creator_email'
  },
  users: {
    avatar: 'avatar_url',
    passwordHash: 'password_hash'
  }
};

/**
 * Recursively transform field names in an object
 */
function transformFields(obj: any, entityType: string, direction: 'newToOld' | 'oldToNew'): any {
  if (!obj || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => transformFields(item, entityType, direction));
  }

  const mappings = FIELD_MAPPINGS[entityType];
  if (!mappings) {
    return obj;
  }

  const transformed: any = {};

  for (const [key, value] of Object.entries(obj)) {
    if (direction === 'oldToNew') {
      // old field name -> new field name
      const newKey = mappings[key] || key;
      transformed[newKey] = typeof value === 'object' ? transformFields(value, entityType, direction) : value;
    } else {
      // new field name -> old field name
      const oldKey = Object.entries(mappings).find(([_, v]) => v === key)?.[0] || key;
      transformed[oldKey] = typeof value === 'object' ? transformFields(value, entityType, direction) : value;
    }
  }

  return transformed;
}

/**
 * Determine entity type from request path
 */
function getEntityTypeFromPath(path: string): string | null {
  if (path.includes('/projects')) return 'projects';
  if (path.includes('/activities') || path.includes('/activitys')) return 'activities';
  if (path.includes('/resources')) return 'resources';
  if (path.includes('/users')) return 'users';
  return null;
}

/**
 * Request transformer middleware
 */
export function requestTransformer(req: Request, _res: Response, next: NextFunction): void {
  // Determine if this is a legacy path request
  const isLegacyPath = req.path.startsWith('/projects') ||
                       req.path.startsWith('/activitys') ||
                       req.path.startsWith('/resources') ||
                       req.path.startsWith('/posts') ||
                       req.path.startsWith('/inbox');

  if (isLegacyPath && req.body) {
    const entityType = getEntityTypeFromPath(req.path);

    // Transform field names (old -> new)
    if (entityType) {
      req.body = transformFields(req.body, entityType, 'oldToNew');
    }
  }

  // Handle auth login - accept both 'user' and 'email' fields
  if (req.path === '/auth/login' && req.body) {
    if (req.body.user && !req.body.email) {
      req.body.email = req.body.user;
    }
  }

  next();
}

export default requestTransformer;
