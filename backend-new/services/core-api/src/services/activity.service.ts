import { normalizeTeamMemberDetails } from '../utils/team-member.utils';
import { Pool } from 'pg';
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Activity, CreateActivityData, UpdateActivityData, ActivityFilters, ActivityAssignment, ActivityMetadata, ActivityDocumentData, ActivitySchedule } from '../types/activity.types';
import SmartPostService from './smart-post.service';
import { normalizeMaskingState, getUserDisplayName } from '@shared/services/masking.service';
import permissionService from '@shared/services/permission.service';
import { InteractionService } from './interaction.service';
import { AppError } from '@shared/middleware/error.middleware';
import {
  ensureSchedule,
  adjustActivityRootFinishFromTasks,
  adjustProjectPlannedFinishToLatestActivity,
  adjustProjectPlannedStartToEarliestActivity,
  recomputeMilestoneDatesForProject
} from '../utils/schedule.utils';
import type { Milestone, Task } from '../utils/schedule.utils';

const UPLOADS_ROOT = path.resolve(process.cwd(), '../../uploads');

class ActivityService {
  private db: Pool;
  private smartPostService: SmartPostService;
  private interactionService: InteractionService;

  constructor(db: Pool, interactionService?: InteractionService) {
    this.db = db;
    this.smartPostService = new SmartPostService();
    this.interactionService = interactionService || new InteractionService(db);
  }

  private async enrichAssignmentsWithUsers(assignments: ActivityAssignment[]) {
    if (!Array.isArray(assignments) || assignments.length === 0) return assignments;
    const userIds = assignments
      .filter((a) => a && typeof a === 'object' && a.targetUserId)
      .map((a) => String(a.targetUserId));
    if (userIds.length === 0) return assignments;
    const uniqueUserIds = [...new Set(userIds)];
    let usersResult;
    try {
      usersResult = await this.db.query(
        'SELECT id, name, display_name, username, email, avatar_url FROM users WHERE id = ANY($1::uuid[])',
        [uniqueUserIds]
      );
    } catch {
      usersResult = { rows: [] };
    }
    const usersMap = new Map(usersResult.rows.map((u) => [String(u.id), u]));
    return assignments.map((assignment) => {
      if (!assignment || typeof assignment !== 'object' || !assignment.targetUserId) return assignment;
      const user = usersMap.get(String(assignment.targetUserId));
      if (!user) return assignment;
      return {
        ...assignment,
        name: getUserDisplayName(user, '') || assignment.name,
        user: {
          id: user.id,
          name: user.name,
          display_name: user.display_name,
          displayName: user.display_name,
          username: user.username,
          email: user.email,
          avatar_url: user.avatar_url,
          avatarUrl: user.avatar_url,
          avatar: user.avatar_url,
        },
      };
    });
  }

  private calculateProgress(row: { actual_finish_date?: string | null; created_at?: string | null; planned_finish_date?: string | null }): number {
    if (row.actual_finish_date) {
      return 100;
    }

    const now = new Date();
    const createdAt = row.created_at ? new Date(row.created_at) : null;
    const plannedFinishDate = row.planned_finish_date ? new Date(row.planned_finish_date) : null;

    if (!createdAt || !plannedFinishDate) {
      return 0;
    }

    const totalDuration = plannedFinishDate.getTime() - createdAt.getTime();
    if (totalDuration <= 0) {
      return 100;
    }

    const elapsed = now.getTime() - createdAt.getTime();
    const progress = Math.round((elapsed / totalDuration) * 100);

    return Math.min(100, Math.max(0, progress));
  }

