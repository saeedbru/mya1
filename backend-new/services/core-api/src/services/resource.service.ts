import { normalizeTeamMemberDetails } from '../utils/team-member.utils';
import { Pool } from 'pg';
import path from 'path';
import fs from 'fs/promises';
import { Resource, CreateResourceData, UpdateResourceData, ResourceFilters, ResourceTransaction, ResourceTransactionFilters, CreateResourceListingData, UpdateResourceListingData, CreateResourceTransactionData, UpdateResourceTransactionData, ResourceUser } from '../types/resource.types';
import SmartPostService from './smart-post.service';
import inboxService from '@shared/services/inbox.service';
import { getDatabase } from '@shared/database/connection';
import { normalizeMaskingState, getUserDisplayName } from '@shared/services/masking.service';
import permissionService from '@shared/services/permission.service';
import crypto from 'crypto';
import { i18nService, Locale } from '@shared/i18n/i18n.service';
import { ActivityDocumentData } from '../types/activity.types';

const UPLOADS_ROOT = path.resolve(process.cwd(), '../../uploads');

type ResourceRecord = Record<string, unknown> & {
  documents?: unknown;
  images?: unknown;
  image_album?: unknown;
  users?: unknown;
  assignment?: { masking?: string; [key: string]: unknown } | null;
  listing_status?: string;
};

class ResourceService {
  private db: Pool;
  private smartPostService: SmartPostService;

  private normalizeResourceRecord(resource: ResourceRecord | Resource): Resource {
    if (!resource || typeof resource !== 'object') return resource as unknown as Resource;

    const normalized = { ...resource };

    if (typeof normalized.documents === 'string') {
      try {
        normalized.documents = JSON.parse(normalized.documents);
      } catch {
        normalized.documents = [];
      }
    }

    if (typeof normalized.images === 'string') {
      try {
        normalized.images = JSON.parse(normalized.images);
      } catch {
        normalized.images = [];
      }
    }

    if (typeof normalized.image_album === 'string') {
      try {
        normalized.image_album = JSON.parse(normalized.image_album);
      } catch {
        normalized.image_album = [];
      }
    }

    if (Array.isArray(normalized.image_album)) {
      normalized.image_album = normalized.image_album
        .map((item: string | { url?: string; file_url?: string; src?: string }) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') return item.url || item.file_url || item.src || String(item);
          return item;
        })
        .filter((item: string | { url?: string; file_url?: string; src?: string }) => {
          if (typeof item !== 'string') return false;
          const trimmed = item.trim();
          if (!trimmed) return false;
          if (trimmed === '[object Object]') return false;
          return true;
        });
    }

    if (typeof normalized.users === 'string') {
      try {
        normalized.users = JSON.parse(normalized.users);
      } catch {
        normalized.users = [];
      }
    }

    if (Array.isArray(normalized.users)) {
      normalized.users = normalized.users.map((user: ResourceUser) => {
        if (!user || typeof user !== 'object') return user;
        const updated = { ...user };
        if (updated.assignment && typeof updated.assignment === 'object') {
          updated.assignment = {
            ...updated.assignment,
            masking: normalizeMaskingState(updated.assignment.masking),
          };
        }
        return updated;
      });
    }

    if (normalized.assignment && typeof normalized.assignment === 'object') {
      normalized.assignment = {
        ...normalized.assignment,
        masking: normalizeMaskingState(normalized.assignment.masking),
      };
    }

    if (normalized.listing_status === 'listed') {
      normalized.listing_status = 'for_sale';
    } else if (normalized.listing_status === 'not_listed' || normalized.listing_status === 'reserved' || normalized.listing_status === 'sold') {
      normalized.listing_status = 'not_for_sale';
    }

