import { Pool } from 'pg';
import { getDatabase } from '@shared/database/connection';
import * as fs from 'fs';
import { getUserDisplayName } from '@shared/services/masking.service';
import { i18nService } from '@shared/i18n/i18n.service';
import { ProjectTeamMember } from '../types/project.types';
import { ResourceUser } from '../types/resource.types';

interface ChangeDetails {
  action?: string;
  userName?: string;
  userEmail?: string;
  mediaUrl?: string;
  role?: string;
  documentTitle?: string;
  field?: string;
  oldValue?: unknown;
  newValue?: unknown;
  [key: string]: unknown;
}

interface EntityData {
  id?: string;
  creator_id?: string;
  creatorEmail?: string;
  cover_image_url?: string | null;
  visibility?: string;
  projectname?: string;
  title?: string;
  name?: string;
  servicename?: string;
  type?: string;
  project_id?: string;
  activity_id?: string;
  image_album?: unknown[];
  media_urls?: unknown[];
  status?: string;
  metadata?: Record<string, unknown>;
}

interface SmartPost {
  id: string;
  status?: string;
  approval_status?: string;
  entity_id?: string;
  entity_type?: string;
  entity_data?: { title?: string; [key: string]: unknown } | null;
  project_name?: string;
  activity_name?: string;
  project_id?: string;
  activity_id?: string;
  user_id?: string;
  [key: string]: unknown;
}

interface PostTriggerEvent {
  type: 'entity_created' | 'cover_changed' | 'media_changed' | 'resource_for_sale';
  entityData: EntityData;
  changeDetails?: ChangeDetails;
}

interface PrimaryRoleInfo {
  userId: string;
  role: 'owner' | 'coordinator' | 'provider';
  name: string;
}