  async getAll(filters: ActivityFilters = {}, viewerOrId?: string | { userId?: string; id?: string; email?: string; role?: string }): Promise<Activity[]> {
    const viewerId = typeof viewerOrId === 'string' ? viewerOrId : (viewerOrId?.userId || viewerOrId?.id);
    const viewer = typeof viewerOrId === 'object' && viewerOrId ? viewerOrId : (viewerId ? { userId: viewerId } : undefined);
    const {
      projectID,
      visibility,
      search,
      creator_id,
      parent_activity_id,
      participated_user_id,
      editableOnly
    } = filters;
    let { page = 1, limit = 20 } = filters;

    page = Math.max(1, parseInt(String(page), 10) || 1);
    limit = Math.max(1, parseInt(String(limit), 10) || 20);
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    if (projectID) {
      conditions.push(`project_id = $${paramIndex}`);
      params.push(projectID);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (parent_activity_id) {
      conditions.push(`parent_activity_id = $${paramIndex}`);
      params.push(parent_activity_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (participated_user_id) {
      conditions.push(`metadata->'assignments' @> $${paramIndex}::jsonb`);
      params.push(JSON.stringify([{ targetUserId: participated_user_id }]));
      paramIndex++;
    }

    if (!creator_id) {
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
      SELECT * FROM activities
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(fetchLimit, offset);

    const result = await this.db.query(query, params);
    let activities = await Promise.all(
      result.rows.map(async (row) => {
        if (row.metadata) {
          let metadata: ActivityMetadata = {};
          try {
            metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
          } catch {
            metadata = {};
          }
          row.projectID = row.project_id || metadata.projectID;
          row.start_date = metadata.start_date || null;
          row.finish_date = metadata.finish_date || null;
          row.end_date = metadata.end_date || null;
          row.coordinator = metadata.coordinator || null;
          row.coordinator_id = metadata.coordinator_id || null;
      row.assignments = await this.enrichAssignmentsWithUsers(
        (metadata.assignments || []).map((a: ActivityAssignment) => {
          const masking = normalizeMaskingState(a.masking || a.assignment?.masking);
          return {
            ...a,
            assignment: {
              ...a.assignment,
              masking,
              targetUserId: a.targetUserId || a.assignment?.targetUserId,
              updatedAt: a.assignment?.updatedAt || a.updatedAt || new Date().toISOString(),
            },
          };
        })
      );
          row.documents = metadata.documents || [];
        row.acl = row.acl || metadata.acl || {};
        row.schedule = { ...(metadata.schedule || {}), ...(row.schedule || {}) };
        row.image_album = metadata.image_album || [];
        row.createdAt = row.created_at;
          row.updatedAt = row.updated_at;
        }
        row.status = row.status || 'active';
        row.visibility = row.visibility || 'public';
        row.progress = this.calculateProgress(row);
        ensureSchedule(row);
        return row;
      })
    );

    if (editableOnly && viewer) {
      activities = activities.filter((activity) => permissionService.canEditActivity(viewer, activity));
      activities = activities.slice(0, limit);
    }

    return activities;
  }

  async getById(id: string): Promise<Activity | null> {
    const result = await this.db.query(
      'SELECT * FROM activities WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    const activity = result.rows[0] || null;
    if (activity && activity.metadata) {
      let metadata: ActivityMetadata = {};
      try {
        metadata = typeof activity.metadata === 'string' ? JSON.parse(activity.metadata) : activity.metadata;
      } catch {
        metadata = {};
      }
      activity.projectID = activity.project_id || metadata.projectID;
      activity.start_date = metadata.start_date || null;
      activity.finish_date = metadata.finish_date || null;
      activity.end_date = metadata.end_date || null;
      activity.coordinator = metadata.coordinator || null;
      activity.coordinator_id = metadata.coordinator_id || null;
      activity.assignments = await this.enrichAssignmentsWithUsers(
        (metadata.assignments || []).map((a: ActivityAssignment) => {
          const masking = normalizeMaskingState(a.masking || a.assignment?.masking);
          return {
            ...a,
            assignment: {
              ...a.assignment,
              masking,
              targetUserId: a.targetUserId || a.assignment?.targetUserId,
              updatedAt: a.assignment?.updatedAt || a.updatedAt || new Date().toISOString(),
            },
          };
        })
      );
      activity.documents = metadata.documents || [];
      activity.acl = activity.acl || metadata.acl || {};
      activity.schedule = { ...(metadata.schedule || {}), ...(activity.schedule || {}) };
      activity.image_album = metadata.image_album || [];
      activity.createdAt = activity.created_at;
      activity.updatedAt = activity.updated_at;
    }

    if (activity && activity.description) {
      try {
        activity.description = typeof activity.description === 'string' ? JSON.parse(activity.description) : activity.description;
      } catch {
        activity.description = { Objectives: String(activity.description) };
      }
    }

    if (activity) {
      activity.status = activity.status || 'active';
      activity.visibility = activity.visibility || 'public';
      activity.progress = this.calculateProgress(activity);
      ensureSchedule(activity);

      if (activity.projectID) {
        const projectResult = await this.db.query(
          'SELECT schedule FROM projects WHERE id = $1 AND deleted_at IS NULL',
          [activity.projectID]
        );
        const projectSchedule = projectResult.rows[0]?.schedule || {};
        const activityMilestoneMap = projectSchedule?.activityMilestoneMap || {};
        const mappedValue = activityMilestoneMap[activity.id];

        if (mappedValue !== undefined && mappedValue !== null && mappedValue !== '') {
          const projectMilestones = Array.isArray(projectSchedule?.milestones) ? projectSchedule.milestones : [];
          let milestoneId: string | null = null;

          if (typeof mappedValue === 'number') {
            milestoneId = projectMilestones[mappedValue] ? String(projectMilestones[mappedValue].id) : null;
          } else {
            const mappedStr = String(mappedValue);
            if (/^\d+$/.test(mappedStr)) {
              const idx = Number(mappedStr);
              milestoneId = projectMilestones[idx] ? String(projectMilestones[idx].id) : null;
            } else {
              const mObj = projectMilestones.find((m: { id?: string | number }) => String(m.id) === mappedStr);
              milestoneId = mObj ? String(mObj.id) : null;
            }
          }

          if (milestoneId && projectMilestones.length > 0) {
            const milestone = projectMilestones.find((m: { id?: string | number }) => String(m.id) === String(milestoneId));
            if (milestone) {
              const currentMilestones = Array.isArray(activity.schedule.milestones) ? activity.schedule.milestones : [];
              activity.schedule.milestones = [
                { ...milestone, current: true },
                ...currentMilestones.filter((m: { id?: string | number }) => String(m.id) !== String(milestone.id))
              ];
            }
          }
        }
      }
    }

    return await this.enrichWithInteractions(activity);
  }

  private async enrichWithInteractions(activity: Activity) {
    if (!activity || !activity.id) return activity;

    try {
      const likesResult = await this.db.query(
        `SELECT COUNT(*) as count, array_agg(user_email) as liked_by
         FROM likes
         WHERE entity_type = 'activity' AND entity_id = $1`,
        [activity.id]
      );

      const likesCount = parseInt(likesResult.rows[0]?.count || '0', 10);
      const likedBy = (likesResult.rows[0]?.liked_by || []).filter(Boolean);

      const commentsResult = await this.db.query(
        `SELECT COUNT(*) as count FROM comments WHERE entity_type = 'activity' AND entity_id = $1`,
        [activity.id]
      );

      const commentsCount = parseInt(commentsResult.rows[0]?.count || '0', 10);

      return {
        ...activity,
        likes: likesCount,
        likedBy,
        comments: commentsCount,
        comments_count: commentsCount,
      };
    } catch {
      return activity;
    }
  }

  async create(data: CreateActivityData, creatorId: string, creatorEmail: string): Promise<Activity> {
    const {
      title,
      projectID,
      description,
      visibility = 'public',
      planned_start_date,
      planned_finish_date,
      parent_activity_id,
      location_lat,
      location_lng,
      location_address,
      start_date,
      finish_date,
      coordinator,
      coordinator_id,
      assignments,
      schedule
    } = data;

    await this.validateActivityDatesAgainstProject(projectID, data);

    const normalizedDescription = description && typeof description === 'object' ? description : (description ? { Objectives: String(description) } : {});
    
    const initialAssignments: ActivityAssignment[] = (Array.isArray(assignments) ? assignments : []).map((assignment) => {
      const targetUserId = String(assignment.targetUserId || assignment.assignment?.targetUserId || '');
      if (!targetUserId) return assignment;
      return {
        ...assignment,
        assignment: {
          ...assignment.assignment,
          targetUserId: assignment.assignment?.targetUserId || assignment.targetUserId,
          masking: normalizeMaskingState(
            assignment.assignment?.masking || assignment.masking || (targetUserId === creatorId ? 'public' : 'private')
          ),
        },
      };
    });
    
    // Auto-add creator as coordinator if no coordinator specified
    const hasCoordinator = initialAssignments.some((a) => String(a.role || '').toLowerCase() === 'coordinator');
    if (!hasCoordinator) {
      initialAssignments.push({
        id: uuidv4(),
        role: 'coordinator',
        assignment: {
          masking: 'public',
          targetUserId: creatorId,
          updatedAt: new Date().toISOString(),
        },
        targetUserId: creatorId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } else if (coordinator_id && !initialAssignments.some((a) => String(a.targetUserId) === String(coordinator_id))) {
      initialAssignments.push({
        id: uuidv4(),
        role: 'coordinator',
        assignment: {
          masking: 'private',
          targetUserId: coordinator_id,
          updatedAt: new Date().toISOString(),
        },
        targetUserId: coordinator_id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    // Create activity object with schedule
    const newActivity = {
      id: uuidv4(),
      title: title || 'Untitled Activity',
      projectID,
      description: normalizedDescription,
      visibility,
      planned_start_date,
      planned_finish_date,
      parent_activity_id,
      location_lat,
      location_lng,
      location_address,
      start_date: start_date || null,
      finish_date: finish_date || planned_finish_date || null,
      coordinator,
      coordinator_id,
      assignments: initialAssignments,
      schedule: schedule && typeof schedule === 'object' ? schedule : {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Ensure schedule is properly initialized
    ensureSchedule(newActivity);

    const extraMetadata = {
      projectID: projectID,
      start_date: newActivity.start_date,
      finish_date: newActivity.finish_date,
      coordinator: coordinator || null,
      coordinator_id: coordinator_id || null,
      assignments: initialAssignments,
      schedule: newActivity.schedule,
    };

    const result = await this.db.query(
      `INSERT INTO activities (title, project_id, description, visibility, status, creator_id, creator_email, planned_start_date, planned_finish_date, parent_activity_id, location_lat, location_lng, location_address, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        title || 'Untitled Activity',
        projectID || null,
        JSON.stringify(normalizedDescription),
        visibility,
        'active',
        creatorId,
        creatorEmail,
        planned_start_date || null,
        planned_finish_date || null,
        parent_activity_id || null,
        location_lat || null,
        location_lng || null,
        location_address || null,
        JSON.stringify(extraMetadata)
      ]
    );

    const activity = result.rows[0];

    await this.smartPostService.upsertEntityPost({
      type: 'entity_created',
      entityData: await this.getById(activity.id) || activity
    });

    // Update project schedule if activity is linked to a project
    if (activity.project_id) {
      await this.updateProjectScheduleWithActivity(activity.project_id, activity);
    }

    return activity;
  }

  async update(id: string, data: UpdateActivityData): Promise<Activity | null> {
    const updates: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    const existingResult = await this.db.query(
      'SELECT project_id FROM activities WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    const existingProjectId = existingResult.rows[0]?.project_id || null;

    await this.validateActivityDatesAgainstProject(existingProjectId, data);

    const allowedFields = [
      'title', 'description', 'visibility', 'status',
      'planned_start_date', 'planned_finish_date', 'actual_start_date', 'actual_finish_date',
      'parent_activity_id', 'location_lat', 'location_lng', 'location_address', 'cover_image_url'
    ];

    for (const field of allowedFields) {
      if (field in data) {
        updates.push(`${field} = $${paramIndex}`);
        if (field === 'description') {
          const desc = data.description;
          params.push(typeof desc === 'object' ? JSON.stringify(desc) : desc);
        } else {
          params.push((data as Record<string, unknown>)[field]);
        }
        paramIndex++;
      }
    }

    const metadataFields: string[] = [];
    const metadataValues: Record<string, unknown> = {};
    const metadataKeys = ['projectID', 'start_date', 'finish_date', 'end_date', 'coordinator', 'coordinator_id', 'image_album', 'documents', 'acl', 'assignments', 'schedule'];

    let mediaChanged = false;
    if ('image_album' in data) {
      const newAlbum = data.image_album || [];
      const existingResult = await this.db.query(
        "SELECT metadata->'image_album' as image_album FROM activities WHERE id = $1 AND deleted_at IS NULL",
        [id]
      );
      const currentAlbum = Array.isArray(existingResult.rows[0]?.image_album)
        ? existingResult.rows[0].image_album
        : [];

      const getUrl = (item: unknown) => (typeof item === 'string' ? item : (item && typeof item === 'object' ? (item as { url?: string }).url : undefined));
      const removedUrls = currentAlbum.filter((item: string | { url?: string }) => {
        const itemUrl = typeof item === 'string' ? item : item?.url;
        return !newAlbum.some((newItem) => {
          const newUrl = typeof newItem === 'string' ? newItem : (newItem as { url?: string })?.url;
          return newUrl === itemUrl;
        });
      });
      const addedUrls = (Array.isArray(newAlbum) ? newAlbum : []).filter((newItem: string | { url?: string }) => {
        const newUrl = typeof newItem === 'string' ? newItem : (newItem as { url?: string })?.url;
        return !currentAlbum.some((item: string | { url?: string }) => {
          const itemUrl = typeof item === 'string' ? item : (item as { url?: string })?.url;
          return itemUrl === newUrl;
        });
      });
      const currentUrls = currentAlbum.map(getUrl).filter(Boolean);
      const newUrls = (Array.isArray(newAlbum) ? newAlbum : []).map(getUrl).filter(Boolean);
      mediaChanged = removedUrls.length > 0 || addedUrls.length > 0 || JSON.stringify(currentUrls) !== JSON.stringify(newUrls);

      if (removedUrls.length > 0) {
        for (const item of removedUrls) {
          const url = typeof item === 'string' ? item : item?.url;
          if (!url) continue;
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
    }

    for (const key of metadataKeys) {
      if (key in data) {
        metadataFields.push(key);
        metadataValues[key] = (data as Record<string, unknown>)[key];
      }
    }

    if (metadataFields.length > 0) {
      updates.push(`metadata = COALESCE(metadata, '{}'::jsonb) || $${paramIndex}::jsonb`);
      params.push(JSON.stringify(metadataValues));
      paramIndex++;
    }

    let coverChanged = false;
    if ('cover_image_url' in data) {
      const newCover = data.cover_image_url || '';
      const existingCoverResult = await this.db.query(
        'SELECT cover_image_url FROM activities WHERE id = $1 AND deleted_at IS NULL',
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
          let filePath: string | null = null;
          if (mediaResult.rows[0]?.file_path) {
            filePath = mediaResult.rows[0].file_path;
          } else {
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

    const query = `
      UPDATE activities
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING *
    `;

    const result = await this.db.query(query, params);
    const updatedActivity = result.rows[0] || null;
    
    if (updatedActivity && updatedActivity.description) {
      try {
        updatedActivity.description = typeof updatedActivity.description === 'string' ? JSON.parse(updatedActivity.description) : updatedActivity.description;
      } catch {
        updatedActivity.description = { Objectives: String(updatedActivity.description) };
      }
    }
    
    // Adjust activity root finish date if schedule was updated
    if (updatedActivity && 'schedule' in data) {
      const activityObj = { ...updatedActivity };
      if (activityObj.metadata) {
        let metadata: ActivityMetadata = {};
        try {
          metadata = typeof activityObj.metadata === 'string' ? JSON.parse(activityObj.metadata) : activityObj.metadata;
        } catch {
          metadata = {};
        }
        Object.assign(activityObj, metadata);
      }
      adjustActivityRootFinishFromTasks(activityObj);
      
      // Update the activity with adjusted dates
      await this.db.query(
        `UPDATE activities 
         SET metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb, updated_at = NOW()
         WHERE id = $2 AND deleted_at IS NULL`,
        [
          JSON.stringify({
            start_date: activityObj.start_date,
            finish_date: activityObj.finish_date,
            end_date: activityObj.end_date,
            schedule: activityObj.schedule
          }),
          id
        ]
      );
    }

    // Per new SmartPost requirements, general activity updates don't create posts
    // Only entity_created, cover_changed, and media_changed create posts
    if (updatedActivity) {
      const syncedActivity = await this.getById(id);
      if (syncedActivity) {
        await this.smartPostService.syncExistingEntityPosts('activity', id, syncedActivity)
          .catch((error) => console.error('Failed to sync activity post data:', error));
        if (coverChanged) {
          await this.smartPostService.upsertEntityPost({
            type: 'cover_changed',
            entityData: syncedActivity
          }).catch((error) => console.error('Failed to upsert activity cover post:', error));
        }
        if (mediaChanged) {
          await this.smartPostService.upsertEntityPost({
            type: 'media_changed',
            entityData: syncedActivity
          }).catch((error) => console.error('Failed to upsert activity media post:', error));
        }
      }
    }
    
    return updatedActivity;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE activities SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    const deleted = (result.rowCount ?? 0) > 0;

    if (deleted) {
      try {
        await this.smartPostService.deletePostsByEntity('activity', id);
      } catch (postError) {
        console.error('Failed to delete posts for deleted activity:', postError);
      }
    }

    return deleted;
  }

  async getByProjectId(projectId: string): Promise<Activity[]> {
    const result = await this.db.query(
      'SELECT * FROM activities WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
      [projectId]
    );

    return await Promise.all(
      result.rows.map(async (row) => {
        if (row.metadata) {
          let metadata: ActivityMetadata = {};
          try {
            metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
          } catch {
            metadata = {};
          }
          row.projectID = row.project_id || metadata.projectID;
          row.start_date = metadata.start_date || null;
          row.finish_date = metadata.finish_date || null;
          row.end_date = metadata.end_date || null;
          row.coordinator = metadata.coordinator || null;
          row.coordinator_id = metadata.coordinator_id || null;
          row.assignments = await this.enrichAssignmentsWithUsers(metadata.assignments || []);
          row.documents = metadata.documents || [];
          row.acl = row.acl || metadata.acl || {};
          row.schedule = { ...(metadata.schedule || {}), ...(row.schedule || {}) };
          row.image_album = metadata.image_album || [];
        }
        row.status = row.status || 'active';
        row.visibility = row.visibility || 'public';
        row.progress = this.calculateProgress(row);
        ensureSchedule(row);

        if (row.projectID) {
          const projectResult = await this.db.query(
            'SELECT schedule, metadata FROM projects WHERE id = $1 AND deleted_at IS NULL',
            [row.projectID]
          );
          let projectSchedule = projectResult.rows[0]?.schedule || {};
          const projectMetadata = projectResult.rows[0]?.metadata || {};
          if (projectMetadata && typeof projectMetadata === 'object' && projectMetadata.schedule) {
            let metadataSchedule = projectMetadata.schedule;
            if (typeof metadataSchedule === 'string') {
              try { metadataSchedule = JSON.parse(metadataSchedule); } catch { metadataSchedule = {}; }
            }
            if ((!projectSchedule || !Array.isArray(projectSchedule.milestones) || projectSchedule.milestones.length === 0) &&
                Array.isArray(metadataSchedule.milestones) && metadataSchedule.milestones.length > 0) {
              projectSchedule = { ...projectSchedule, milestones: metadataSchedule.milestones };
            }
            const metadataMap = metadataSchedule.activityMilestoneMap;
            if (metadataMap && typeof metadataMap === 'object') {
              projectSchedule = {
                ...(projectSchedule || {}),
                activityMilestoneMap: {
                  ...(metadataMap || {}),
                  ...(projectSchedule.activityMilestoneMap || {}),
                },
              };
            }
          }

          const activityMilestoneMap = projectSchedule?.activityMilestoneMap || {};
          const mappedValue = activityMilestoneMap[row.id];

          if (mappedValue !== undefined && mappedValue !== null && mappedValue !== '') {
            const projectMilestones = Array.isArray(projectSchedule?.milestones) ? projectSchedule.milestones : [];
            let milestoneId: string | null = null;

            if (typeof mappedValue === 'number') {
              milestoneId = projectMilestones[mappedValue] ? String(projectMilestones[mappedValue].id) : null;
            } else {
              const mappedStr = String(mappedValue);
              if (/^\d+$/.test(mappedStr)) {
                const idx = Number(mappedStr);
                milestoneId = projectMilestones[idx] ? String(projectMilestones[idx].id) : null;
              } else {
                const mObj = projectMilestones.find((m: { id?: string | number }) => String(m.id) === mappedStr);
                milestoneId = mObj ? String(mObj.id) : null;
              }
            }

            if (milestoneId && projectMilestones.length > 0) {
              const milestone = projectMilestones.find((m: { id?: string | number }) => String(m.id) === String(milestoneId));
              if (milestone) {
                const currentMilestones = Array.isArray(row.schedule.milestones) ? row.schedule.milestones : [];
                row.schedule.milestones = [
                  { ...milestone, current: true },
                  ...currentMilestones.filter((m: { id?: string | number }) => String(m.id) !== String(milestone.id))
                ];
              }
            }
          } else {
            const localMilestones = Array.isArray(row.schedule.milestones) ? row.schedule.milestones : [];
            const firstLocal = localMilestones[0];
            if (firstLocal && firstLocal.id) {
              const currentMilestones = Array.isArray(row.schedule.milestones) ? row.schedule.milestones : [];
              row.schedule.milestones = [
                { ...firstLocal, current: true },
                ...currentMilestones.filter((m: { id?: string | number }) => String(m.id) !== String(firstLocal.id))
              ];
            }
          }
        }

        return row;
      })
    );
  }

  async getFeed(filters: ActivityFilters = {}): Promise<Activity[]> {
    const feedFilters: ActivityFilters = { ...filters, visibility: 'public' };
    return this.getAll(feedFilters);
  }

  async getPopular(limit: number = 20): Promise<Activity[]> {
    const result = await this.db.query(
      `SELECT a.*, COUNT(l.id) as likes_count FROM activities a
       LEFT JOIN likes l ON l.entity_type = 'activity' AND l.entity_id = a.id
       WHERE a.visibility = 'public' AND a.deleted_at IS NULL
       GROUP BY a.id
       ORDER BY likes_count DESC, a.created_at DESC
        LIMIT $1`,
      [limit]
    );

    return result.rows.map((row) => {
      if (row.metadata) {
        let metadata: ActivityMetadata = {};
        try {
          metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
        } catch {
          metadata = {};
        }
        row.projectID = row.project_id || metadata.projectID;
        row.start_date = metadata.start_date || null;
        row.finish_date = metadata.finish_date || null;
        row.end_date = metadata.end_date || null;
        row.coordinator = metadata.coordinator || null;
        row.coordinator_id = metadata.coordinator_id || null;
        row.assignments = metadata.assignments || [];
        row.documents = metadata.documents || [];
        row.acl = row.acl || metadata.acl || {};
        row.schedule = { ...(metadata.schedule || {}), ...(row.schedule || {}) };
        row.image_album = metadata.image_album || [];
        row.createdAt = row.created_at;
        row.updatedAt = row.updated_at;
        row.likes = parseInt(row.likes_count || '0', 10);
        row.status = row.status || 'active';
        row.visibility = row.visibility || 'public';
      }
      row.progress = this.calculateProgress(row);
      ensureSchedule(row);
      return row;
    });
  }

  async getByUser(userId: string, filters: ActivityFilters = {}): Promise<Activity[]> {
    const userFilters: ActivityFilters = { ...filters, creator_id: userId };
    return this.getAll(userFilters);
  }

  async getByDomain(domain: string, filters: ActivityFilters = {}): Promise<Activity[]> {
    const projectResult = await this.db.query(
      'SELECT id FROM projects WHERE project_domain = $1 AND deleted_at IS NULL',
      [domain]
    );

    const projectIds = projectResult.rows.map((row) => row.id);
    if (projectIds.length === 0) {
      return [];
    }

    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    conditions.push(`project_id = ANY($${paramIndex})`);
    params.push(projectIds);
    paramIndex++;

    if (filters.visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(filters.visibility);
      paramIndex++;
    }

    if (filters.search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(filters.search);
      paramIndex++;
    }

    conditions.push(`deleted_at IS NULL`);

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const page = Math.max(1, parseInt(String(filters.page), 10) || 1);
    const limit = Math.max(1, parseInt(String(filters.limit), 10) || 20);
    const offset = (page - 1) * limit;

    const query = `
      SELECT * FROM activities
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return result.rows.map((row) => {
      if (row.metadata) {
        let metadata: ActivityMetadata = {};
        try {
          metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
        } catch {
          metadata = {};
        }
        row.projectID = row.project_id || metadata.projectID;
        row.start_date = metadata.start_date || null;
        row.finish_date = metadata.finish_date || null;
        row.end_date = metadata.end_date || null;
        row.coordinator = metadata.coordinator || null;
        row.coordinator_id = metadata.coordinator_id || null;
        row.assignments = metadata.assignments || [];
        row.documents = metadata.documents || [];
        row.acl = row.acl || metadata.acl || {};
        row.schedule = { ...(metadata.schedule || {}), ...(row.schedule || {}) };
        row.image_album = metadata.image_album || [];
        row.createdAt = row.created_at;
        row.updatedAt = row.updated_at;
      }
        row.status = row.status || 'active';
      row.visibility = row.visibility || 'public';
      row.progress = this.calculateProgress(row);
      ensureSchedule(row);
      return row;
    });
  }

  async getDocuments(activityId: string) {
    const tableResult = await this.db.query(
      'SELECT * FROM documents WHERE activity_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
      [activityId]
    );

    if (tableResult.rows.length > 0) {
      return tableResult.rows.map((row) => ({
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
    }

    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }
    return Array.isArray(activity.metadata?.documents) ? activity.metadata.documents : [];
  }

  async addAlbumImage(activityId: string, filename: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAlbum = Array.isArray(activity.image_album) ? activity.image_album : [];
    const updatedAlbum = [...currentAlbum, filename];

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{image_album}', JSON.stringify(updatedAlbum), activityId]
    );

    const updatedActivity = await this.getById(activityId);
    if (updatedActivity) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: updatedActivity
      });
    }

    return updatedAlbum;
  }

  async removeAlbumImage(activityId: string, imageUrl: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAlbum = Array.isArray(activity.image_album) ? activity.image_album : [];
    const updatedAlbum = currentAlbum.filter((item) => {
      const itemUrl = typeof item === 'string' ? item : item?.url;
      return itemUrl !== imageUrl;
    });

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{image_album}', JSON.stringify(updatedAlbum), activityId]
    );

    try {
      const mediaResult = await this.db.query(
        'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
        [imageUrl]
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
        [imageUrl]
      );
    } catch (err) {
      console.error('Failed to delete media file record:', err);
    }

    const updatedActivity = await this.getById(activityId);
    if (updatedActivity) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: updatedActivity
      });
    }

    return updatedAlbum;
  }

  async promoteToCover(activityId: string, imageUrl: string): Promise<Activity | null> {
    const result = await this.db.query(
      'UPDATE activities SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [imageUrl, activityId]
    );

    if (!result.rows[0]) {
      return null;
    }

    const activity = await this.getById(activityId);
    if (activity) {
      await this.smartPostService.upsertEntityPost({
        type: 'cover_changed',
        entityData: activity
      });
    }

    return activity;
  }

  async uploadCover(activityId: string, coverUrl: string, uploadedBy: string, fileInfo?: { path: string; originalName: string; mimeType: string; size: number }, deleteOldCover = false): Promise<Activity | null> {
    let oldCoverUrl: string | null = null;
    let oldMediaFilePath: string | null = null;

    if (deleteOldCover) {
      const currentActivity = await this.getById(activityId);
      if (currentActivity?.cover_image_url) {
        oldCoverUrl = currentActivity.cover_image_url;
        try {
          const mediaResult = await this.db.query(
            'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
            [oldCoverUrl]
          );
          oldMediaFilePath = mediaResult.rows[0]?.file_path || null;
        } catch (err) {
          console.error('Failed to lookup old cover media record:', err);
        }
      }
    }

    const result = await this.db.query(
      'UPDATE activities SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [coverUrl, activityId]
    );

    if (!result.rows[0]) {
      return null;
    }

    if (fileInfo) {
      try {
        await this.db.query(
          `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, activity_id, is_public)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            fileInfo.originalName,
            path.basename(fileInfo.path),
            fileInfo.mimeType,
            fileInfo.size,
            'image',
            'local',
            fileInfo.path,
            coverUrl,
            uploadedBy,
            activityId,
            true,
          ]
        );
      } catch (err) {
        console.error('Failed to insert cover into media_files:', err);
      }
    }

    if (deleteOldCover && oldCoverUrl) {
      const relativePath = oldCoverUrl.startsWith('/uploads/')
        ? oldCoverUrl.slice('/uploads/'.length)
        : oldCoverUrl.startsWith('/media/')
        ? oldCoverUrl.slice('/media/'.length)
        : oldCoverUrl;
      const targetPath = oldMediaFilePath || path.resolve(UPLOADS_ROOT, relativePath);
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
    }

    const activity = await this.getById(activityId);
    if (activity) {
      await this.smartPostService.upsertEntityPost({
        type: 'cover_changed',
        entityData: activity
      });
    }

    return activity;
  }

  async removeCoverImage(activityId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      return null;
    }

    const coverUrl = activity.cover_image_url;

    const result = await this.db.query(
      'UPDATE activities SET cover_image_url = NULL, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING cover_image_url',
      [activityId]
    );

    if (coverUrl) {
      let filePath: string | null = null;
      try {
        const mediaResult = await this.db.query(
          'SELECT file_path FROM media_files WHERE file_url = $1 AND deleted_at IS NULL',
          [coverUrl]
        );
        filePath = mediaResult.rows[0]?.file_path || null;
      } catch (err) {
        console.error('Failed to lookup cover media record:', err);
      }

      if (!filePath) {
        try {
          const relativePath = coverUrl.startsWith('/uploads/')
            ? coverUrl.slice('/uploads/'.length)
            : coverUrl.startsWith('/media/')
            ? coverUrl.slice('/media/'.length)
            : coverUrl;
          filePath = path.resolve(UPLOADS_ROOT, relativePath);
        } catch (err) {
          console.error('Failed to compute cover file path:', err);
        }
      }

      if (filePath) {
        try {
          await fs.unlink(filePath);
        } catch (err) {
          console.error('Failed to delete physical cover file:', err);
        }
      }

      try {
        await this.db.query(
          'DELETE FROM media_files WHERE file_url = $1',
          [coverUrl]
        );
      } catch (err) {
        console.error('Failed to soft-delete cover media record:', err);
      }
    }

    const updatedActivity = await this.getById(activityId);
    if (updatedActivity) {
      await this.smartPostService.upsertEntityPost({
        type: 'cover_changed',
        entityData: updatedActivity
      });
    }

    return result.rows[0]?.cover_image_url;
  }

  async saveActivityMedia(activityId: string, mediaUrl: string, uploadedBy: string, fileInfo: { path: string; originalName: string; mimeType: string; size: number }): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO media_files (original_name, file_name, mime_type, file_size, file_type, storage_type, file_path, file_url, uploaded_by, activity_id, is_public)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          fileInfo.originalName,
          path.basename(fileInfo.path),
          fileInfo.mimeType,
          fileInfo.size,
          fileInfo.mimeType.startsWith('video/') ? 'video' : 'image',
          'local',
          fileInfo.path,
          mediaUrl,
          uploadedBy,
          activityId,
          true,
        ]
      );
    } catch (err) {
      console.error('Failed to insert activity media record:', err);
    }

    const activity = await this.getById(activityId);
    if (activity) {
      await this.smartPostService.upsertEntityPost({
        type: 'media_changed',
        entityData: activity
      });
    }
  }

  async getACL(activityId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }
    return activity.acl || {};
  }

  async getAssignments(activityId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }
    return Array.isArray(activity.assignments) ? activity.assignments : [];
  }

  async getComments(activityId: string) {
    if (!activityId) {
      throw new Error('Activity not found');
    }
    return await this.interactionService.getComments('activity', activityId);
  }

  async addLaborRow(activityId: string, data: { project_id?: string; assignment_id?: string; user_id?: string; user_name?: string; date?: string; hours?: number; description?: string; [key: string]: unknown }) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const laborRow = {
      id: uuidv4(),
      project_id: activity.projectID || data.project_id || null,
      activity_id: activityId,
      assignment_id: data.assignment_id || null,
      user_id: data.user_id || null,
      user_name: data.user_name || 'User',
      date: data.date || new Date().toISOString().split('T')[0],
      hours: data.hours || 0,
      description: data.description || '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const existingLaborRows: Record<string, unknown>[] = Array.isArray(activity.metadata?.laborRows) ? activity.metadata.laborRows : [];
    const updatedLaborRows = [...existingLaborRows, laborRow];

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{laborRows}', JSON.stringify(updatedLaborRows), activityId]
    );

    return laborRow;
  }

  async getLaborRows(activityId: string) {
    const result = await this.db.query(
      'SELECT * FROM labor_rows WHERE activity_id = $1 AND deleted_at IS NULL ORDER BY date DESC, created_at DESC',
      [activityId]
    );
    return result.rows;
  }

  async updateLaborRow(id: string, data: Record<string, unknown>) {
    const existing = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [id]);

    if (!existing.rows[0]) {
      return null;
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
    params.push(id);

    const query = `UPDATE labor_rows SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
    const result = await this.db.query(query, params);
    return result.rows[0];
  }

  async deleteLaborRow(id: string): Promise<boolean> {
    const existing = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [id]);

    if (!existing.rows[0]) {
      return false;
    }

    const result = await this.db.query('DELETE FROM labor_rows WHERE id = $1', [id]);
    return !!result.rowCount && result.rowCount > 0;
  }

   async updateVisibility(id: string, visibility: 'public' | 'private' | 'hidden'): Promise<Activity | null> {
    const result = await this.db.query(
      'UPDATE activities SET visibility = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [visibility, id]
    );

    const updated = result.rows[0] || null;
    if (updated && updated.description) {
      try {
        updated.description = typeof updated.description === 'string' ? JSON.parse(updated.description) : updated.description;
      } catch {
        updated.description = { Objectives: String(updated.description) };
      }
    }
    return updated;
  }

  async count(filters: ActivityFilters = {}, viewerId?: string): Promise<number> {
    const { projectID, project_id, visibility, creator_id, parent_activity_id, search, participated_user_id } = filters;
    const conditions: string[] = [];
    const params: unknown[] = [];
    let paramIndex = 1;

    const projectFilter = projectID || project_id;
    if (projectFilter) {
      conditions.push(`project_id = $${paramIndex}`);
      params.push(projectFilter);
      paramIndex++;
    }

    if (visibility) {
      conditions.push(`visibility = $${paramIndex}`);
      params.push(visibility);
      paramIndex++;
    }

    if (creator_id) {
      conditions.push(`creator_id = $${paramIndex}`);
      params.push(creator_id);
      paramIndex++;
    }

    if (parent_activity_id) {
      conditions.push(`parent_activity_id = $${paramIndex}`);
      params.push(parent_activity_id);
      paramIndex++;
    }

    if (search) {
      conditions.push(`search_vector @@ plainto_tsquery($${paramIndex})`);
      params.push(search);
      paramIndex++;
    }

    if (participated_user_id) {
      conditions.push(`metadata->'assignments' @> $${paramIndex}::jsonb`);
      params.push(JSON.stringify([{ targetUserId: participated_user_id }]));
      paramIndex++;
    }

    if (!creator_id) {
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

    const query = `SELECT COUNT(*) as count FROM activities ${whereClause}`;
    const result = await this.db.query(query, params);

    return parseInt(result.rows[0].count, 10);
  }

  async addDocument(activityId: string, document: ActivityDocumentData) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const docId = document?.id || uuidv4();
    const fileUrl = document?.file || document?.file_url || document?.url || null;
    const title = document?.title || document?.name || 'Untitled';
    const fileName = document?.fileName || document?.file_name || (fileUrl ? fileUrl.split('/').pop() : null) || document?.original_name || null;
    const mimeType = document?.mimeType || document?.mime_type || null;
    const fileSize = document?.fileSize || document?.file_size || null;
    const description = document?.description || null;
    const visibility = document?.visibility || 'public';

    try {
      await this.db.query(
        `INSERT INTO documents (file_url, title, visibility, viewers, uploaded_by, project_id, activity_id, resource_id, file_name, mime_type, file_size, description, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
         ON CONFLICT DO NOTHING`,
        [fileUrl, title, visibility, [], document?.uploadedBy || null, activity.projectID || null, activityId, null, fileName, mimeType, fileSize, description]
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

    const currentDocs = Array.isArray(activity.metadata?.documents) ? activity.metadata.documents : [];
    const updatedDocs = [...currentDocs, normalizedDocument];

    const result = await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING metadata->$1 as documents',
      ['{documents}', JSON.stringify(updatedDocs), activityId]
    );

    const updatedActivity = await this.getById(activityId);
    if (updatedActivity) {
      // Documents changes don't create posts per new SmartPost requirements
    }

    return result.rows[0]?.documents || updatedDocs;
  }

  async removeDocument(activityId: string, docId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    let fileUrl: string | null = null;

    try {
      const docResult = await this.db.query(
        `SELECT file_url FROM documents WHERE activity_id = $1 AND (id = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL`,
        [activityId, docId]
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
        const currentDocs = Array.isArray(activity.metadata?.documents) ? activity.metadata.documents : [];
        const match = currentDocs.find(
          (d: { id?: string; file?: string; file_url?: string }) => String(d?.id || d?.file || '') === String(docId) || String(d?.file || '') === String(docId)
        );
        if (match?.file || match?.file_url) {
          fileUrl = (match.file || match.file_url) as string;
        }
      } catch (err) {
        console.error('Failed to look up document file URL from activity metadata:', err);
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
        `UPDATE documents SET deleted_at = NOW() WHERE activity_id = $1 AND (id = $2 OR file_url = $2 OR file_name = $2) AND deleted_at IS NULL`,
        [activityId, docId]
      );
    } catch (err) {
      console.error('Failed to soft-delete document from documents table:', err);
    }

    const currentDocs = Array.isArray(activity.metadata?.documents) ? activity.metadata.documents : [];
    const updatedDocs = currentDocs.filter((d: { id?: string; file?: string }) => String(d.id || d.file || d) !== String(docId));

    const result = await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL RETURNING metadata->$1 as documents',
      ['{documents}', JSON.stringify(updatedDocs), activityId]
    );

    const updatedActivity = await this.getById(activityId);
    if (updatedActivity) {
      // Documents changes don't create posts per new SmartPost requirements
    }

    return result.rows[0]?.documents || updatedDocs;
  }

  async updateSchedule(activityId: string, schedule: ActivitySchedule) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    // Create activity object with new schedule
    const activityObj = { ...activity, schedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    // Update with normalized schedule
    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    // Also update finish dates if they changed
    if (activityObj.finish_date || activityObj.end_date) {
      await this.db.query(
        'UPDATE activities SET metadata = COALESCE(metadata, \'{}\'::jsonb) || $1::jsonb, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify({
          start_date: activityObj.start_date,
          finish_date: activityObj.finish_date,
          end_date: activityObj.end_date
        }), activityId]
      );
    }

    return activityObj.schedule;
  }

  async addMilestone(activityId: string, milestone: Milestone) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const newMilestone = {
      id: milestone.id || uuidv4(),
      name: milestone.name || '',
      wbsId: milestone.wbsId || null,
      plannedDate: milestone.plannedDate || null,
      actualDate: milestone.actualDate || null,
      status: milestone.status || 'planned',
      critical: false,
      notes: milestone.notes || '',
      assignees: Array.isArray(milestone.assignees) ? milestone.assignees : [],
    };

    const updatedSchedule = {
      ...currentSchedule,
      milestones: [...(currentSchedule.milestones || []), newMilestone],
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    return newMilestone;
  }

  async updateMilestone(activityId: string, milestoneId: string, data: Partial<Milestone>) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const updatedMilestones = (currentSchedule.milestones || []).map((m) =>
      String(m.id) === String(milestoneId) ? { ...m, ...data } : m
    );

    const updatedSchedule = {
      ...currentSchedule,
      milestones: updatedMilestones,
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    return data;
  }

  async deleteMilestone(activityId: string, milestoneId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const updatedMilestones = (currentSchedule.milestones || []).filter(
      (m) => String(m.id) !== String(milestoneId)
    );

    const updatedSchedule = {
      ...currentSchedule,
      milestones: updatedMilestones,
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    return activityObj.schedule;
  }

  async addTask(activityId: string, task: Task) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const newTask = {
      id: task.id || uuidv4(),
      name: task.name || '',
      wbsId: task.wbsId || null,
      startDate: task.startDate || null,
      endDate: task.endDate || null,
      actualDate: task.actualDate || null,
      status: task.status || 'planned',
      notes: task.notes || '',
      assignees: Array.isArray(task.assignees) ? task.assignees : [],
    };

    const updatedSchedule = {
      ...currentSchedule,
      tasks: [...(currentSchedule.tasks || []), newTask],
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    // Also update finish dates if they changed
    if (activityObj.finish_date || activityObj.end_date) {
      await this.db.query(
        'UPDATE activities SET metadata = COALESCE(metadata, \'{}\'::jsonb) || $1::jsonb, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify({
          start_date: activityObj.start_date,
          finish_date: activityObj.finish_date,
          end_date: activityObj.end_date
        }), activityId]
      );
    }

    return newTask;
  }

  async updateTask(activityId: string, taskId: string, data: Partial<Task>) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const updatedTasks = (currentSchedule.tasks || []).map((t) =>
      String(t.id) === String(taskId) ? { ...t, ...data } : t
    );

    const updatedSchedule = {
      ...currentSchedule,
      tasks: updatedTasks,
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    // Also update finish dates if they changed
    if (activityObj.finish_date || activityObj.end_date) {
      await this.db.query(
        'UPDATE activities SET metadata = COALESCE(metadata, \'{}\'::jsonb) || $1::jsonb, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify({
          start_date: activityObj.start_date,
          finish_date: activityObj.finish_date,
          end_date: activityObj.end_date
        }), activityId]
      );
    }

    return data;
  }

  async deleteTask(activityId: string, taskId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentSchedule = activity.schedule || { milestones: [], tasks: [] };
    const updatedTasks = (currentSchedule.tasks || []).filter(
      (t) => String(t.id) !== String(taskId)
    );

    const updatedSchedule = {
      ...currentSchedule,
      tasks: updatedTasks,
    };

    // Normalize schedule
    const activityObj = { ...activity, schedule: updatedSchedule };
    ensureSchedule(activityObj);
    adjustActivityRootFinishFromTasks(activityObj);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{schedule}', JSON.stringify(activityObj.schedule), activityId]
    );

    // Also update finish dates if they changed
    if (activityObj.finish_date || activityObj.end_date) {
      await this.db.query(
        'UPDATE activities SET metadata = COALESCE(metadata, \'{}\'::jsonb) || $1::jsonb, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
        [JSON.stringify({
          start_date: activityObj.start_date,
          finish_date: activityObj.finish_date,
          end_date: activityObj.end_date
        }), activityId]
      );
    }

    return activityObj.schedule;
  }

