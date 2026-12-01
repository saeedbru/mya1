import { Request, Response, NextFunction } from 'express';

/**
 * Response Transformer Middleware
 * Handles backward compatibility transformations between old and new API formats
 */

// Field name mappings for backward compatibility
const FIELD_MAPPINGS: Record<string, Record<string, string>> = {
  projects: {
    title: 'projectname',
    cover_image_url: 'coverImage',
    creator_id: 'creatorId',
    creator_email: 'creatorEmail'
  },
  activities: {
    project_id: 'projectId',
    creator_id: 'creatorId',
    creator_email: 'creatorEmail'
  },
  resources: {
    title: 'resourcename',
    creator_id: 'creatorId',
    creator_email: 'creatorEmail'
  },
  users: {
    avatar_url: 'avatar',
    password_hash: 'passwordHash',
    cover_image_url: 'coverImageUrl'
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
    if (direction === 'newToOld') {
      // new field name -> old field name
      const oldKey = mappings[key] || key;
      transformed[oldKey] = typeof value === 'object' ? transformFields(value, entityType, direction) : value;
    } else {
      // old field name -> new field name
      const newKey = Object.entries(mappings).find(([_, v]) => v === key)?.[0] || key;
      transformed[newKey] = typeof value === 'object' ? transformFields(value, entityType, direction) : value;
    }
  }

  return transformed;
}

/**
 * Transform array-based relationships to relational format
 */
function transformRelationships(data: any, entityType: string): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(item => transformRelationships(item, entityType));
  }

  const transformed = { ...data };

  // For activities: combine coordinator and assignments
  if (entityType === 'activities') {
    if (transformed.assignments && Array.isArray(transformed.assignments)) {
      // Keep assignments as is for now - frontend expects array
    }
  }

  return transformed;
}

/**
 * Normalize token field names in response
 */
function normalizeTokenResponse(data: any): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const transformed = { ...data };

  // Add legacy 'token' field for backward compatibility
  if (transformed.access_token && !transformed.token) {
    transformed.token = transformed.access_token;
  }

  // Handle user object
  if (transformed.user) {
    transformed.user = normalizeTokenResponse(transformed.user);

    // Normalize role case (admin -> Admin for old frontend compatibility)
    if (transformed.user.role === 'admin') {
      transformed.user.role = 'Admin';
    } else if (transformed.user.role === 'user') {
      transformed.user.role = 'client'; // Map user to client for old system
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
 * Response transformer middleware
 */
export function responseTransformer(req: Request, res: Response, next: NextFunction): void {
  const originalJson = res.json;

  res.json = function (data: any) {
    let transformedData = data;

    // Determine if this is a legacy path request
    const isLegacyPath = req.path.startsWith('/projects') ||
                         req.path.startsWith('/activitys') ||
                         req.path.startsWith('/resources') ||
                         req.path.startsWith('/posts') ||
                         req.path.startsWith('/inbox') ||
                         req.path.startsWith('/users');

    if (isLegacyPath) {
      const entityType = getEntityTypeFromPath(req.path);

      // Transform field names (new -> old)
      if (entityType) {
        transformedData = transformFields(transformedData, entityType, 'newToOld');
      }

      // Transform relationships
      if (entityType) {
        transformedData = transformRelationships(transformedData, entityType);
      }
    }

    // Normalize token in auth responses
    if (req.path.includes('/auth/login') || req.path.includes('/auth/refresh')) {
      transformedData = normalizeTokenResponse(transformedData);
    }

    return originalJson.call(this, transformedData);
  };

  next();
}

export default responseTransformer;