export default class SmartPostService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  async upsertEntityPost(event: PostTriggerEvent) {
    try {
      const { type, entityData, changeDetails: _changeDetails } = event;

      const entityType = this.getEntityTypeFromEntity(entityData);
      const entityId = entityData?.id;

      if (!entityType || !entityId) {
        console.warn(`Missing entity type or id`);
        return null;
      }

      if (entityType === 'project' || entityType === 'activity' || entityType === 'resource') {
        await this.syncExistingEntityPosts(entityType, entityId, entityData);
      }

      const existingPost = await this.findExistingPost(entityType, entityId);
      const primaryRole = await this.getPrimaryRole(entityData);
      if (!primaryRole) {
        console.warn(`No primary role found for entity ${entityData?.id}`);
        return null;
      }

      if (type === 'entity_created') {
        if (existingPost) {
          console.log(`Post already exists for ${entityType}:${entityId}`);
          return existingPost;
        }
        return this.createPendingPost(entityData, primaryRole, 'created');
      }

      if (!existingPost || existingPost.status === 'deleted') {
        return null;
      }

      if (existingPost.approval_status === 'rejected') {
        return this.createPendingPost(entityData, primaryRole, type);
      }

      switch (type) {
        case 'cover_changed':
          return this.updatePostContent(existingPost, entityData, primaryRole, 'cover_changed');
        case 'media_changed':
          return this.updatePostContent(existingPost, entityData, primaryRole, 'media_changed');
        case 'resource_for_sale':
          return this.updatePostContent(existingPost, entityData, primaryRole, 'resource_for_sale');
        default:
          return null;
      }
    } catch (error) {
      console.error('Error upserting smart post:', error);
      return null;
    }
  }

  private async createPendingPost(
    entityData: EntityData,
    primaryRole: PrimaryRoleInfo,
    triggerType: string
  ) {
    const author = await this.resolveAuthor(entityData.creator_id || primaryRole.userId, entityData);
    const context = await this.resolveEntityContext(entityData);
    const content = this.generateContent('entity_created', entityData, context);
    const mediaUrls = await this.resolveMediaUrls(entityData, context);
    const coverImageUrl = entityData.cover_image_url || null;

    const entityDataForPost = this.buildEntityData(entityData, context, mediaUrls);

    const postData = {
      user_id: author.id,
      type: this.getPostType(entityData),
      content: content.en,
      content_fa: content.fa,
      content_en: content.en,
      media_urls: mediaUrls,
      cover_image_url: coverImageUrl,
      tags: [],
      visibility: entityData.visibility || 'public',
      allow_comments: true,
      pinned: false,
      privacy_level: entityData.visibility || 'public',
      status: 'pending_approval',
      approval_status: 'pending_approval',
      author: {
        id: author.id,
        username: author.username,
        name: author.name,
        email: author.email,
        avatar: author.avatar,
        avatarThumb: author.avatarThumb,
        primaryRole: true,
        role: primaryRole.role,
      },
      entity_id: entityData?.id || null,
      entity_type: this.getEntityTypeFromEntity(entityData),
      project_id: context.project?.id || entityData?.project_id || null,
      project_name: context.projectName || null,
      activity_id: context.activity?.id || entityData?.activity_id || null,
      activity_name: context.activityName || null,
      last_known_type: triggerType,
      metadata: {
        triggerType,
        requiresApproval: true,
        primaryRoleUserId: primaryRole.userId,
        primaryRole: primaryRole.role,
      },
      entity_data: JSON.stringify(entityDataForPost),
      likes_count: 0,
      comments_count: 0,
      shares_count: 0,
      bookmarks_count: 0,
      views_count: 0,
    };

    const result = await this.db.query(
      `INSERT INTO posts (user_id, type, content, content_fa, content_en, media_urls, cover_image_url, tags, visibility, allow_comments, pinned, privacy_level, status, approval_status, author, entity_id, entity_type, project_id, project_name, activity_id, activity_name, last_known_type, metadata, entity_data, likes_count, comments_count, shares_count, bookmarks_count, views_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::jsonb, $16, $17, $18, $19, $20, $21, $22, $23::jsonb, $24::jsonb, $25, $26, $27, $28, $29)
       RETURNING *`,
      [
        postData.user_id,
        postData.type,
        postData.content,
        postData.content_fa,
        postData.content_en,
        JSON.stringify(postData.media_urls),
        postData.cover_image_url,
        postData.tags,
        postData.visibility,
        postData.allow_comments,
        postData.pinned,
        postData.privacy_level,
        postData.status,
        postData.approval_status,
        JSON.stringify(postData.author),
        postData.entity_id,
        postData.entity_type,
        postData.project_id,
        postData.project_name,
        postData.activity_id,
        postData.activity_name,
        postData.last_known_type,
        JSON.stringify(postData.metadata),
        postData.entity_data,
        postData.likes_count,
        postData.comments_count,
        postData.shares_count,
        postData.bookmarks_count,
        postData.views_count,
      ]
    );

    const createdPost = result.rows[0];
    await this.savePostVersion(createdPost.id, createdPost, 'created', author.id);
    await this.notifyPrimaryRoleForApproval(createdPost, primaryRole.userId);

    return createdPost;
  }

  private async updatePostContent(
    existingPost: SmartPost,
    entityData: EntityData,
    primaryRole: PrimaryRoleInfo,
    triggerType: 'cover_changed' | 'media_changed' | 'resource_for_sale'
  ) {
    const _author = await this.resolveAuthor(primaryRole.userId, entityData);
    const context = await this.resolveEntityContext(entityData);
    const content = this.generateContent(triggerType, entityData, context);
    const mediaUrls = await this.resolveMediaUrls(entityData, context);
    const coverImageUrl = entityData.cover_image_url || null;
    const entityDataForPost = this.buildEntityData(entityData, context, mediaUrls);

    const result = await this.db.query(
      `UPDATE posts SET 
         content = $1, content_fa = $2, content_en = $3,
         media_urls = $4::jsonb, cover_image_url = $5,
         entity_data = $6::jsonb, last_known_type = $7,
         updated_at = NOW()
       WHERE id = $8 RETURNING *`,
      [
        content.en, content.fa, content.en,
        JSON.stringify(mediaUrls),
        coverImageUrl,
        JSON.stringify(entityDataForPost),
        triggerType,
        existingPost.id
      ]
    );

    const updatedPost = result.rows[0];
    await this.savePostVersion(updatedPost.id, updatedPost, triggerType, primaryRole.userId);

    if (updatedPost.approval_status === 'approved') {
      await this.notifyPrimaryRoleOfUpdate(updatedPost, primaryRole.userId, triggerType);
    }

    return updatedPost;
  }

  async syncExistingEntityPosts(entityType: 'project' | 'activity' | 'resource', entityId: string, entityData: EntityData): Promise<void> {
    const context = await this.resolveEntityContext(entityData);
    const mediaUrls = await this.resolveMediaUrls(entityData, context);
    const coverImageUrl = entityData.cover_image_url || null;
    const entityDataForPost = this.buildEntityData(entityData, context, mediaUrls);

    await this.db.query(
      `UPDATE posts SET
         media_urls = $1::jsonb,
         cover_image_url = $2,
         entity_data = $3::jsonb,
         project_id = $4,
         project_name = $5,
         activity_id = $6,
         activity_name = $7,
         visibility = $8,
         privacy_level = $8,
         updated_at = NOW()
       WHERE entity_type = $9 AND entity_id = $10 AND deleted_at IS NULL`,
      [
        JSON.stringify(mediaUrls),
        coverImageUrl,
        JSON.stringify(entityDataForPost),
        context.project?.id || entityData.project_id || null,
        context.projectName || null,
        context.activity?.id || entityData.activity_id || null,
        context.activityName || null,
        entityData.visibility || 'public',
        entityType,
        entityId,
      ]
    );
  }

  async approvePost(postId: string, approverId: string) {
    const result = await this.db.query(
      `UPDATE posts SET 
         status = 'active', 
         approval_status = 'approved', 
         approved_by = $1, 
         approved_at = NOW(), 
         published_at = NOW(),
         updated_at = NOW()
       WHERE id = $2 AND approval_status = 'pending_approval' RETURNING *`,
      [approverId, postId]
    );

    if (result.rows[0]) {
      await this.savePostVersion(result.rows[0].id, result.rows[0], 'approved', approverId);
      await this.notifyPostApproved(result.rows[0], approverId);
    }

    return result.rows[0];
  }

  async rejectPost(postId: string, rejecterId: string, reason?: string) {
    const result = await this.db.query(
      `UPDATE posts SET 
         status = 'rejected', 
         approval_status = 'rejected', 
         rejected_by = $1, 
         rejected_at = NOW(),
         rejection_reason = $2,
         deleted_at = NOW(),
         updated_at = NOW()
       WHERE id = $3 AND approval_status = 'pending_approval' RETURNING *`,
      [rejecterId, reason || null, postId]
    );

    if (result.rows[0]) {
      await this.savePostVersion(result.rows[0].id, result.rows[0], 'rejected', rejecterId);
      await this.notifyPostRejected(result.rows[0], rejecterId, reason);
    }

    return result.rows[0];
  }

  async deletePostByOwner(postId: string, ownerId: string) {
    const result = await this.db.query(
      `UPDATE posts SET 
         status = 'deleted', 
         approval_status = 'deleted', 
         deleted_at = NOW(),
         updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND approval_status IN ('approved', 'pending_approval', 'rejected') RETURNING *`,
      [postId, ownerId]
    );

    if (result.rows[0]) {
      await this.savePostVersion(result.rows[0].id, result.rows[0], 'deleted_by_owner', ownerId);
      await this.notifyPostDeletedByOwner(result.rows[0], ownerId);
    }

    return result.rows[0];
  }

  async deletePostsByEntity(entityType: string, entityId: string): Promise<void> {
    await this.db.query(
      `UPDATE posts SET deleted_at = NOW(), updated_at = NOW()
       WHERE entity_id = $1 AND entity_type = $2 AND deleted_at IS NULL`,
      [entityId, entityType]
    );
  }

  async getPendingApprovalPosts(userId: string) {
    const result = await this.db.query(
      `SELECT * FROM posts 
       WHERE approval_status = 'pending_approval' 
       AND deleted_at IS NULL
       AND metadata->>'primaryRoleUserId' = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  private async getPrimaryRole(entityData: EntityData): Promise<PrimaryRoleInfo | null> {
    const entityType = this.getEntityTypeFromEntity(entityData);

    if (entityType === 'project') {
      const project = await this.db.query('SELECT team FROM projects WHERE id = $1', [entityData.id]);
      const team = project.rows[0]?.team || [];
      const owner = team.find((m: ProjectTeamMember) => m.role === 'Project Owner');
      if (owner) {
        return { userId: (owner.userId || owner.id) as string, role: 'owner', name: getUserDisplayName(owner.user || owner, '') };
      }
      return null;
    }

    if (entityType === 'activity') {
      const activity = await this.db.query(
        'SELECT coordinator_id, metadata FROM activities WHERE id = $1', 
        [entityData.id]
      );
      const meta = activity.rows[0]?.metadata || {};
      const coordinatorId = activity.rows[0]?.coordinator_id || meta.coordinator_id;
      if (coordinatorId) {
        const user = await this.db.query('SELECT name, display_name, username, email FROM users WHERE id = $1', [coordinatorId]);
        return { userId: coordinatorId, role: 'coordinator', name: getUserDisplayName(user.rows[0], '') };
      }
      return null;
    }

    if (entityType === 'resource') {
      const resource = await this.db.query('SELECT users FROM resources WHERE id = $1', [entityData.id]);
      const users = resource.rows[0]?.users || [];
      const provider = users.find((u: ResourceUser) => u.role === 'provider');
      if (provider) {
        return { userId: provider.userId as string, role: 'provider', name: getUserDisplayName(provider.user || provider, '') };
      }
      return null;
    }

    return null;
  }

  private async findExistingPost(entityType: string, entityId: string): Promise<SmartPost | null> {
    const result = await this.db.query(
      `SELECT * FROM posts 
       WHERE entity_type = $1 AND entity_id = $2 
       AND deleted_at IS NULL 
       AND status IN ('pending_approval', 'active')
       ORDER BY created_at DESC LIMIT 1`,
      [entityType, entityId]
    );
    return result.rows[0] || null;
  }

  private getEntityTypeFromEntity(entityData: EntityData): string {
    if (entityData.projectname !== undefined) return 'project';
    if (entityData.servicename !== undefined || entityData.type === 'resource' || 'users' in entityData || 'provider' in entityData) return 'resource';
    if (entityData.title !== undefined && entityData.project_id !== undefined) return 'activity';
    return '';
  }

  private getPostType(entityData: EntityData): string {
    const entityType = this.getEntityTypeFromEntity(entityData);
    return `${entityType}_created`;
  }

  private buildEntityData(entityData: EntityData, _context: object, mediaUrls: string[]) {
    const coverImageUrl = entityData.cover_image_url || null;

    return {
      title: entityData.projectname || entityData.title || entityData.name || entityData.servicename || '',
      name: entityData.name || entityData.servicename || entityData.title || '',
      servicename: entityData.servicename || '',
      cover_image_url: coverImageUrl,
      media_urls: mediaUrls,
      resource_status: entityData.status || null,
    };
  }

  private async resolveEntityContext(entityData: EntityData) {
    const entityType = this.getEntityTypeFromEntity(entityData);
    let project = null;
    let activity = null;

    if (entityType === 'project') {
      project = entityData;
    } else if (entityType === 'activity') {
      activity = entityData;
      if (activity?.project_id) {
        const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [activity.project_id]);
        project = projResult.rows[0];
      }
    } else if (entityType === 'resource') {
      if (entityData?.activity_id) {
        const actResult = await this.db.query('SELECT * FROM activities WHERE id = $1', [entityData.activity_id]);
        activity = actResult.rows[0];
        if (activity?.project_id) {
          const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [activity.project_id]);
          project = projResult.rows[0];
        }
      } else if (entityData?.project_id) {
        const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [entityData.project_id]);
        project = projResult.rows[0];
      }
    }

    return {
      project,
      activity,
      projectName: project?.projectname || '',
      activityName: activity?.title || activity?.name || '',
    };
  }

  private async resolveMediaUrls(entityData: EntityData, context: { project?: { id?: string | null } | null; activity?: { id?: string | null } | null }): Promise<string[]> {
    const entityRecord = entityData as EntityData & { images?: unknown[] };
    const entityMedia = [
      ...(Array.isArray(entityData.image_album) ? entityData.image_album : []),
      ...(Array.isArray(entityData.media_urls) ? entityData.media_urls : []),
      ...(Array.isArray(entityRecord.images) ? entityRecord.images : []),
    ]
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const mediaItem = item as { url?: string; file_url?: string; src?: string };
          return mediaItem.url || mediaItem.file_url || mediaItem.src || '';
        }
        return '';
      })
      .filter((url): url is string => !!url);
    try {
      const entityType = this.getEntityTypeFromEntity(entityData);
      let column: string | null = null;
      let id: string | null = null;

      if (entityType === 'project') {
        column = 'project_id';
        id = context.project?.id || entityData?.id || null;
      } else if (entityType === 'activity') {
        column = 'activity_id';
        id = context.activity?.id || entityData?.id || null;
      } else if (entityType === 'resource') {
        column = 'resource_id';
        id = entityData?.id || null;
      }

      if (!column || !id) return [...new Set(entityMedia)];

      const result = await this.db.query(
        `SELECT file_url, file_path, storage_type FROM media_files WHERE ${column} = $1 AND deleted_at IS NULL`,
        [id]
      );

      const mediaFileUrls = result.rows
        .filter((row) => {
          if (!row.file_url) return false;
          if (row.storage_type === 'local' && row.file_path) {
            try {
              if (!fs.existsSync(row.file_path)) return false;
            } catch {
              return false;
            }
          }
          return true;
        })
        .map((row) => row.file_url);
      return [...new Set([...entityMedia, ...mediaFileUrls])];
    } catch (error) {
      console.error('Error resolving media URLs:', error);
      return [...new Set(entityMedia)];
    }
  }

  private async resolveAuthor(userIdToUse: string, entityData: EntityData) {
    let author = null;
    const authorResult = await this.db.query('SELECT * FROM users WHERE id = $1', [userIdToUse]);
    author = authorResult.rows[0];

    if (!author) {
      const emailResult = await this.db.query('SELECT * FROM users WHERE email = $1', [entityData?.creatorEmail]);
      author = emailResult.rows[0];
    }

    if (!author) {
      author = {
        id: 'system',
        username: 'system',
        name: 'System',
        email: 'system@a1.local',
        avatar: null,
        avatarThumb: null,
      };
    }

    return author;
  }

  private generateContent(type: string, entityData: EntityData, _context: object): {fa: string, en: string} {
    const entityType = this.getEntityTypeFromEntity(entityData);
    const entityName = entityData.projectname || entityData.title || entityData.name || entityData.servicename || '';

    const isDeliverable = entityData?.metadata?.isDeliverable === true || entityData?.status === 'for_sale';
    const resourceLabelFa = entityName || i18nService.t(isDeliverable ? 'smartPost.resource_label_deliverable' : 'smartPost.resource_label', 'fa');
    const resourceLabelEn = entityName || i18nService.t(isDeliverable ? 'smartPost.resource_label_deliverable' : 'smartPost.resource_label_en', 'en');

    const wrap = (textFa: string, textEn: string) => ({
      fa: textFa || '',
      en: textEn || '',
    });

    const templates: Record<string, Record<string, {fa: string, en: string}> | {fa: string, en: string}> = {
      entity_created: {
        project: wrap(`پروژه «${entityName}» ایجاد شد`, `Project "${entityName}" created`),
        activity: wrap(`فعالیت «${entityName}» ایجاد شد`, `Activity "${entityName}" created`),
        resource: wrap(`منبع «${resourceLabelFa}» اضافه شد`, `Resource "${resourceLabelEn}" added`),
      },
      cover_changed: wrap('تصویر کاور به‌روزرسانی شد', 'Cover image updated'),
      media_changed: wrap('مدیا به‌روزرسانی شد', 'Media updated'),
      resource_for_sale: wrap(`منبع «${resourceLabelFa}» برای فروش در دسترس است`, `Resource "${resourceLabelEn}" is now for sale`),
    };

    const template = templates[type];
    if (template && typeof template === 'object' && 'project' in template) {
      return (template as Record<string, {fa: string, en: string}>)[entityType] || { fa: '', en: '' };
    }
    return (template as {fa: string, en: string}) || { fa: '', en: '' };
  }

  async savePostVersion(postId: string, post: SmartPost, changeType: string, changedBy?: string): Promise<void> {
    try {
      const versionResult = await this.db.query(
        'SELECT MAX(version) as maxversion FROM post_versions WHERE post_id = $1',
        [postId]
      );
      const nextVersion = ((versionResult.rows[0]?.maxversion) || 0) + 1;

      await this.db.query(
        `INSERT INTO post_versions (post_id, version, content, content_fa, content_en, media_urls, cover_image_url, tags, metadata, entity_data, author, change_type, changed_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())`,
        [
          postId,
          nextVersion,
          post.content || '',
          post.content_fa || '',
          post.content_en || '',
          JSON.stringify(post.media_urls || []),
          post.cover_image_url || null,
          JSON.stringify(post.tags || []),
          JSON.stringify(post.metadata || {}),
          post.entity_data || '{}',
          JSON.stringify(post.author || {}),
          changeType,
          changedBy || null,
        ]
      );
    } catch (error) {
      console.error('Error saving post version:', error);
    }
  }

  async getPostVersions(postId: string) {
    try {
      const result = await this.db.query(
        'SELECT * FROM post_versions WHERE post_id = $1 ORDER BY version DESC',
        [postId]
      );
      return result.rows.map((row) => ({
        ...row,
        author: typeof row.author === 'string' ? JSON.parse(row.author) : row.author,
        media_urls: Array.isArray(row.media_urls) ? row.media_urls : (typeof row.media_urls === 'string' ? JSON.parse(row.media_urls) : []),
        tags: Array.isArray(row.tags) ? row.tags : (typeof row.tags === 'string' ? JSON.parse(row.tags) : []),
        metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
        entity_data: typeof row.entity_data === 'string' ? JSON.parse(row.entity_data) : row.entity_data,
      }));
    } catch (error) {
      console.error('Error fetching post versions:', error);
      return [];
    }
  }

  async deleteEntityPosts(type: string, entityId: string): Promise<void> {
    try {
      const entityType = this.getEntityType(type);
      if (!entityType || !entityId) return;

      await this.db.query(
        'UPDATE posts SET deleted_at = NOW() WHERE entity_id = $1 AND entity_type = $2 AND deleted_at IS NULL',
        [entityId, entityType]
      );
    } catch (error) {
      console.error('Error deleting entity posts:', error);
    }
  }

  private getEntityType(type: string): string {
    const entityTypeMap: Record<string, string> = {
      project_created: 'project',
      project_updated: 'project',
      project_deleted: 'project',
      activity_created: 'activity',
      activity_updated: 'activity',
      activity_deleted: 'activity',
      resource_added: 'resource',
      resource_updated: 'resource',
      resource_deleted: 'resource',
      media_added: 'project',
      media_removed: 'project',
      media_changed: 'project',
    };
    return entityTypeMap[type] || '';
  }

  private async getRecipientLocale(userId: string): Promise<string> {
    try {
      const result = await this.db.query('SELECT locale, phone FROM users WHERE id = $1', [userId]);
      const phone = result.rows[0]?.phone;
      if (phone && (phone.startsWith('+98') || phone.startsWith('98'))) return 'fa';
      const locale = result.rows[0]?.locale;
      if (locale === 'fa' || locale === 'en') return locale;
    } catch {
      // users.locale may not exist before migration 092 is applied
    }
    return 'fa';
  }

  private async notifyPrimaryRoleForApproval(post: SmartPost, primaryRoleUserId: string): Promise<void> {
    try {
      const entityName = post.project_name || post.activity_name || post.entity_data?.title || '';
      const messageFa = `پست برای ${post.entity_type} "${entityName}" نیاز به تایید شماست`;
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, title, message, message_fa, meta, template_key, template_params, locale, project_id, activity_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'unread', NOW(), NOW())`,
        [
          'post_approval',
          post.entity_id,
          primaryRoleUserId,
          'پست نیاز به تایید دارد',
          messageFa,
          messageFa,
          JSON.stringify({ postId: post.id, action: 'approve', entityType: post.entity_type, entityId: post.entity_id }),
          'notification.post_approval_message',
          JSON.stringify({ entityType: post.entity_type, entityName }),
          await this.getRecipientLocale(primaryRoleUserId),
          post.project_id,
          post.activity_id,
        ]
      );
    } catch (error) {
      console.error('Error notifying primary role:', error);
    }
  }

  private async notifyPrimaryRoleOfUpdate(post: SmartPost, primaryRoleUserId: string, triggerType: string): Promise<void> {
    try {
      const entityName = post.project_name || post.activity_name || '';
      const messageFa = `پست ${post.entity_type} "${entityName}" به‌روزرسانی شد (${triggerType})`;
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, title, message, message_fa, meta, template_key, template_params, locale, project_id, activity_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'unread', NOW(), NOW())`,
        [
          'post_updated',
          post.entity_id,
          primaryRoleUserId,
          'پست به‌روزرسانی شد',
          messageFa,
          messageFa,
          JSON.stringify({ postId: post.id, triggerType, entityType: post.entity_type, entityId: post.entity_id }),
          'notification.post_updated_message',
          JSON.stringify({ entityType: post.entity_type, entityName, triggerType }),
          await this.getRecipientLocale(primaryRoleUserId),
          post.project_id,
          post.activity_id,
        ]
      );
    } catch (error) {
      console.error('Error notifying primary role of update:', error);
    }
  }

  private async notifyPostApproved(post: SmartPost, approverId: string): Promise<void> {
    try {
      const entityName = post.project_name || post.activity_name || post.entity_data?.title || '';
      const messageFa = `پست شما برای ${post.entity_type} "${entityName}" تایید و منتشر شد`;
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, title, message, message_fa, meta, template_key, template_params, locale, project_id, activity_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'unread', NOW(), NOW())`,
        [
          'post_approved',
          post.entity_id,
          post.user_id,
          'پست تایید شد',
          messageFa,
          messageFa,
          JSON.stringify({ postId: post.id, approvedBy: approverId, entityType: post.entity_type, entityId: post.entity_id }),
          'notification.post_approved_message',
          JSON.stringify({ entityType: post.entity_type, entityName }),
          await this.getRecipientLocale(post.user_id as string),
          post.project_id,
          post.activity_id,
        ]
      );
    } catch (error) {
      console.error('Error notifying post approved:', error);
    }
  }

  private async notifyPostRejected(post: SmartPost, rejecterId: string, reason?: string): Promise<void> {
    try {
      const entityName = post.project_name || post.activity_name || post.entity_data?.title || '';
      const messageFa = `پست شما برای ${post.entity_type} "${entityName}" رد شد${reason ? `: ${reason}` : ''}`;
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, title, message, message_fa, meta, template_key, template_params, locale, project_id, activity_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'unread', NOW(), NOW())`,
        [
          'post_rejected',
          post.entity_id,
          post.user_id,
          'پست رد شد',
          messageFa,
          messageFa,
          JSON.stringify({ postId: post.id, rejectedBy: rejecterId, reason, entityType: post.entity_type, entityId: post.entity_id }),
          'notification.post_rejected_message',
          JSON.stringify({ entityType: post.entity_type, entityName, reasonSuffix: reason ? `: ${reason}` : '' }),
          await this.getRecipientLocale(post.user_id as string),
          post.project_id,
          post.activity_id,
        ]
      );
    } catch (error) {
      console.error('Error notifying post rejected:', error);
    }
  }

  private async notifyPostDeletedByOwner(post: SmartPost, ownerId: string): Promise<void> {
    try {
      const entityName = post.project_name || post.activity_name || post.entity_data?.title || '';
      const messageFa = `پست شما برای ${post.entity_type} "${entityName}" توسط نقش اصلی حذف شد`;
      await this.db.query(
        `INSERT INTO inbox (type, item_id, to_user_id, title, message, message_fa, meta, template_key, template_params, locale, project_id, activity_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'unread', NOW(), NOW())`,
        [
          'post_deleted_by_owner',
          post.entity_id,
          post.user_id,
          'پست توسط مالک حذف شد',
          messageFa,
          messageFa,
          JSON.stringify({ postId: post.id, deletedBy: ownerId, entityType: post.entity_type, entityId: post.entity_id }),
          'notification.post_deleted_message',
          JSON.stringify({ entityType: post.entity_type, entityName }),
          await this.getRecipientLocale(post.user_id as string),
          post.project_id,
          post.activity_id,
        ]
      );
    } catch (error) {
      console.error('Error notifying post deleted by owner:', error);
    }
  }
}