  async updateACL(activityId: string, acl: { view?: string[]; edit?: string[]; delete?: string[] }) {
    const result = await this.db.query(
      'UPDATE activities SET acl = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL RETURNING acl',
      [acl, activityId]
    );
    return result.rows[0]?.acl || acl;
  }

  async updateAssignment(activityId: string, assignment: Partial<ActivityAssignment> & { targetUserId?: string }) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAssignments = Array.isArray(activity.assignments) ? activity.assignments : [];
    const updatedAssignments = currentAssignments.map((a) =>
      String(a.targetUserId) === String(assignment.targetUserId) ? { ...a, ...assignment } : a
    );

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3 AND deleted_at IS NULL',
      ['{assignments}', JSON.stringify(updatedAssignments), activityId]
    );

    return updatedAssignments;
  }

  async addAssignment(activityId: string, assignmentData: {
    targetUserId?: string;
    targetEmail?: string;
    role: 'creator' | 'coordinator' | 'member';
    assignment?: {
      masking?: 'public' | 'private' | 'rejected';
      targetUserId?: string;
    };
    masking?: 'public' | 'private' | 'rejected';
    name?: string;
    category?: string;
    displayRole?: string;
    roleStartDate?: string | null;
    roleEndDate?: string | null;
    description?: string;
  }) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAssignments = Array.isArray(activity.assignments) ? activity.assignments : [];
    const normalizedRole = String(assignmentData.role || '').toLowerCase();

    if (normalizedRole === 'coordinator') {
      const existingCoordinator = currentAssignments.find((a) => String(a.role || '').toLowerCase() === 'coordinator');
      const newUserId = assignmentData.targetUserId;
      if (existingCoordinator && String(existingCoordinator.targetUserId || '') !== String(newUserId || '')) {
        throw new Error('Activity already has a coordinator. Use transfer to change coordinator.');
      }
    }

    const existingSameRole = currentAssignments.find((a) =>
      String(a.targetUserId || '') === String(assignmentData.targetUserId || '') &&
      Boolean(assignmentData.targetUserId) &&
      String(a.role || '').toLowerCase() === normalizedRole &&
      String(a.displayRole || a.role || '').toLowerCase() === String(assignmentData.displayRole || assignmentData.role || '').toLowerCase()
    );
    if (existingSameRole) {
      throw new Error('User already has this role in activity');
    }

    const newAssignment = {
      id: uuidv4(),
      role: assignmentData.role,
      assignment: {
        masking: assignmentData.assignment?.masking || assignmentData.masking || 'private',
        targetUserId: assignmentData.assignment?.targetUserId || assignmentData.targetUserId,
        updatedAt: new Date().toISOString(),
      },
      targetUserId: assignmentData.targetUserId,
      targetEmail: assignmentData.targetEmail,
      name: assignmentData.name || assignmentData.targetEmail || '',
      category: assignmentData.category || 'team',
      displayRole: assignmentData.displayRole || assignmentData.role,
      ...normalizeTeamMemberDetails(assignmentData),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    let updatedAssignments = [...currentAssignments];
    if (normalizedRole === 'coordinator') {
      updatedAssignments = currentAssignments.filter((a) => String(a.role || '').toLowerCase() !== 'coordinator');
    }
    updatedAssignments.push(newAssignment);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3',
      ['{assignments}', JSON.stringify(updatedAssignments), activityId]
    );

    return {
      ...newAssignment,
      assignment: {
        ...newAssignment.assignment,
        masking: normalizeMaskingState(newAssignment.assignment?.masking),
      },
    };
  }

  async transferActivityCoordinator(activityId: string, newCoordinatorId: string, currentCoordinatorId: string, assignedByUserId?: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAssignments = Array.isArray(activity.assignments) ? activity.assignments : [];
    const currentCoordinator = currentAssignments.find((a) => String(a.role || '').toLowerCase() === 'coordinator');

    if (!currentCoordinator) {
      throw new Error('Activity has no coordinator');
    }

    if (String(currentCoordinator.targetUserId || '') !== String(currentCoordinatorId)) {
      throw new Error('Only the current coordinator can transfer coordinator role');
    }

    const updatedAssignments = currentAssignments.map((a) => {
      if (String(a.role || '').toLowerCase() === 'coordinator') {
        return {
          ...a,
          targetUserId: newCoordinatorId,
          assignment: {
            ...a.assignment,
            targetUserId: newCoordinatorId,
            masking: String(newCoordinatorId) === String(currentCoordinatorId)
              ? a.assignment?.masking || 'public'
              : String(newCoordinatorId) === String(assignedByUserId || '') ? 'public' : 'private',
          },
          updatedAt: new Date().toISOString(),
        };
      }
      return a;
    });

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3',
      ['{assignments}', JSON.stringify(updatedAssignments), activityId]
    );

    return this.getById(activityId);
  }

  async updateAssignmentMasking(activityId: string, assignmentId: string, masking: string, userId?: string) {
    const normalizedMasking = normalizeMaskingState(masking);
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAssignments = Array.isArray(activity.assignments) ? activity.assignments : [];
    const updatedAssignments = currentAssignments.map((assignment) => {
      if (String(assignment.targetUserId) === String(userId) || String(assignment.id) === String(assignmentId)) {
        return {
          ...assignment,
          assignment: {
            ...assignment.assignment,
            masking: normalizedMasking,
            targetUserId: assignment.targetUserId || assignment.assignment?.targetUserId,
            updatedAt: new Date().toISOString(),
          },
          updatedAt: new Date().toISOString(),
        };
      }
      return assignment;
    });

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3',
      ['{assignments}', JSON.stringify(updatedAssignments), activityId]
    );

    return updatedAssignments.map((a) => ({
      ...a,
      assignment: {
        ...a.assignment,
        masking: normalizeMaskingState(a.assignment?.masking || a.masking),
      },
    }));
  }

  async removeAssignment(activityId: string, assigneeId: string) {
    const activity = await this.getById(activityId);
    if (!activity) {
      throw new Error('Activity not found');
    }

    const currentAssignments = Array.isArray(activity.assignments) ? activity.assignments : [];
    const target = String(assigneeId || '');
    let removeIndex = currentAssignments.findIndex(
      (assignment) => assignment?.id && String(assignment.id) === target
    );
    if (removeIndex === -1) {
      removeIndex = currentAssignments.findIndex((assignment) =>
        [assignment?.targetUserId, assignment?.assignment?.targetUserId, assignment?.userId, assignment?.user?.id].some(
          (id) => id && String(id) === target
        )
      );
    }
    const updatedAssignments =
      removeIndex === -1
        ? currentAssignments
        : currentAssignments.filter((_: unknown, index: number) => index !== removeIndex);

    await this.db.query(
      'UPDATE activities SET metadata = jsonb_set(COALESCE(metadata, \'{}\'::jsonb), $1, $2::jsonb), updated_at = NOW() WHERE id = $3',
      ['{assignments}', JSON.stringify(updatedAssignments), activityId]
    );

    return updatedAssignments;
  }

  private async validateActivityDatesAgainstProject(projectId: string | null | undefined, data: CreateActivityData | UpdateActivityData): Promise<void> {
    if (!projectId) return;

    const projectResult = await this.db.query(
      'SELECT planned_start_date, planned_finish_date, actual_start_date, actual_finish_date, schedule FROM projects WHERE id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    if (!projectResult.rows[0]) return;

    const project = projectResult.rows[0];
    let schedule = project.schedule;
    if (typeof schedule === 'string') {
      try { schedule = JSON.parse(schedule); } catch { schedule = {}; }
    }

    const projectStartCandidates = [project.planned_start_date, project.actual_start_date, schedule?.plannedStartDate].filter(Boolean);
    const projectEndCandidates = [project.planned_finish_date, project.actual_finish_date, schedule?.plannedFinishDate].filter(Boolean);

    if (projectStartCandidates.length === 0 || projectEndCandidates.length === 0) return;

    const projectStart = new Date(Math.min(...projectStartCandidates.map((d) => new Date(d).getTime()).filter((t) => !isNaN(t))));
    const projectEnd = new Date(Math.max(...projectEndCandidates.map((d) => new Date(d).getTime()).filter((t) => !isNaN(t))));

    if (isNaN(projectStart.getTime()) || isNaN(projectEnd.getTime())) return;

    const toDate = (d: string | Date | null | undefined): Date | null => {
      if (!d) return null;
      if (d instanceof Date) return d;
      const parsed = new Date(d);
      return isNaN(parsed.getTime()) ? null : parsed;
    };

    const datesToCheck: (string | Date | null | undefined)[] = [
      data.planned_start_date,
      data.planned_finish_date,
      data.start_date,
      data.finish_date,
      data.actual_start_date,
      data.actual_finish_date,
      data.schedule?.plannedStartDate,
      data.schedule?.plannedFinishDate,
      data.schedule?.actualStartDate,
      data.schedule?.actualFinishDate,
    ];

    for (const date of datesToCheck) {
      const parsed = toDate(date);
      if (parsed && (parsed < projectStart || parsed > projectEnd)) {
        throw new AppError(`Activity date must be within the project timeline (${projectStart.toISOString().split('T')[0]} to ${projectEnd.toISOString().split('T')[0]}). Please select a date within the project or edit the project start/end dates. / تاریخ فعالیت باید در بازه تاریخ پروژه (${projectStart.toISOString().split('T')[0]} تا ${projectEnd.toISOString().split('T')[0]}) باشد. لطفاً تاریخی در محدوده پروژه انتخاب کنید یا تاریخ شروع و پایان پروژه را ویرایش کنید.`, 400, 'VALIDATION_ERROR');
      }
    }
  }

  private async updateProjectScheduleWithActivity(projectId: string, _activity: Activity): Promise<void> {
    // Get current project and all activities
    const projectResult = await this.db.query(
      'SELECT * FROM projects WHERE id = $1',
      [projectId]
    );

    if (!projectResult.rows[0]) {
      return;
    }

    const project = projectResult.rows[0];
    const activitiesResult = await this.db.query(
      'SELECT * FROM activities WHERE project_id = $1 AND deleted_at IS NULL',
      [projectId]
    );

    const allActivities = activitiesResult.rows.map((row) => {
      if (row.metadata) {
        let metadata: ActivityMetadata = {};
        try {
          metadata = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
        } catch {
          metadata = {};
        }
        const mapped = {
          ...row,
          ...metadata,
          projectID: row.project_id || metadata.projectID,
          start_date: metadata.start_date || null,
          finish_date: metadata.finish_date || null,
          end_date: metadata.end_date || null,
        };
        ensureSchedule(mapped);
        return mapped;
      }
      ensureSchedule(row);
      return row;
    });

    // Ensure project schedule
    ensureSchedule(project);

    // Adjust project planned finish to latest activity
    const finishChanged = adjustProjectPlannedFinishToLatestActivity(project, allActivities);

    // Adjust project planned start to earliest activity
    const startChanged = adjustProjectPlannedStartToEarliestActivity(project, allActivities);

    // Recompute milestone dates if needed
    recomputeMilestoneDatesForProject(project, allActivities);

    // Update project if any changes occurred
    if (finishChanged || startChanged) {
      await this.db.query(
        'UPDATE projects SET schedule = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(project.schedule), projectId]
      );
    }
  }

  private buildActivityChangeDescription(changedFields: string[], _data: Record<string, unknown>): string {
    const labels: Record<string, string> = {
      title: 'title',
      description: 'description',
      visibility: 'visibility',
      status: 'status',
      planned_start_date: 'dates',
      planned_finish_date: 'dates',
      actual_start_date: 'dates',
      actual_finish_date: 'dates',
      parent_activity_id: 'parent activity',
      location_lat: 'location',
      location_lng: 'location',
      location_address: 'location',
      cover_image_url: 'cover image',
      image_album: 'media',
      documents: 'documents',
      schedule: 'schedule',
      acl: 'permissions',
      assignments: 'assignments',
      coordinator: 'coordinator',
      coordinator_id: 'coordinator',
    };

    const uniqueLabels = Array.from(
      new Set(
        changedFields
          .map((f) => labels[f] || f)
          .filter((label, idx, arr) => arr.indexOf(label) === idx)
      )
    );

    if (uniqueLabels.length === 0) return '';
    return `Activity updated: ${uniqueLabels.join(', ')}`;
  }
}

export default ActivityService;