    return normalized as unknown as Resource;
  }

  constructor(db: Pool) {
    this.db = db;
    this.smartPostService = new SmartPostService();
  }

  async getAll(filters: ResourceFilters = {}, viewerOrId?: string | { userId?: string; id?: string; email?: string; role?: string }): Promise<Resource[]> {
    const viewerId = typeof viewerOrId === 'string' ? viewerOrId : (viewerOrId?.userId || viewerOrId?.id);
    const viewer = typeof viewerOrId === 'object' && viewerOrId ? viewerOrId : (viewerId ? { userId: viewerId } : undefined);
    const {
      type,
      visibility,
      status,
      project_id,
      activity_id,
      creator_id,
      search,
      editableOnly
    } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (project_id) {
      conditions.push(`project_id = $${paramIndex}`);
      params.push(project_id);
      paramIndex++;
    }

    if (activity_id) {
      conditions.push(`activity_id = $${paramIndex}`);
      params.push(activity_id);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (!status && !creator_id) {
      if (viewerId) {
        conditions.push(`(status != $${paramIndex} OR creator_id = $${paramIndex + 1})`);
        params.push('draft', viewerId);
        paramIndex += 2;
      } else {
        conditions.push(`status != $${paramIndex}`);
        params.push('draft');
        paramIndex++;
      }
    }

    conditions.push(`deleted_at IS NULL`);

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // If editableOnly is requested, fetch more records to account for filtering
    const fetchLimit = editableOnly ? limit * 3 : limit;

    const query = `
      SELECT * FROM resources
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(fetchLimit, offset);

    const result = await this.db.query(query, params);
    let resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    if (editableOnly && viewer) {
      resources = resources.filter((resource) => {
        const raw = resource as unknown as Record<string, unknown>;
        const meta = raw.metadata && typeof raw.metadata === 'object' ? (raw.metadata as Record<string, unknown>) : {};
        const candidate = {
          ...resource,
          acl: (raw.acl as unknown) || meta.acl,
          assignments: (raw.assignments as unknown) || meta.assignments,
        };
        return permissionService.canEditResource(viewer, candidate);
      });
      resources = resources.slice(0, limit);
    }

    // Enrich all resources with interactions
    const enrichedResources = await Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );

    return enrichedResources;
  }

  private mergeDocumentLists(
    jsonbDocs: Record<string, unknown>[],
    tableDocs: Record<string, unknown>[]
  ): Record<string, unknown>[] {
    const getFileUrl = (doc: Record<string, unknown>): string =>
      String(doc?.file_url || doc?.file || doc?.url || '');

    const merged: Record<string, unknown>[] = [...jsonbDocs];
    for (const doc of tableDocs) {
      const id = String(doc?.id || '');
      const fileUrl = getFileUrl(doc);
      const index = merged.findIndex((existing) =>
        (id && String(existing?.id || '') === id) ||
        (fileUrl && getFileUrl(existing) === fileUrl)
      );
      if (index >= 0) {
        merged[index] = { ...merged[index], ...doc };
      } else {
        merged.push(doc);
      }
    }
    return merged;
  }

  async getById(id: string): Promise<Resource | null> {
    const result = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (!result.rows[0]) return null;
    const resource = this.normalizeResourceRecord(result.rows[0]);

    try {
      const tableDocs = await this.db.query(
        'SELECT * FROM documents WHERE resource_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
        [id]
      );
      if (tableDocs.rows.length > 0) {
        const jsonbDocs = Array.isArray(resource.documents) ? resource.documents : [];
        resource.documents = this.mergeDocumentLists(jsonbDocs, tableDocs.rows);
      }
    } catch {
      /* ignore document merge errors */
    }

    // Enrich with interactions
    return await this.enrichWithInteractions(resource);
  }

  async syncPostMedia(resourceId: string): Promise<void> {
    const resource = await this.getById(resourceId);
    if (resource) {
      await this.smartPostService.syncExistingEntityPosts('resource', resourceId, resource);
    }
  }

  async create(data: CreateResourceData, creatorId: string, creatorEmail: string, _locale: Locale = 'en'): Promise<Resource> {
    void _locale;
    const {
      title,
      description,
      description_fa,
      type,
      visibility = 'public',
      file_url,
      external_url,
      project_id,
      activity_id,
      servicename,
      provider,
      images,
      users,
      acl,
      assignment,
      isDeliverable,
      offered_count = 1,
      sold_count = 0,
      available_count = 1
    } = data;

    const normalizedAcl = acl && typeof acl === 'object' ? acl : {};
    const normalizedAssignment = assignment && typeof assignment === 'object' ? assignment : { status: 'pending', masking: 'private' };
    const normalizedImages = Array.isArray(images) ? images : [];
    let normalizedUsers = Array.isArray(users) ? users : [];

    let creatorUser: Record<string, unknown> | null = null;
    if (creatorId) {
      try {
        const creatorResult = await this.db.query(
          'SELECT id, name, display_name, username, email FROM users WHERE id = $1 AND deleted_at IS NULL',
          [creatorId]
        );
        creatorUser = (creatorResult.rows[0] as Record<string, unknown>) || null;
      } catch {
        creatorUser = null;
      }
    }
    const creatorDisplayName = creatorUser ? getUserDisplayName(creatorUser, creatorEmail) : creatorEmail;
    const creatorUsername = String(creatorUser?.username || creatorUser?.email || creatorEmail);

    // Auto-add creator as provider if no provider specified
    const hasProvider = normalizedUsers.some((u) => String(u.role || '').toLowerCase() === 'provider');
    if (!hasProvider && !provider && creatorId) {
      normalizedUsers = [
        ...normalizedUsers,
        {
          id: crypto.randomUUID(),
          userId: creatorId,
          role: 'provider',
          name: creatorDisplayName,
          username: creatorUsername,
          email: creatorEmail,
          category: 'team',
          displayRole: 'provider',
          addedAt: new Date().toISOString(),
          assignment: {
            masking: 'public',
            updatedAt: new Date().toISOString()
          }
        }
      ];
    } else if (provider && !normalizedUsers.some((u) => String(u.role || '').toLowerCase() === 'provider')) {
      try {
        const emailResult = await this.db.query('SELECT id, name, display_name, username, email FROM users WHERE email = $1 AND deleted_at IS NULL', [provider]);
        const usernameResult = emailResult.rows.length === 0 ? await this.db.query('SELECT id, name, display_name, username, email FROM users WHERE username = $1 AND deleted_at IS NULL', [provider]) : { rows: [] as Record<string, unknown>[] };
        const providerUser = emailResult.rows[0] || usernameResult.rows[0];

        if (providerUser) {
          normalizedUsers = [
            ...normalizedUsers,
            {
              id: crypto.randomUUID(),
              userId: providerUser.id,
              role: 'provider',
              name: getUserDisplayName(providerUser, ''),
              username: providerUser.username || providerUser.email,
              email: providerUser.email,
              category: 'team',
              displayRole: 'provider',
              addedAt: new Date().toISOString(),
              assignment: {
                masking: String(providerUser.id) === String(creatorId) ? 'public' : 'private',
                updatedAt: new Date().toISOString()
              }
            }
          ];
        }
      } catch (err) {
        console.error('Failed to lookup provider user during resource creation:', err);
      }
    }

    // Ensure the creator is always present in the team tab as a supplier/provider
    if (creatorId && !normalizedUsers.some((u) => String(u.userId || u.id || '') === String(creatorId))) {
      normalizedUsers = [
        ...normalizedUsers,
        {
          id: crypto.randomUUID(),
          userId: creatorId,
          role: 'provider',
          name: creatorDisplayName,
          username: creatorUsername,
          email: creatorEmail,
          category: 'team',
          displayRole: 'provider',
          addedAt: new Date().toISOString(),
          assignment: {
            masking: 'public',
            updatedAt: new Date().toISOString()
          }
        }
      ];
    }

    normalizedUsers = normalizedUsers.map((member) => {
      const targetUserId = String(member.userId || member.id || '');
      return {
        ...member,
        assignment: {
          ...member.assignment,
          targetUserId: member.assignment?.targetUserId || member.userId || member.id,
          masking: member.assignment?.masking || member.masking || (targetUserId === creatorId ? 'public' : 'private'),
        },
      };
    });

    const metadata: Record<string, unknown> = isDeliverable ? { isDeliverable: true } : {};

    const normalizedProjectId = project_id || null;
    const normalizedActivityId = activity_id || null;
    const normalizedFileUrl = file_url || null;
    const normalizedExternalUrl = external_url || null;
    let normalizedOfferedCount = Math.max(0, Number(offered_count));
    const normalizedSoldCount = Math.max(0, Number(sold_count));
    let normalizedAvailableCount = Math.max(0, Number(available_count));
    if (data.offered_count !== undefined && data.available_count === undefined) {
      normalizedAvailableCount = Math.max(0, normalizedOfferedCount - normalizedSoldCount);
    } else if (data.available_count !== undefined && data.offered_count === undefined) {
      normalizedOfferedCount = normalizedAvailableCount + normalizedSoldCount;
    } else {
      normalizedOfferedCount = normalizedAvailableCount + normalizedSoldCount;
    }

    const result = await this.db.query(
      `INSERT INTO resources (title, description, description_fa, type, visibility, status, creator_id, creator_email, file_url, external_url, project_id, activity_id, servicename, provider, metadata, image_album, images, users, acl, assignment, offered_count, sold_count, available_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
       RETURNING *`,
      [
        title,
        description,
        description_fa,
        type,
        visibility,
        'active',
        creatorId,
        creatorEmail,
        normalizedFileUrl,
        normalizedExternalUrl,
        normalizedProjectId,
        normalizedActivityId,
        servicename || null,
        provider || null,
        JSON.stringify(metadata),
        JSON.stringify(normalizedImages),
        JSON.stringify(normalizedImages),
        JSON.stringify(normalizedUsers),
        JSON.stringify(normalizedAcl),
        JSON.stringify(normalizedAssignment),
        normalizedOfferedCount,
        normalizedSoldCount,
        normalizedAvailableCount
      ]
    );

    const resource = this.normalizeResourceRecord(result.rows[0]);

    await this.smartPostService.upsertEntityPost({
      type: 'entity_created',
      entityData: resource
    });

    return await this.enrichWithInteractions(resource);
  }

  async update(id: string, data: UpdateResourceData): Promise<Resource | null> {
    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    const allowedFields = [
      'title', 'description', 'description_fa', 'type', 'visibility', 'status',
      'file_url', 'external_url', 'project_id', 'activity_id', 'cover_image_url'
    ];

    for (const field of allowedFields) {
      if (field in data) {
        const value = (data as Record<string, unknown>)[field];
        updates.push(`${field} = $${paramIndex}`);
        params.push(value || null);
        paramIndex++;
      }
    }

    if ('metadata' in data && data.metadata && typeof data.metadata === 'object') {
      const currentResourceResult = await this.db.query(
        'SELECT metadata FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );
      const currentMetadata = currentResourceResult.rows[0]?.metadata || {};
        const mergedMetadata = { ...currentMetadata, ...data.metadata };
      updates.push(`metadata = $${paramIndex}`);
      params.push(JSON.stringify(mergedMetadata));
      paramIndex++;
    } else if ('metadata' in data) {
      updates.push(`metadata = $${paramIndex}`);
      params.push(JSON.stringify(data.metadata || {}));
      paramIndex++;
    }

    if ('servicename' in data) {
      updates.push(`servicename = $${paramIndex}`);
      params.push(data.servicename || null);
      paramIndex++;
    }
    if ('provider' in data) {
      updates.push(`provider = $${paramIndex}`);
      params.push(data.provider || null);
      paramIndex++;
    }
    let mediaChanged = false;
    if ('image_album' in data) {
      const newAlbum = data.image_album || [];
      const currentResourceResult = await this.db.query(
        'SELECT image_album FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );
      const toUrl = (v: unknown): string => (typeof v === 'string' ? v : (v && typeof v === 'object' ? String((v as { url?: string }).url || '') : ''));
      const currentAlbum = (Array.isArray(currentResourceResult.rows[0]?.image_album) ? currentResourceResult.rows[0].image_album : []).map(toUrl).filter(Boolean) as string[];
      const newAlbumArr = (Array.isArray(newAlbum) ? newAlbum : []).map(toUrl).filter(Boolean) as string[];

      const removedUrls = currentAlbum.filter((url) => !newAlbumArr.includes(url));
      const addedUrls = newAlbumArr.filter((url) => !currentAlbum.includes(url));
      mediaChanged = removedUrls.length > 0 || addedUrls.length > 0;

      if (removedUrls.length > 0) {
        for (const url of removedUrls) {
          try {
            const mediaResult = await this.db.query(
              'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
              [url]
            );
            if (mediaResult.rows[0]?.file_path) {
              try {
                await fs.unlink(mediaResult.rows[0].file_path);
              } catch (err) {
                console.error('Failed to delete physical media file:', err);
              }
            }
            await this.db.query(
              'DELETE FROM media_files WHERE file_url = $1',
              [url]
            );
          } catch (err) {
            console.error('Failed to delete media file record:', err);
          }
        }
      }

      updates.push(`image_album = $${paramIndex}`);
      params.push(JSON.stringify(newAlbum));
      paramIndex++;
    }
    if ('documents' in data) {
      updates.push(`documents = $${paramIndex}`);
      params.push(JSON.stringify(data.documents || []));
      paramIndex++;
    }
    if ('images' in data) {
      updates.push(`images = $${paramIndex}`);
      params.push(JSON.stringify(data.images || []));
      paramIndex++;
    }
    if ('users' in data) {
      updates.push(`users = $${paramIndex}`);
      params.push(JSON.stringify(data.users || []));
      paramIndex++;
    }
    if ('acl' in data) {
      updates.push(`acl = $${paramIndex}`);
      params.push(JSON.stringify(data.acl || {}));
      paramIndex++;
    }
    if ('assignment' in data) {
      updates.push(`assignment = $${paramIndex}`);
      params.push(JSON.stringify(data.assignment || {}));
      paramIndex++;
    }

    let coverChanged = false;
    if ('cover_image_url' in data) {
      const newCover = data.cover_image_url || null;
      const existingCoverResult = await this.db.query(
        'SELECT cover_image_url FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );
      const existingCover = existingCoverResult.rows[0]?.cover_image_url || null;
      coverChanged = existingCover !== newCover;
      if (existingCover && existingCover !== newCover) {
        try {
          const mediaResult = await this.db.query(
            'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
            [existingCover]
          );
          let filePath = mediaResult.rows[0]?.file_path || null;
          if (!filePath) {
            const relativePath = existingCover.startsWith('/uploads/')
              ? existingCover.slice('/uploads/'.length)
              : existingCover.startsWith('/media/')
              ? existingCover.slice('/media/'.length)
              : existingCover;
            filePath = path.resolve(UPLOADS_ROOT, relativePath);
          }
          if (filePath) {
            try {
              await fs.unlink(filePath);
            } catch (err) {
              console.error('Failed to delete previous cover file:', err);
            }
          }
          await this.db.query(
            'DELETE FROM media_files WHERE file_url = $1',
            [existingCover]
          );
        } catch (err) {
          console.error('Failed to clear previous cover media record:', err);
        }
      }
    }

    if (updates.length === 0) {
      return this.getById(id);
    }

    params.push(id);

    // Check if listing_status is changing to 'for_sale' before the update
    const oldResource = await this.getById(id);
    const statusChangedToForSale = data.listing_status === 'for_sale' && oldResource?.listing_status !== 'for_sale';

    const query = `
      UPDATE resources
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING *
    `;

    const result = await this.db.query(query, params);
    if (!result.rows[0]) return null;
    const normalizedResource = this.normalizeResourceRecord(result.rows[0]);

    await this.smartPostService.syncExistingEntityPosts('resource', id, normalizedResource)
      .catch((error) => console.error('Failed to sync resource post data:', error));

    if (coverChanged && normalizedResource) {
      await this.smartPostService.upsertEntityPost({
        type: 'cover_changed',
        entityData: normalizedResource
      }).catch((error) => console.error('Failed to upsert resource cover post:', error));
    }

    if (mediaChanged && normalizedResource) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: normalizedResource
      }).catch((error) => console.error('Failed to upsert resource media post:', error));
    }

    if (statusChangedToForSale && normalizedResource) {
      await this.smartPostService.upsertEntityPost({
        type: 'resource_for_sale',
        entityData: normalizedResource
      });
    }

    return normalizedResource;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE resources SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    const deleted = !!result.rowCount && result.rowCount > 0;

    // Delete related inbox items
    if (deleted) {
      try {
        await inboxService.deleteResourceInboxItems(id);
      } catch (inboxError) {
        console.error('Failed to delete resource inbox items:', inboxError);
      }
      try {
        await this.smartPostService.deletePostsByEntity('resource', id);
      } catch (postError) {
        console.error('Failed to delete posts for deleted resource:', postError);
      }
    }

    return deleted;
  }

  async getByProjectId(projectId: string, isDeliverable?: boolean): Promise<Resource[]> {
    let query = 'SELECT * FROM resources WHERE project_id = $1 AND deleted_at IS NULL';
    const params: unknown[] = [projectId];

    if (isDeliverable !== undefined) {
      if (isDeliverable) {
        query += ` AND metadata->>'isDeliverable' = 'true'`;
      } else {
        query += ` AND (metadata->>'isDeliverable' IS NULL OR metadata->>'isDeliverable' = 'false')`;
      }
    }

    query += ' ORDER BY created_at DESC';
    const result = await this.db.query(query, params);
    return result.rows.map((row) => this.normalizeResourceRecord(row));
  }

  async getByActivityId(activityId: string, isDeliverable?: boolean): Promise<Resource[]> {
    let query = 'SELECT * FROM resources WHERE activity_id = $1 AND deleted_at IS NULL';
    const params: unknown[] = [activityId];

    if (isDeliverable !== undefined) {
      if (isDeliverable) {
        query += ` AND metadata->>'isDeliverable' = 'true'`;
      } else {
        query += ` AND (metadata->>'isDeliverable' IS NULL OR metadata->>'isDeliverable' = 'false')`;
      }
    }

    query += ' ORDER BY created_at DESC';

    const result = await this.db.query(query, params);

    return result.rows.map((row) => this.normalizeResourceRecord(row));
  }

  async updateVisibility(id: string, visibility: 'public' | 'private' | 'hidden'): Promise<Resource | null> {
    const result = await this.db.query(
      'UPDATE resources SET visibility = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [visibility, id]
    );

    if (!result.rows[0]) return null;
    return this.normalizeResourceRecord(result.rows[0]);
  }

  async updateStatus(id: string, status: 'draft' | 'active' | 'completed' | 'archived'): Promise<Resource | null> {
    const result = await this.db.query(
      'UPDATE resources SET status = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [status, id]
    );

    if (!result.rows[0]) return null;
    return this.normalizeResourceRecord(result.rows[0]);
  }

  async count(filters: ResourceFilters = {}, viewerId?: string): Promise<number> {
    const { type, visibility, status, project_id, activity_id, creator_id, search } = filters;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (project_id) {
      conditions.push(`project_id = $${paramIndex}`);
      params.push(project_id);
      paramIndex++;
    }

    if (activity_id) {
      conditions.push(`activity_id = $${paramIndex}`);
      params.push(activity_id);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (!status && !creator_id) {
      if (viewerId) {
        conditions.push(`(status != $${paramIndex} OR creator_id = $${paramIndex + 1})`);
        params.push('draft', viewerId);
        paramIndex += 2;
      } else {
        conditions.push(`status != $${paramIndex}`);
        params.push('draft');
        paramIndex++;
      }
    }

    conditions.push(`deleted_at IS NULL`);

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `SELECT COUNT(*) as count FROM resources ${whereClause}`;
    const result = await this.db.query(query, params);

    return parseInt(result.rows[0].count, 10);
  }

  async addDocument(resourceId: string, document: ActivityDocumentData) {
    const docId = document?.id || crypto.randomUUID();
    const fileUrl = document?.file || document?.file_url || document?.url || null;
    const title = document?.title || document?.name || 'Untitled';
    const fileName = document?.fileName || document?.file_name || (fileUrl ? fileUrl.split('/').pop() : null) || document?.original_name || null;
    const mimeType = document?.mimeType || document?.mime_type || null;
    const fileSize = document?.fileSize || document?.file_size || null;
    const description = document?.description || null;
    const visibility = document?.visibility || 'public';

    try {
      await this.db.query(
        `INSERT INTO documents (id, file_url, title, visibility, viewers, uploaded_by, project_id, activity_id, resource_id, file_name, mime_type, file_size, description, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
         ON CONFLICT (id) DO NOTHING`,
        [docId, fileUrl, title, visibility, [], document?.uploadedBy || null, null, null, resourceId, fileName, mimeType, fileSize, description]
      );
    } catch (err) {
      console.error('Failed to insert document into documents table:', err);
    }

    const normalizedDocument = {
      id: docId,
      title,
      file: fileUrl,
      file_url: fileUrl,
      url: fileUrl,
      name: title,
      mimeType,
      mime_type: mimeType,
      fileSize,
      file_size: fileSize,
      description,
      visibility,
      uploadedAt: document?.uploadedAt || new Date().toISOString(),
      uploaded_by: document?.uploadedBy || null
    };

    const result = await this.db.query(
      'UPDATE resources SET documents = COALESCE(documents, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING documents',
      [[], JSON.stringify(normalizedDocument), resourceId]
    );
    return result.rows[0]?.documents || [];
  }

  async removeDocument(resourceId: string, docId: string) {
    let fileUrl: string | null = null;

    try {
      const docResult = await this.db.query(
        `SELECT file_url FROM documents WHERE resource_id = $1 AND (id = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL`,
        [resourceId, docId]
      );
      const row = docResult.rows[0];
      if (row?.file_url) {
        fileUrl = row.file_url;
      }
    } catch (err) {
      console.error('Failed to look up document for deletion:', err);
    }

    if (!fileUrl) {
      try {
        const resourceResult = await this.db.query(
          'SELECT documents FROM resources WHERE id = $1 AND deleted_at IS NULL',
          [resourceId]
        );
        const docs = resourceResult.rows[0]?.documents;
        if (Array.isArray(docs)) {
          const match = docs.find(
            (d) => String(d?.id || d?.file || '') === String(docId) || String(d?.file || '') === String(docId)
          );
          if (match?.file || match?.file_url) {
            fileUrl = match.file || match.file_url;
          }
        }
      } catch (err) {
        console.error('Failed to look up document file URL from resource JSONB:', err);
      }
    }

    if (fileUrl) {
      try {
        const uploadsRoot = path.resolve(process.cwd(), '../../uploads');
        const relativePath = fileUrl.replace(/^\/+/, '');
        const absolutePath = path.join(uploadsRoot, relativePath);
        await fs.unlink(absolutePath).catch(() => {});
      } catch (err) {
        console.error('Failed to delete physical document file:', err);
      }
    }

    try {
      await this.db.query(
        `UPDATE documents SET deleted_at = NOW() WHERE resource_id = $1 AND (id = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL`,
        [resourceId, docId]
      );
    } catch (err) {
      console.error('Failed to soft-delete document from documents table:', err);
    }

    const result = await this.db.query(
      `UPDATE resources SET documents = (SELECT jsonb_agg(d) FROM jsonb_array_elements(COALESCE(documents, $1::jsonb)) d
        WHERE COALESCE(d->>'id', d->>'file', d::text) <> $2
          AND ($4::text IS NULL OR COALESCE(d->>'file', d->>'file_url', d->>'url', '') <> $4)
          AND ($4::text IS NULL OR COALESCE(d->>'id', '') <> $4)),
        updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING documents`,
      ['[]', docId, resourceId, fileUrl]
    );
    return result.rows[0]?.documents || [];
  }

  /**
   * Upload documents to a resource
   */
  async uploadDocuments(resourceId: string, files: Array<{ file: Buffer; originalName: string; mimeType: string; title?: string }>, uploadedBy: string) {
    try {
      const resourceResult = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!resourceResult.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = resourceResult.rows[0];
      const currentDocuments = this.normalizeResourceRecord(resource).documents || [];

      const newDocuments = [];

      for (const fileData of files) {
        try {
          const ext = path.extname(fileData.originalName);
          const randomName = crypto.randomBytes(16).toString('hex');
          const document = {
            id: crypto.randomUUID(),
            file: `/uploads/resources/${resourceId}/documents/doc-${randomName}${ext}`,
            title: fileData.title || fileData.originalName,
            originalName: fileData.originalName,
            uploadedAt: new Date().toISOString(),
            uploadedBy,
            fileSize: fileData.file.length,
            mimeType: fileData.mimeType
          };

          newDocuments.push(document);
        } catch (uploadError) {
          console.error('Failed to process document:', uploadError);
        }
      }

      const updatedDocuments = [...currentDocuments, ...newDocuments];

      const result = await this.db.query(
        'UPDATE resources SET documents = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING documents',
        [JSON.stringify(updatedDocuments), resourceId]
      );

      return result.rows[0]?.documents || updatedDocuments;
    } catch (error) {
      console.error('Failed to upload documents to resource:', error);
      throw error;
    }
  }

  async addImage(resourceId: string, filename: string) {
    const result = await this.db.query(
      'UPDATE resources SET images = COALESCE(images, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING images',
      [[], JSON.stringify([filename]), resourceId]
    );
    return result.rows[0]?.images || [];
  }

  async removeImage(resourceId: string, filename: string) {
    const result = await this.db.query(
      `UPDATE resources SET images = (SELECT jsonb_agg(d) FROM jsonb_array_elements(COALESCE(images, $1::jsonb)) d WHERE d #>> '{}' <> $2), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING images`,
      [[], filename, resourceId]
    );

    try {
      const mediaResult = await this.db.query(
        'SELECT file_path FROM media_files WHERE file_name = $1 AND deleted_at IS NULL',
        [filename]
      );

      if (mediaResult.rows[0]?.file_path) {
        try {
          await fs.unlink(mediaResult.rows[0].file_path);
        } catch (err) {
          console.error('Failed to delete physical image file:', err);
        }
      }

      await this.db.query(
        'DELETE FROM media_files WHERE file_name = $1',
        [filename]
      );
    } catch (err) {
      console.error('Failed to delete image file record:', err);
    }

    return result.rows[0]?.images || [];
  }

  async addAlbumImage(resourceId: string, imageUrl: string) {
    const result = await this.db.query(
      'UPDATE resources SET image_album = COALESCE(image_album, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING image_album',
      [[], JSON.stringify([imageUrl]), resourceId]
    );

    const resource = await this.getById(resourceId);
    if (resource) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: resource
      });
    }

    return result.rows[0]?.image_album || [];
  }

  async removeAlbumImage(resourceId: string, imageUrl: string) {
    const decodedUrl = decodeURIComponent(imageUrl);
    const result = await this.db.query(
      `UPDATE resources SET image_album = (
         SELECT jsonb_agg(d) FROM jsonb_array_elements(COALESCE(image_album, $1::jsonb)) d
         WHERE COALESCE(d->>'url', d #>> '{}') <> $2
       ), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING image_album`,
      ['[]', decodedUrl, resourceId]
    );

    try {
      const mediaResult = await this.db.query(
        'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
        [decodedUrl]
      );

      let filePath = mediaResult.rows[0]?.file_path || null;
      if (!filePath) {
        const relativePath = decodedUrl.startsWith('/uploads/')
          ? decodedUrl.slice('/uploads/'.length)
          : decodedUrl.startsWith('/media/')
          ? decodedUrl.slice('/media/'.length)
          : decodedUrl;
        filePath = path.resolve(UPLOADS_ROOT, relativePath);
      }

      if (filePath) {
        try {
          await fs.unlink(filePath);
        } catch (err) {
          console.error('Failed to delete physical media file:', err);
        }
      }

      await this.db.query(
        'DELETE FROM media_files WHERE file_url = $1',
        [decodedUrl]
      );
    } catch (err) {
      console.error('Failed to delete media file record:', err);
    }

    const resource = await this.getById(resourceId);
    if (resource) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: resource
      });
    }

    return result.rows[0]?.image_album || [];
  }

  /**
   * Upload images to a resource
   */
  async uploadImages(resourceId: string, files: Array<{ file: Buffer; originalName: string; mimeType: string }>, uploadedBy: string) {
    try {
      const resourceResult = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!resourceResult.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = resourceResult.rows[0];
      const currentImages = this.normalizeResourceRecord(resource).images || [];

      const newImages = [];

      for (const fileData of files) {
        try {
          const ext = path.extname(fileData.originalName);
          const randomName = crypto.randomBytes(16).toString('hex');
          const image = {
            id: crypto.randomUUID(),
            url: `/uploads/resources/${resourceId}/album/${randomName}${ext}`,
            originalName: fileData.originalName,
            uploadedAt: new Date().toISOString(),
            uploadedBy,
            fileSize: fileData.file.length,
            mimeType: fileData.mimeType
          };

          newImages.push(image);
        } catch (uploadError) {
          console.error('Failed to process image:', uploadError);
        }
      }

      const updatedImages = [...currentImages, ...newImages];

      const result = await this.db.query(
        'UPDATE resources SET images = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING images',
        [JSON.stringify(updatedImages), resourceId]
      );

      const updatedResource = await this.getById(resourceId);
      if (updatedResource && newImages.length > 0) {
        await this.smartPostService.upsertEntityPost({
          type: 'media_changed',
          entityData: updatedResource
        }).catch((error) => console.error('Failed to upsert resource media post:', error));
      }

      return result.rows[0]?.images || updatedImages;
    } catch (error) {
      console.error('Failed to upload images to resource:', error);
      throw error;
    }
  }

  /**
   * Update cover image for a resource
   */
  async updateCoverImage(resourceId: string, fileUrl: string, originalName: string, mimeType: string, uploadedBy: string, filePath?: string, fileSize?: number) {
    try {
      const resourceResult = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!resourceResult.rows[0]) {
        throw new Error('Resource not found');
      }

      const oldCoverUrl = resourceResult.rows[0]?.cover_image_url || null;

      const result = await this.db.query(
        'UPDATE resources SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING cover_image_url',
        [fileUrl, resourceId]
      );

      if (oldCoverUrl && oldCoverUrl !== fileUrl) {
        try {
          const mediaResult = await this.db.query(
            'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
            [oldCoverUrl]
          );
          const relativePath = oldCoverUrl.startsWith('/uploads/')
            ? oldCoverUrl.slice('/uploads/'.length)
            : oldCoverUrl.startsWith('/media/')
            ? oldCoverUrl.slice('/media/'.length)
            : oldCoverUrl;
          const targetPath = mediaResult.rows[0]?.file_path || path.resolve(UPLOADS_ROOT, relativePath);
          try {
            await fs.unlink(targetPath);
          } catch (err) {
            console.error('Failed to delete physical old cover file:', err);
          }
          try {
          await this.db.query(
            'DELETE FROM media_files WHERE file_url = $1',
            [oldCoverUrl]
          );
          } catch (err) {
            console.error('Failed to soft-delete old cover media record:', err);
          }
        } catch (err) {
          console.error('Failed to cleanup old cover:', err);
        }
      }

      if (filePath && originalName) {
        try {
          await this.db.query(
            `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, resource_id, is_public)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
              originalName,
              path.basename(filePath),
              mimeType,
              fileSize || 0,
              'image',
              'local',
              filePath,
              fileUrl,
              uploadedBy,
              resourceId,
              true,
            ]
          );
        } catch (err) {
          console.error('Failed to insert cover into media_files:', err);
        }
      }

      const resource = await this.getById(resourceId);
      if (resource) {
        await this.smartPostService.upsertEntityPost({
          type: 'cover_changed',
          entityData: resource
        });
      }

      return result.rows[0]?.cover_image_url || fileUrl;
    } catch (error) {
      console.error('Failed to update cover image:', error);
      throw error;
    }
  }

  /**
   * Remove cover image from a resource
   */
  async removeCoverImage(resourceId: string) {
    try {
      const resourceResult = await this.db.query(
        'SELECT cover_image_url FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      const coverUrl = resourceResult.rows[0]?.cover_image_url;

      const result = await this.db.query(
        'UPDATE resources SET cover_image_url = NULL, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING cover_image_url',
        [resourceId]
      );

      if (coverUrl) {
        try {
          const mediaResult = await this.db.query(
            'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
            [coverUrl]
          );

          let filePath = mediaResult.rows[0]?.file_path || null;
          if (!filePath) {
            const relativePath = coverUrl.startsWith('/uploads/')
              ? coverUrl.slice('/uploads/'.length)
              : coverUrl.startsWith('/media/')
              ? coverUrl.slice('/media/'.length)
              : coverUrl;
            filePath = path.resolve(UPLOADS_ROOT, relativePath);
          }

          if (filePath) {
            try {
              await fs.unlink(filePath);
            } catch (err) {
              console.error('Failed to delete physical cover file:', err);
            }
          }

          await this.db.query(
            'DELETE FROM media_files WHERE file_url = $1',
            [coverUrl]
          );
        } catch (err) {
          console.error('Failed to delete media file record:', err);
        }
      }

      const updatedResource = await this.getById(resourceId);
      if (updatedResource) {
        await this.smartPostService.upsertEntityPost({
          type: 'cover_changed',
          entityData: updatedResource
        });
      }

      return result.rows[0]?.cover_image_url;
    } catch (error) {
      console.error('Failed to remove cover image:', error);
      throw error;
    }
  }

  async addUser(resourceId: string, userId: string) {
    const result = await this.db.query(
      'UPDATE resources SET users = COALESCE(users, $1::jsonb) || $2::jsonb, updated_at = NOW() WHERE id = $3 AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(users) d WHERE d->>\'userId\' = $4) AND deleted_at IS NULL RETURNING users',
      [[], { userId, role: 'viewer', username: '', email: '', addedAt: new Date().toISOString() }, resourceId, userId]
    );
    return result.rows[0]?.users || [];
  }

  async addResourceUser(resourceId: string, userId: string, role: string, userEmail: string, userName: string, fromUserId: string | null = null, defaultMasking: string = 'private', locale: Locale = 'en', category?: string, displayRole?: string, roleStartDate?: string | null, roleEndDate?: string | null, description?: string | null) {
    try {
      const result = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!result.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = result.rows[0];
      const currentUsers: ResourceUser[] = this.normalizeResourceRecord(resource).users || [];

      const normalizedRole = String(role || '').toLowerCase();
      const existingUserSameRole = currentUsers.find((u) => u.userId === userId && String(u.role || '').toLowerCase() === normalizedRole);
      if (existingUserSameRole) {
        throw new Error('User already has this role in resource');
      }

      if (normalizedRole === 'provider') {
        const existingProvider = currentUsers.find((u) => String(u.role || '').toLowerCase() === 'provider');
        if (existingProvider && String(existingProvider.userId || '') !== String(userId)) {
          throw new Error('Resource already has a provider. Use transfer to change provider.');
        }
      }

      const newUser = {
        id: crypto.randomUUID(),
        userId,
        role,
        name: userName,
        username: userName,
        email: userEmail,
        category: category || 'team',
        displayRole: displayRole || role,
        ...normalizeTeamMemberDetails({ roleStartDate, roleEndDate, description }),
        addedAt: new Date().toISOString(),
        assignment: {
          masking: normalizeMaskingState(defaultMasking),
          updatedAt: new Date().toISOString()
        }
      };

      let updatedUsers = [...currentUsers];
      if (normalizedRole === 'provider') {
        updatedUsers = currentUsers.filter((u) => String(u.role || '').toLowerCase() !== 'provider');
      }
      updatedUsers.push(newUser);

      const updateResult = await this.db.query(
        'UPDATE resources SET users = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING users',
        [JSON.stringify(updatedUsers), resourceId]
      );

      const fromUserName = await this.getUserDisplayName(fromUserId, locale);
      await inboxService.createResourceAssignmentNotification(
        resourceId,
        resource.title,
        userId,
        userEmail,
        fromUserId,
        null,
        fromUserName,
        role,
        locale
      );

      return updateResult.rows[0]?.users || updatedUsers;
    } catch (error) {
      console.error('Failed to add user to resource:', error);
      throw error;
    }
  }

  async removeResourceUser(resourceId: string, userIdOrAssignmentId: string) {
    try {
      const result = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!result.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = result.rows[0];
      const currentUsers: ResourceUser[] = this.normalizeResourceRecord(resource).users || [];

      const target = String(userIdOrAssignmentId || '');
      let removeIndex = currentUsers.findIndex((u) => u?.id && String(u.id) === target);
      if (removeIndex === -1) {
        removeIndex = currentUsers.findIndex((u) => u?.userId && String(u.userId) === target);
      }
      if (removeIndex === -1) {
        throw new Error('User not found in resource');
      }
      const userToRemove = currentUsers[removeIndex];

      if (userToRemove.role === 'provider') {
        const providerCount = currentUsers.filter((u) => u.role === 'provider').length;
        if (providerCount <= 1) {
          throw new Error('Cannot remove the only provider. Assign provider role to another user first.');
        }
      }

      const updatedUsers = currentUsers.filter((_: unknown, index: number) => index !== removeIndex);

      const updateResult = await this.db.query(
        'UPDATE resources SET users = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING users',
        [JSON.stringify(updatedUsers), resourceId]
      );

      return updateResult.rows[0]?.users || updatedUsers;
    } catch (error) {
      console.error('Failed to remove user from resource:', error);
      throw error;
    }
  }

  async transferResourceProvider(resourceId: string, newProviderId: string, currentProviderId: string, assignedByUserId?: string) {
    const result = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!result.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = result.rows[0];
    const currentUsers: ResourceUser[] = this.normalizeResourceRecord(resource).users || [];
    const currentProvider = currentUsers.find((u) => String(u.role || '').toLowerCase() === 'provider');

    if (!currentProvider) {
      throw new Error('Resource has no provider');
    }

    if (String(currentProvider.userId || '') !== String(currentProviderId)) {
      throw new Error('Only the current provider can transfer provider role');
    }

    const updatedUsers = currentUsers.map((u) => {
      if (String(u.role || '').toLowerCase() === 'provider') {
        return {
          ...u,
          userId: newProviderId,
          assignment: {
            ...u.assignment,
            targetUserId: newProviderId,
            masking: String(newProviderId) === String(currentProviderId)
              ? u.assignment?.masking || 'public'
              : String(newProviderId) === String(assignedByUserId || '') ? 'public' : 'private',
          },
          updatedAt: new Date().toISOString(),
        };
      }
      return u;
    });

    await this.db.query(
      'UPDATE resources SET users = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING users',
      [JSON.stringify(updatedUsers), resourceId]
    );

    return this.getById(resourceId);
  }

  /**
   * Update resource assignment masking and sync with inbox
   */
  async updateResourceAssignmentMasking(resourceId: string, targetUserId: string, newMasking: string, role: string | null = null) {
    try {
      const normalizedMasking = normalizeMaskingState(newMasking);
      const result = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!result.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = result.rows[0];
      const currentUsers: ResourceUser[] = this.normalizeResourceRecord(resource).users || [];

      const target = String(targetUserId || '');
      const roleMatches = (user: ResourceUser) =>
        !role || String(user.role || '').toLowerCase() === String(role).toLowerCase();
      let matchIndex = currentUsers.findIndex(
        (user) => user?.id && String(user.id) === target && roleMatches(user)
      );
      if (matchIndex === -1) {
        matchIndex = currentUsers.findIndex(
          (user) => user?.userId && String(user.userId) === target && roleMatches(user)
        );
      }
      if (matchIndex === -1) {
        throw new Error('User not found in resource');
      }

      const updatedUsers = currentUsers.map((user: ResourceUser, index: number) =>
        index === matchIndex
          ? {
              ...user,
              assignment: {
                ...user.assignment,
                masking: normalizedMasking,
                updatedAt: new Date().toISOString()
              }
            }
          : user
      );

      await this.db.query(
        'UPDATE resources SET users = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify(updatedUsers), resourceId]
      );

      const matchedUser = currentUsers[matchIndex];
      await inboxService.updateResourceAssignmentMasking(resourceId, matchedUser.userId as string, newMasking, matchedUser.role || role);

      return updatedUsers;
    } catch (error) {
      console.error('Failed to update resource assignment masking:', error);
      throw error;
    }
  }

  async updateResourceTeamMember(resourceId: string, userId: string, data: { role?: string; name?: string; email?: string }) {
    try {
      const result = await this.db.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
        [resourceId]
      );

      if (!result.rows[0]) {
        throw new Error('Resource not found');
      }

      const resource = result.rows[0];
      const currentUsers: ResourceUser[] = this.normalizeResourceRecord(resource).users || [];

      const memberIndex = currentUsers.findIndex((u) => String(u.userId) === String(userId));
      if (memberIndex < 0) {
        throw new Error('Team member not found');
      }

      const normalizedRole = String(data?.role || '').toLowerCase();
      if (normalizedRole === 'provider') {
        const existingProvider = currentUsers.find((u) => String(u.role || '').toLowerCase() === 'provider');
        if (existingProvider && String(existingProvider.userId || '') !== String(userId)) {
          throw new Error('Resource already has a provider. Use transfer to change provider.');
        }
      }

      const updatedUsers = [...currentUsers];
      updatedUsers[memberIndex] = {
        ...updatedUsers[memberIndex],
        ...(data.role ? { role: data.role } : {}),
        ...(data.name ? { username: data.name } : {}),
        ...(data.email ? { email: data.email } : {}),
      };

      await this.db.query(
        'UPDATE resources SET users = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify(updatedUsers), resourceId]
      );

      return updatedUsers[memberIndex];
    } catch (error) {
      console.error('Failed to update resource team member:', error);
      throw error;
    }
  }

  /**
   * Enrich resource with interactions (likes, comments)
   */
  private async enrichWithInteractions(resource: Resource) {
    if (!resource || !resource.id) return resource;

    try {
      const db = getDatabase();

      // Get likes count and liked by users
      const likesResult = await db.query(
        `SELECT COUNT(*) as count, array_agg(user_email) as liked_by 
         FROM likes 
         WHERE entity_type = 'resource' AND entity_id = $1`,
        [resource.id]
      );

      const likesCount = parseInt(likesResult.rows[0]?.count || '0', 10);
      const likedBy = (likesResult.rows[0]?.liked_by || []).filter(Boolean);

      // Get comments count
      const commentsResult = await db.query(
        `SELECT COUNT(*) as count FROM comments WHERE entity_type = 'resource' AND entity_id = $1`,
        [resource.id]
      );

      const commentsCount = parseInt(commentsResult.rows[0]?.count || '0', 10);

      return {
        ...resource,
        likes: likesCount,
        likedBy,
        commentsCount,
        views: resource.views ?? 0,
      };
    } catch (error) {
      console.error('Failed to enrich resource with interactions:', error);
      return resource;
    }
  }

  async getFeed(filters: ResourceFilters = {}): Promise<Resource[]> {
    const {
      type,
      visibility = 'public',
      status,
      search
    } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [`visibility = $1`, `deleted_at IS NULL`];
    const params: unknown[] = [visibility];
    let paramIndex = 2;

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT * FROM resources
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);
    const resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    const enrichedResources = await Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );

    return enrichedResources;
  }

  async getPopular(options: { limit?: number; type?: string } = {}): Promise<Resource[]> {
    const { limit = 20, type } = options;
    const conditions: string[] = [`visibility = 'public'`, `deleted_at IS NULL`];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      SELECT r.*, COALESCE(l.likes_count, 0) as likes
      FROM resources r
      LEFT JOIN (
        SELECT entity_id, COUNT(*) as likes_count
        FROM likes
        WHERE entity_type = 'resource'
        GROUP BY entity_id
      ) l ON l.entity_id = r.id
      ${whereClause}
      ORDER BY l.likes_count DESC NULLS LAST, r.created_at DESC
      LIMIT $${paramIndex}
    `;

    params.push(limit);

    const result = await this.db.query(query, params);
    const resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    const enrichedResources = await Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );

    return enrichedResources;
  }

  async getByUser(userId: string, filters: ResourceFilters = {}): Promise<Resource[]> {
    const { type, visibility, status, search } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [`creator_id = $1`, `deleted_at IS NULL`];
    const params: unknown[] = [userId];
    let paramIndex = 2;

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      SELECT * FROM resources
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);
    const resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    const enrichedResources = await Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );

    return enrichedResources;
  }

  async getByDomain(domain: string, filters: ResourceFilters = {}): Promise<Resource[]> {
    const { type, visibility, status, search } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    conditions.push(`(metadata->>'domain' = $${paramIndex} OR provider = $${paramIndex} OR servicename = $${paramIndex})`);
    params.push(domain);
    paramIndex++;

    conditions.push(`deleted_at IS NULL`);

    if (type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(type);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      SELECT * FROM resources
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);
    const resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    const enrichedResources = await Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );

    return enrichedResources;
  }

  async getDocuments(resourceId: string) {
    const tableResult = await this.db.query(
      'SELECT * FROM documents WHERE resource_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
      [resourceId]
    );

    const tableDocs = tableResult.rows.map((row) => ({
      id: row.id,
      title: row.title,
      file: row.file_url,
      file_url: row.file_url,
      url: row.file_url,
      name: row.file_name,
      mimeType: row.mime_type,
      mime_type: row.mime_type,
      fileSize: row.file_size,
      file_size: row.file_size,
      description: row.description,
      visibility: row.visibility,
      viewers: row.viewers || [],
      uploaded_by: row.uploaded_by,
      createdAt: row.created_at,
      created_at: row.created_at,
      updatedAt: row.updated_at,
      updated_at: row.updated_at
    }));

    const result = await this.db.query(
      'SELECT documents FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!result.rows[0]) {
      return tableDocs;
    }

    const resource = this.normalizeResourceRecord(result.rows[0]);
    const jsonbDocs = Array.isArray(resource.documents) ? resource.documents : [];
    return this.mergeDocumentLists(jsonbDocs, tableDocs);
  }

  async getACL(resourceId: string) {
    const result = await this.db.query(
      'SELECT acl FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!result.rows[0]) {
      return null;
    }

    return result.rows[0].acl || {};
  }

  async getAssignments(resourceId: string) {
    const result = await this.db.query(
      'SELECT assignment FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!result.rows[0]) {
      return null;
    }

    return result.rows[0].assignment || {};
  }

  async updateACL(resourceId: string, acl: { view?: string[]; edit?: string[]; delete?: string[] }) {
    const updated = await this.update(resourceId, { acl });
    return updated?.acl || acl;
  }

  async updateAssignment(resourceId: string, assignment: { status?: string; updatedAt?: string }) {
    const updated = await this.update(resourceId, { assignment });
    return updated?.assignment || assignment;
  }

  async addLaborRow(resourceId: string, row: { user_id?: string; user_name?: string; date?: string; hours?: number; description?: string; [key: string]: unknown }) {
    const resourceResult = await this.db.query(
      'SELECT project_id, activity_id, assignment FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = resourceResult.rows[0];
    const assignment = resource.assignment || {};
    const assignmentId = assignment.id || null;

    const query = `INSERT INTO labor_rows (project_id, activity_id, assignment_id, user_id, user_name, date, hours, description, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()) RETURNING *`;
    const result = await this.db.query(query, [
      resource.project_id || null,
      resource.activity_id || null,
      assignmentId,
      row.user_id || null,
      row.user_name || null,
      row.date,
      row.hours || 0,
      row.description || null
    ]);

    return result.rows[0];
  }

  async getLaborRows(resourceId: string, filters: { page?: number; limit?: number } = {}) {
    const resourceResult = await this.db.query(
      'SELECT project_id, activity_id, assignment FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      return [];
    }

    const resource = resourceResult.rows[0];
    const assignment = resource.assignment || {};
    const assignmentId = assignment.id || null;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (resource.project_id) {
      conditions.push(`project_id = $${paramIndex++}`);
      params.push(resource.project_id);
    }

    if (resource.activity_id) {
      conditions.push(`activity_id = $${paramIndex++}`);
      params.push(resource.activity_id);
    }

    if (assignmentId) {
      conditions.push(`assignment_id = $${paramIndex++}`);
      params.push(assignmentId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `SELECT * FROM labor_rows ${whereClause} ORDER BY date DESC, created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);

    const result = await this.db.query(query, params);
    return result.rows;
  }

  async updateLaborRow(resourceId: string, rowId: string, data: Record<string, unknown>) {
    const resourceResult = await this.db.query(
      'SELECT id FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const existing = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [rowId]);

    if (!existing.rows[0]) {
      throw new Error('Labor row not found');
    }

    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (data.date !== undefined) {
      updates.push(`date = $${paramIndex++}`);
      params.push(data.date);
    }

    if (data.hours !== undefined) {
      updates.push(`hours = $${paramIndex++}`);
      params.push(data.hours);
    }

    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(data.description);
    }

    if (data.user_name !== undefined) {
      updates.push(`user_name = $${paramIndex++}`);
      params.push(data.user_name);
    }

    if (updates.length === 0) {
      return existing.rows[0];
    }

    updates.push(`updated_at = NOW()`);
    params.push(rowId);

    const query = `UPDATE labor_rows SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
    const result = await this.db.query(query, params);

    return result.rows[0];
  }

  async deleteLaborRow(resourceId: string, rowId: string): Promise<boolean> {
    const resourceResult = await this.db.query(
      'SELECT id FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const existing = await this.db.query('SELECT id FROM labor_rows WHERE id = $1', [rowId]);

    if (!existing.rows[0]) {
      throw new Error('Labor row not found');
    }

    await this.db.query('DELETE FROM labor_rows WHERE id = $1', [rowId]);

    return true;
  }

  async listResource(resourceId: string, data: CreateResourceListingData, userId: string): Promise<Resource | null> {
    const resourceResult = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = resourceResult.rows[0];

    if (String(resource.creator_id) !== String(userId)) {
      throw new Error('Only the creator can list this resource for sale');
    }

    const result = await this.db.query(
      `UPDATE resources SET listing_price = $1, listing_currency = $2, listing_status = 'for_sale', listing_notes = $3, visibility = 'public', offered_count = 1, sold_count = 0, reserved_count = 0, available_count = 1, updated_at = NOW() WHERE id = $4 AND deleted_at IS NULL RETURNING *`,
      [data.price, data.currency || 'USD', data.notes || null, resourceId]
    );

    if (!result.rows[0]) return null;
    return this.normalizeResourceRecord(result.rows[0]);
  }

  async updateListing(resourceId: string, data: UpdateResourceListingData): Promise<Resource | null> {
    const resourceResult = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = resourceResult.rows[0];

    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (data.price !== undefined) {
      updates.push(`listing_price = $${paramIndex++}`);
      params.push(data.price);
    }

    if (data.currency !== undefined) {
      updates.push(`listing_currency = $${paramIndex++}`);
      params.push(data.currency);
    }

    const hasCountUpdate = data.offered_count !== undefined || data.sold_count !== undefined || data.available_count !== undefined || data.reserved_count !== undefined;
    if (data.listing_status === 'not_for_sale' && !hasCountUpdate) {
      updates.push(`listing_status = 'not_for_sale'`);
    }

    if (data.listing_status === 'for_sale') {
      updates.push(`visibility = 'public'`);
    }

    if (data.notes !== undefined) {
      updates.push(`listing_notes = $${paramIndex++}`);
      params.push(data.notes);
    }

    if (data.metadata !== undefined) {
      updates.push(`metadata = COALESCE(metadata, '{}'::jsonb) || $${paramIndex++}::jsonb`);
      params.push(JSON.stringify(data.metadata));
    }

    let resolvedOfferedCount: number | undefined;
    let resolvedSoldCount: number | undefined;
    let resolvedAvailableCount: number | undefined;
    let resolvedReservedCount: number | undefined;
    const currentOffered = Math.max(0, Number(resource.offered_count ?? 0));
    const currentSold = Math.max(0, Number(resource.sold_count ?? 0));
    const currentAvailable = Math.max(0, Number(resource.available_count ?? 0));
    const currentReserved = Math.max(0, Number(resource.reserved_count ?? 0));

    if (data.offered_count !== undefined || data.sold_count !== undefined || data.available_count !== undefined || data.reserved_count !== undefined || data.listing_status === 'for_sale') {
      resolvedOfferedCount = Math.max(0, Number(data.offered_count ?? currentOffered));
      resolvedSoldCount = Math.max(0, Number(data.sold_count ?? currentSold));
      resolvedAvailableCount = Math.max(0, Number(data.available_count ?? currentAvailable));
      resolvedReservedCount = Math.max(0, Number(data.reserved_count ?? currentReserved));

      if (data.available_count !== undefined && data.offered_count === undefined) {
        resolvedOfferedCount = resolvedAvailableCount + resolvedSoldCount + resolvedReservedCount;
      } else if (data.offered_count !== undefined) {
        resolvedOfferedCount = Math.max(resolvedOfferedCount, resolvedSoldCount + resolvedReservedCount);
        if (data.available_count === undefined) {
          resolvedAvailableCount = resolvedOfferedCount - resolvedSoldCount - resolvedReservedCount;
        } else if (data.sold_count === undefined && data.reserved_count === undefined) {
          if (resolvedAvailableCount + resolvedReservedCount > resolvedOfferedCount) {
            resolvedOfferedCount = resolvedAvailableCount + resolvedReservedCount;
          }
          resolvedSoldCount = resolvedOfferedCount - resolvedAvailableCount - resolvedReservedCount;
        } else {
          resolvedOfferedCount = resolvedAvailableCount + resolvedSoldCount + resolvedReservedCount;
        }
      } else {
        resolvedOfferedCount = Math.max(resolvedOfferedCount, resolvedSoldCount + resolvedReservedCount);
        resolvedAvailableCount = resolvedOfferedCount - resolvedSoldCount - resolvedReservedCount;
      }

      if (data.listing_status === 'for_sale' && resolvedOfferedCount === 0) {
        resolvedOfferedCount = 1;
        resolvedAvailableCount = 1;
      }
    }

    if (resolvedOfferedCount !== undefined) {
      updates.push(`offered_count = $${paramIndex++}`);
      params.push(resolvedOfferedCount);
    }

    if (resolvedSoldCount !== undefined) {
      updates.push(`sold_count = $${paramIndex++}`);
      params.push(resolvedSoldCount);
    }

    if (resolvedReservedCount !== undefined) {
      updates.push(`reserved_count = $${paramIndex++}`);
      params.push(resolvedReservedCount);
    }

    if (resolvedAvailableCount !== undefined) {
      updates.push(`available_count = $${paramIndex++}`);
      params.push(resolvedAvailableCount);
      if (resolvedAvailableCount === 0) {
        updates.push(`listing_status = 'not_for_sale'`);
      } else if (data.listing_status !== undefined) {
        updates.push(`listing_status = '${data.listing_status}'`);
      }
    }

    if (updates.length === 0) {
      return this.getById(resourceId);
    }

    updates.push(`updated_at = NOW()`);
    params.push(resourceId);

    const query = `UPDATE resources SET ${updates.join(', ')} WHERE id = $${paramIndex} AND deleted_at IS NULL RETURNING *`;
    const result = await this.db.query(query, params);

    if (!result.rows[0]) return null;
    const updatedResource = this.normalizeResourceRecord(result.rows[0]);

    if (data.listing_status === 'for_sale' && data.buyer_id) {
      const existingTransaction = await this.db.query(
        `SELECT id FROM resource_transactions WHERE resource_id = $1 AND buyer_id = $2 AND status IN ('completed', 'accepted') AND deleted_at IS NULL LIMIT 1`,
        [resourceId, data.buyer_id]
      );

      if (!existingTransaction.rows[0]) {
        await this.db.query(
          `INSERT INTO resource_transactions (resource_id, seller_id, buyer_id, price, currency, status, notes) VALUES ($1, $2, $3, $4, $5, 'completed', $6)`,
          [
            resourceId,
            resource.creator_id,
            data.buyer_id,
            data.price ?? resource.listing_price ?? 0,
            data.currency || resource.listing_currency || 'USD',
            data.notes || null
          ]
        );
      }
    }

    return updatedResource;
  }

  async unlistResource(resourceId: string, userId?: string): Promise<Resource | null> {
    const resourceResult = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [resourceId]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = resourceResult.rows[0];

    if (userId && String(resource.creator_id) !== String(userId)) {
      throw new Error('Only the creator can unlist this resource');
    }

    const result = await this.db.query(
      `UPDATE resources SET listing_status = 'not_for_sale', updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
      [resourceId]
    );

    if (!result.rows[0]) return null;
    return this.normalizeResourceRecord(result.rows[0]);
  }

  async createTransaction(data: CreateResourceTransactionData, buyerId: string): Promise<ResourceTransaction> {
    const resourceResult = await this.db.query(
      'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL',
      [data.resource_id]
    );

    if (!resourceResult.rows[0]) {
      throw new Error('Resource not found');
    }

    const resource = resourceResult.rows[0];

    if (String(resource.creator_id) === String(buyerId)) {
      throw new Error('You cannot buy your own resource');
    }

    if (resource.listing_status !== 'for_sale') {
      throw new Error('Resource is not available for purchase');
    }

    const result = await this.db.query(
      `INSERT INTO resource_transactions (resource_id, seller_id, buyer_id, price, currency, notes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [data.resource_id, resource.creator_id, buyerId, data.price, data.currency || 'USD', data.notes || null]
    );

    const transaction = result.rows[0];

    await this.db.query(
      `UPDATE resources SET listing_status = 'for_sale', updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL`,
      [data.resource_id]
    );

    return transaction;
  }

  async actOnAvailableItem(resourceId: string, itemIndex: number, action: 'sell' | 'reserve', buyerId: string, actorId: string, isAdmin = false, quantity = 1, saleAmount?: number): Promise<{ resource: Resource; transaction: ResourceTransaction }> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const resourceResult = await client.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [resourceId]
      );
      const resource = resourceResult.rows[0];
      if (!resource) throw new Error('Resource not found');
      const resourceUsers = typeof resource.users === 'string'
        ? JSON.parse(resource.users || '[]')
        : resource.users || [];
      const isProvider = Array.isArray(resourceUsers) && resourceUsers.some((member) =>
        String(member?.userId || '') === String(actorId) && String(member?.role || '').toLowerCase() === 'provider'
      );
      const isResourceManager = String(resource.creator_id) === String(actorId) || isAdmin || isProvider;
      const isSelfReservation = action === 'reserve' && String(actorId) === String(buyerId);
      if (!isResourceManager && !isSelfReservation) {
        throw new Error('Only resource managers can sell or reserve for another buyer');
      }
      if (isSelfReservation && resource.listing_status !== 'for_sale') {
        throw new Error('Resource is not available for purchase');
      }
      if (String(resource.creator_id) === String(buyerId)) {
        throw new Error('The resource owner cannot be selected as the buyer');
      }

      const availableCount = Math.max(0, Number(resource.available_count ?? 0));
      if (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= availableCount) {
        throw new Error('Available item not found');
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > availableCount) {
        throw new Error('Amount must be a whole number between 1 and the available count');
      }

      const soldCount = Math.max(0, Number(resource.sold_count ?? 0)) + (action === 'sell' ? quantity : 0);
      const reservedCount = Math.max(0, Number(resource.reserved_count ?? 0)) + (action === 'reserve' ? quantity : 0);
      const nextAvailableCount = availableCount - quantity;
      const offeredCount = nextAvailableCount + soldCount + reservedCount;
      const parsedMetadata = typeof resource.metadata === 'string'
        ? JSON.parse(resource.metadata || '{}')
        : resource.metadata;
      const metadata = parsedMetadata && typeof parsedMetadata === 'object' && !Array.isArray(parsedMetadata)
        ? { ...parsedMetadata }
        : {};
      const previousNotes = metadata.marketplaceAvailableItemNotes || {};
      const itemNote = String(previousNotes[itemIndex] || '').trim();
      const nextNotes: Record<string, string> = {};
      Object.entries(previousNotes).forEach(([key, note]) => {
        const oldIndex = Number(key);
        if (!Number.isInteger(oldIndex) || (oldIndex >= itemIndex && oldIndex < itemIndex + quantity)) return;
        nextNotes[oldIndex >= itemIndex + quantity ? String(oldIndex - quantity) : key] = String(note || '');
      });
      metadata.marketplaceAvailableItemNotes = nextNotes;

      const transactionResult = await client.query(
        `INSERT INTO resource_transactions (resource_id, seller_id, buyer_id, price, currency, status, notes, quantity)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [
          resourceId,
          resource.creator_id,
          buyerId,
          saleAmount !== undefined ? saleAmount : Number(resource.listing_price ?? 0),
          resource.listing_currency || 'USD',
          action === 'sell' ? 'completed' : 'reserved',
          itemNote || null,
          quantity,
        ]
      );
      const updatedResult = await client.query(
        `UPDATE resources
         SET offered_count = $1, sold_count = $2, reserved_count = $3, available_count = $4,
             listing_status = CASE WHEN $4 = 0 THEN 'not_for_sale' ELSE 'for_sale' END,
             metadata = $5::jsonb, updated_at = NOW()
         WHERE id = $6 AND deleted_at IS NULL RETURNING *`,
        [offeredCount, soldCount, reservedCount, nextAvailableCount, JSON.stringify(metadata), resourceId]
      );

      await client.query('COMMIT');
      try {
        const notificationKey = action === 'sell' ? 'marketplace_sold' : 'marketplace_reserved';
        const notificationParams = {
          resourceName: resource.title || i18nService.t('untitled', 'en'),
          amount: Number(transactionResult.rows[0].price ?? 0).toLocaleString(),
          currency: transactionResult.rows[0].currency || 'USD',
        };
        await inboxService.sendInboxNotification(
          buyerId,
          'resource',
          i18nService.t(`notification.${notificationKey}_title`, 'en'),
          i18nService.t(`notification.${notificationKey}_message`, 'en', notificationParams),
          i18nService.t(`notification.${notificationKey}_message`, 'fa', notificationParams),
          isSelfReservation ? String(resource.creator_id) : actorId,
          resourceId,
          action === 'sell' ? 'buyer' : 'reserved_buyer',
          { key: `notification.${notificationKey}_message`, params: notificationParams }
        );
      } catch (notificationError) {
        console.error('Failed to create marketplace buyer notification:', notificationError);
      }
      return {
        resource: this.normalizeResourceRecord(updatedResult.rows[0]),
        transaction: transactionResult.rows[0],
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async updateTransactionGroupAmounts(transactionId: string, soldQuantity?: number, reservedQuantity?: number, notes?: string): Promise<{ transactions: ResourceTransaction[]; resource: Resource } | null> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const anchorResult = await client.query(
        'SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [transactionId]
      );
      const anchor = anchorResult.rows[0];
      if (!anchor) { await client.query('COMMIT'); return null; }
      const resourceResult = await client.query(
        'SELECT id, offered_count, sold_count, reserved_count FROM resources WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [anchor.resource_id]
      );
      const resource = resourceResult.rows[0];
      if (!resource) throw new Error('Resource not found');
      const groupResult = anchor.buyer_id
        ? await client.query('SELECT * FROM resource_transactions WHERE resource_id = $1 AND buyer_id = $2 AND deleted_at IS NULL ORDER BY created_at, id FOR UPDATE', [anchor.resource_id, anchor.buyer_id])
        : await client.query('SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [transactionId]);
      const groupTransactions = groupResult.rows as ResourceTransaction[];
      const soldRows = groupTransactions.filter((tx) => ['accepted', 'completed'].includes(tx.status));
      const reservedRows = groupTransactions.filter((tx) => tx.status === 'reserved');
      const distributeGroupTotal = (rows: ResourceTransaction[], total: number) => {
        if (total === 0) {
          if (rows.length) throw new Error('Use transaction deletion to remove the last amount from a group');
          return [];
        }
        if (rows.length === 0) throw new Error('Cannot add an amount to a group with no transactions of that status');
        if (total < rows.length) throw new Error('The total must be at least the number of transactions in this group');
        const base = Math.floor(total / rows.length);
        const extra = total % rows.length;
        return rows.map((row, index) => ({ id: row.id, quantity: base + (index < extra ? 1 : 0) }));
      };
      const soldUpdates = soldQuantity === undefined ? [] : distributeGroupTotal(soldRows, soldQuantity);
      const reservedUpdates = reservedQuantity === undefined ? [] : distributeGroupTotal(reservedRows, reservedQuantity);
      const oldSold = soldRows.reduce((sum: number, tx: { quantity?: number }) => sum + Math.max(1, Number(tx.quantity ?? 1)), 0);
      const oldReserved = reservedRows.reduce((sum: number, tx: { quantity?: number }) => sum + Math.max(1, Number(tx.quantity ?? 1)), 0);
      const nextSold = Math.max(0, Number(resource.sold_count ?? 0) + (soldQuantity === undefined ? 0 : soldQuantity - oldSold));
      const nextReserved = Math.max(0, Number(resource.reserved_count ?? 0) + (reservedQuantity === undefined ? 0 : reservedQuantity - oldReserved));
      const offered = Math.max(0, Number(resource.offered_count ?? 0));
      if (nextSold + nextReserved > offered) throw new Error('The listing does not have enough available items for this sale');
      for (const updates of [soldUpdates, reservedUpdates]) {
        if (updates.length) {
          await client.query(
            `UPDATE resource_transactions AS tx SET quantity = v.quantity, updated_at = NOW()
             FROM UNNEST($1::uuid[], $2::integer[]) AS v(id, quantity)
             WHERE tx.id = v.id AND tx.deleted_at IS NULL RETURNING tx.*`,
            [updates.map((item) => item.id), updates.map((item) => item.quantity)]
          );
        }
      }
      if (notes !== undefined) {
        const groupIds = groupTransactions.map((tx) => tx.id);
        await client.query('UPDATE resource_transactions SET notes = $1, updated_at = NOW() WHERE id = ANY($2::uuid[]) AND deleted_at IS NULL', [notes, groupIds]);
      }
      const updatedResourceResult = await client.query(
        `UPDATE resources SET sold_count = $1, reserved_count = $2, available_count = $3,
          listing_status = CASE WHEN $3 = 0 THEN 'not_for_sale' ELSE 'for_sale' END, updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL RETURNING *`,
        [nextSold, nextReserved, offered - nextSold - nextReserved, resource.id]
      );
      const finalTransactions = anchor.buyer_id
        ? await client.query('SELECT * FROM resource_transactions WHERE resource_id = $1 AND buyer_id = $2 AND deleted_at IS NULL ORDER BY created_at, id', [anchor.resource_id, anchor.buyer_id])
        : await client.query('SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL', [transactionId]);
      await client.query('COMMIT');
      return { transactions: finalTransactions.rows, resource: this.normalizeResourceRecord(updatedResourceResult.rows[0]) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async updateTransaction(transactionId: string, data: UpdateResourceTransactionData): Promise<{ transaction: ResourceTransaction; resource: Resource } | null> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const transactionResult = await client.query(
        'SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [transactionId]
      );
      const currentTransaction = transactionResult.rows[0];
      if (!currentTransaction) {
        await client.query('COMMIT');
        return null;
      }

      const resourceResult = await client.query(
        'SELECT id, offered_count, sold_count, reserved_count FROM resources WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [currentTransaction.resource_id]
      );
      const resource = resourceResult.rows[0];
      if (!resource) throw new Error('Resource not found');

      const wasSold = ['accepted', 'completed'].includes(currentTransaction.status);
      const willBeSold = ['accepted', 'completed'].includes(data.status);
      const currentQuantity = Math.max(1, Number(currentTransaction.quantity ?? 1));
      const nextQuantity = Math.max(1, Number(data.quantity ?? currentQuantity));
      const offeredCount = Math.max(0, Number(resource.offered_count ?? 0));
      const currentReservedCount = Math.max(0, Number(resource.reserved_count ?? 0));
      const soldCount = Math.max(0, Number(resource.sold_count ?? 0)) + (willBeSold ? nextQuantity : 0) - (wasSold ? currentQuantity : 0);
      const wasReserved = currentTransaction.status === 'reserved';
      const willBeReserved = data.status === 'reserved';
      const reservedCount = currentReservedCount + (willBeReserved ? nextQuantity : 0) - (wasReserved ? currentQuantity : 0);
      if (soldCount < 0 || reservedCount < 0 || soldCount + reservedCount > offeredCount) {
        throw new Error('The listing does not have enough available items for this sale');
      }

      const updatedTransactionResult = await client.query(
        `UPDATE resource_transactions
         SET status = $1, price = $2, currency = $3, notes = $4, quantity = $5, updated_at = NOW()
         WHERE id = $6 AND deleted_at IS NULL RETURNING *`,
        [
          data.status,
          data.price == null ? currentTransaction.price : data.price,
          data.currency || currentTransaction.currency,
          data.notes === undefined ? currentTransaction.notes : data.notes,
          nextQuantity,
          transactionId,
        ]
      );
      const updatedResourceResult = await client.query(
        `UPDATE resources
         SET sold_count = $1, reserved_count = $2, available_count = $3,
             listing_status = CASE WHEN $3 = 0 THEN 'not_for_sale' ELSE 'for_sale' END,
             updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL RETURNING *`,
        [soldCount, reservedCount, offeredCount - soldCount - reservedCount, resource.id]
      );
      await client.query('COMMIT');
      if (!updatedTransactionResult.rows[0] || !updatedResourceResult.rows[0]) return null;
      return {
        transaction: updatedTransactionResult.rows[0],
        resource: this.normalizeResourceRecord(updatedResourceResult.rows[0]),
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteTransaction(transactionId: string, actorId: string, isAdmin = false): Promise<{ resource: Resource } | null> {
    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const txResult = await client.query(
        'SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [transactionId]
      );
      const tx = txResult.rows[0];
      if (!tx) {
        await client.query('ROLLBACK');
        return null;
      }
      const resourceResult = await client.query(
        'SELECT * FROM resources WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [tx.resource_id]
      );
      const resource = resourceResult.rows[0];
      if (!resource) throw new Error('Resource not found');
      const resourceUsers = typeof resource.users === 'string' ? JSON.parse(resource.users || '[]') : resource.users || [];
      const isProvider = Array.isArray(resourceUsers) && resourceUsers.some((member) =>
        String(member?.userId || '') === String(actorId) && String(member?.role || '').toLowerCase() === 'provider'
      );
      if (String(resource.creator_id) !== String(actorId) && !isAdmin && !isProvider) {
        throw new Error('Only resource managers can delete transaction history');
      }
      const wasSold = ['accepted', 'completed'].includes(tx.status);
      const wasReserved = tx.status === 'reserved';
      const quantity = Math.max(1, Number(tx.quantity ?? 1));
      const soldCount = Math.max(0, Number(resource.sold_count ?? 0) - (wasSold ? quantity : 0));
      const reservedCount = Math.max(0, Number(resource.reserved_count ?? 0) - (wasReserved ? quantity : 0));
      const offeredCount = Math.max(0, Number(resource.offered_count ?? 0));
      const availableCount = Math.max(0, offeredCount - soldCount - reservedCount);
      await client.query('UPDATE resource_transactions SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1', [transactionId]);
      const updatedResult = await client.query(
        `UPDATE resources SET sold_count = $1, reserved_count = $2, available_count = $3,
          listing_status = CASE WHEN $3 = 0 THEN 'not_for_sale' ELSE 'for_sale' END, updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL RETURNING *`,
        [soldCount, reservedCount, availableCount, resource.id]
      );
      await client.query('COMMIT');
      return { resource: this.normalizeResourceRecord(updatedResult.rows[0]) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async updateTransactionBuyerMasking(transactionId: string, actorId: string, masking: 'public' | 'private' | 'rejected', canManage = false): Promise<ResourceTransaction | null> {
    const result = await this.db.query(
      `UPDATE resource_transactions
       SET buyer_masking = $1, updated_at = NOW()
       WHERE id = $2 AND ($3::BOOLEAN OR buyer_id = $4) AND deleted_at IS NULL
       RETURNING *`,
      [masking, transactionId, canManage, actorId]
    );
    return result.rows[0] || null;
  }

  async getTransactions(filters: ResourceTransactionFilters = {}): Promise<ResourceTransaction[]> {
    const { resource_id, seller_id, buyer_id, status } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [`deleted_at IS NULL`];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (resource_id) {
      conditions.push(`resource_id = $${paramIndex++}`);
      params.push(resource_id);
    }

    if (seller_id) {
      conditions.push(`seller_id = $${paramIndex++}`);
      params.push(seller_id);
    }

    if (buyer_id) {
      conditions.push(`buyer_id = $${paramIndex++}`);
      params.push(buyer_id);
    }

    if (status) {
      conditions.push(`status = $${paramIndex++}`);
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT * FROM resource_transactions
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);
    return result.rows;
  }

  async getTransactionById(transactionId: string): Promise<ResourceTransaction | null> {
    const result = await this.db.query(
      'SELECT * FROM resource_transactions WHERE id = $1 AND deleted_at IS NULL',
      [transactionId]
    );

    if (!result.rows[0]) return null;
    return result.rows[0];
  }

  async setMarketplaceFeatured(resourceId: string, isFeatured: boolean): Promise<Resource | null> {
    const result = await this.db.query(
      `UPDATE resources
       SET is_featured = $2, updated_at = NOW()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING *`,
      [resourceId, isFeatured]
    );
    if (!result.rows[0]) return null;
    return this.normalizeResourceRecord(result.rows[0]);
  }

  async getMarketplaceListings(filters: { type?: string; search?: string; status?: string; page?: number; limit?: number } = {}) {
    const { type, search, status } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [`listing_status IN ('for_sale')`, `deleted_at IS NULL`, `visibility = 'public'`];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`type = $${paramIndex++}`);
      params.push(type);
    }

    if (status) {
      conditions.push(`status = $${paramIndex++}`);
      params.push(status);
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex++})`);
      params.push(search);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT * FROM resources
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);
    const resources = result.rows.map((row) => this.normalizeResourceRecord(row));

    return Promise.all(
      resources.map(resource => this.enrichWithInteractions(resource))
    );
  }

  private async getUserDisplayName(userId: string | undefined | null, locale: Locale = 'en'): Promise<string> {
    if (!userId) return i18nService.t('system', locale);
    try {
      const result = await this.db.query(
        'SELECT name, display_name, username, email, metadata FROM users WHERE id = $1',
        [userId]
      );
      if (result.rows.length === 0) return i18nService.t('system', locale);
      const user = result.rows[0];
      let firstName = '';
      let lastName = '';
      if (user.metadata) {
        try {
          const metadata = typeof user.metadata === 'string' ? JSON.parse(user.metadata) : user.metadata;
          firstName = String(metadata.firstName || '').trim();
          lastName = String(metadata.lastName || '').trim();
        } catch {
          // ignore metadata parse errors
        }
      }
      return getUserDisplayName({ ...user, firstName, lastName }, i18nService.t('system', locale));
    } catch {
      return i18nService.t('system', locale);
    }
  }

  private buildResourceChangeDescription(changedFields: string[], _data: object): string {
    const labels: Record<string, string> = {
      title: 'title',
      description: 'description',
      description_fa: 'description',
      type: 'type',
      visibility: 'visibility',
      status: 'status',
      file_url: 'file',
      external_url: 'external URL',
      project_id: 'project',
      activity_id: 'activity',
      cover_image_url: 'cover image',
      image_album: 'media',
      documents: 'documents',
      images: 'images',
      users: 'users',
      acl: 'permissions',
      assignment: 'assignment',
      metadata: 'metadata',
      servicename: 'service name',
      provider: 'provider',
    };

    const uniqueLabels = Array.from(
      new Set(
        changedFields
          .map((f) => labels[f] || f)
          .filter((label, idx, arr) => arr.indexOf(label) === idx)
      )
    );

    if (uniqueLabels.length === 0) return '';
    return `Resource updated: ${uniqueLabels.join(', ')}`;
  }
}

export default ResourceService;
