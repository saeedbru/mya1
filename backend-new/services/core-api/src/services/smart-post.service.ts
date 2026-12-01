import { Pool } from 'pg';
import { getDatabase } from '@shared/database/connection';
import * as fs from 'fs';

interface ChangeDetails {
  action?: string;
  userName?: string;
  userEmail?: string;
  mediaUrl?: string;
  role?: string;
  documentTitle?: string;
  field?: string;
  oldValue?: any;
  newValue?: any;
  [key: string]: any;
}

export default class SmartPostService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

   async createEntityPost(type: string, entityData: any, userId?: string, changeDescription?: string, changeDetails?: ChangeDetails): Promise<any> {
     try {
       const userIdToUse = userId || entityData?.creatorId || entityData?.creator_id || entityData?.userId;
      if (!userIdToUse) {
        console.warn(`No creator ID found for ${type} ${entityData?.id}`);
        return null;
      }

      const entityType = this.getEntityType(type);
      const entityId = entityData?.id;

      if (entityType && entityId) {
        const existingResult = await this.db.query(
          'SELECT * FROM posts WHERE entity_id = $1 AND entity_type = $2 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1',
          [entityId, entityType]
        );

        if (existingResult.rows[0]) {
          return this.updateExistingPost(existingResult.rows[0], type, entityData, userIdToUse, changeDescription, changeDetails);
        }
      }

      const author = await this.resolveAuthor(userIdToUse, entityData);
      const context = await this.resolveEntityContext(type, entityData);
      const content = this.generateContent(type, entityData, context.projectName, context.activityName, changeDescription, changeDetails, author);
      const mediaUrls = await this.resolveMediaUrls(type, entityData, context);
      const coverImageUrl = entityData.cover_image_url || null;
      const albumMediaUrls = coverImageUrl
        ? mediaUrls.filter((url: string) => url !== coverImageUrl)
        : mediaUrls;
      const mediaUrlsForEntity = Array.isArray(entityData.image_album)
        ? entityData.image_album
        : Array.isArray(albumMediaUrls)
          ? albumMediaUrls
          : [];
      const entityDataForPost = {
        title: entityData.projectname || entityData.title || entityData.name || entityData.servicename || '',
        name: entityData.name || entityData.servicename || entityData.title || '',
        servicename: entityData.servicename || '',
        cover_image_url: coverImageUrl,
        media_urls: mediaUrlsForEntity,
      };
      const postData = {
        user_id: author.id,
        type,
        content: content.en,
        content_fa: content.fa,
        content_en: content.en,
        media_urls: albumMediaUrls,
        tags: [],
        visibility: 'public',
        allow_comments: true,
        pinned: false,
        privacy_level: 'public',
        author: {
          id: author.id,
          username: author.username,
          name: author.name,
          email: author.email,
          avatar: author.avatar,
          avatarThumb: author.avatarThumb,
        },
        entity_id: entityData?.id || null,
        entity_type: entityType,
        project_id: context.project?.id || entityData?.project_id || null,
        project_name: context.projectName || null,
        activity_id: context.activity?.id || entityData?.activity_id || null,
        activity_name: context.activityName || null,
        last_known_type: type,
        metadata: {},
        entity_data: JSON.stringify(entityDataForPost),
        likes_count: 0,
        comments_count: 0,
        shares_count: 0,
      };

      const result = await this.db.query(
        `INSERT INTO posts (user_id, type, content, content_fa, content_en, media_urls, tags, visibility, allow_comments, pinned, privacy_level, author, entity_id, entity_type, project_id, project_name, activity_id, activity_name, metadata, entity_data, likes_count, comments_count, shares_count, last_known_type, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $15, $16, $17, $18, $19::jsonb, $20::jsonb, $21, $22, $23, $24, $25)
         RETURNING *`,
        [
          postData.user_id,
          postData.type,
          postData.content,
          postData.content_fa,
          postData.content_en,
          JSON.stringify(postData.media_urls),
          postData.tags,
          postData.visibility,
          postData.allow_comments,
          postData.pinned,
          postData.privacy_level,
          JSON.stringify(postData.author),
          postData.entity_id,
          postData.entity_type,
          postData.project_id,
          postData.project_name,
          postData.activity_id,
          postData.activity_name,
          JSON.stringify(postData.metadata),
          postData.entity_data,
          postData.likes_count,
          postData.comments_count,
          postData.shares_count,
          postData.last_known_type,
          'active'
        ]
      );

      const createdPost = result.rows[0];
      await this.savePostVersion(createdPost.id, createdPost, 'created', userIdToUse);

      return createdPost;
    } catch (error) {
      console.error('Error creating smart post:', error);
      return null;
    }
  }

   async upsertEntityPost(type: string, entityData: any, userId?: string, changeDescription?: string, changeDetails?: ChangeDetails): Promise<any> {
     try {
       const userIdToUse = userId || entityData?.creatorId || entityData?.creator_id || entityData?.userId;
      if (!userIdToUse) {
        console.warn(`No creator ID found for ${type} ${entityData?.id}`);
        return null;
      }

      const entityType = this.getEntityType(type);
      const entityId = entityData?.id;

      if (!entityType || !entityId) {
        console.warn(`Missing entity type or id for ${type}`);
        return null;
      }

      const existingResult = await this.db.query(
        'SELECT * FROM posts WHERE entity_id = $1 AND entity_type = $2 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1',
        [entityId, entityType]
      );

      const existingPost = existingResult.rows[0];

      if (existingPost) {
        const updatedPost = await this.updateExistingPost(existingPost, type, entityData, userIdToUse, changeDescription, changeDetails);

        await this.db.query(
          'UPDATE posts SET deleted_at = NOW() WHERE entity_id = $1 AND entity_type = $2 AND id <> $3 AND deleted_at IS NULL',
          [entityId, entityType, updatedPost.id]
        );

        return updatedPost;
      }

      return this.createEntityPost(type, entityData, userId, changeDescription, changeDetails);
    } catch (error) {
      console.error('Error upserting smart post:', error);
      return null;
    }
  }

  private async updateExistingPost(existingPost: any, type: string, entityData: any, userIdToUse: string, changeDescription?: string, changeDetails?: ChangeDetails): Promise<any> {
    const context = await this.resolveEntityContext(type, entityData);
    const author = await this.resolveAuthor(userIdToUse, entityData);
    const content = this.generateContent(type, entityData, context.projectName, context.activityName, changeDescription, changeDetails, author);
    const mediaUrls = await this.resolveMediaUrls(type, entityData, context);
    const coverImageUrl = entityData.cover_image_url || null;
    const existingEntityData = typeof existingPost?.entity_data === 'string'
      ? JSON.parse(existingPost.entity_data)
      : (existingPost?.entity_data || {});
    const previousCoverUrl = existingEntityData?.cover_image_url || null;

    let filteredMediaUrls = mediaUrls;
    if (coverImageUrl) {
      filteredMediaUrls = filteredMediaUrls.filter((url: string) => url !== coverImageUrl);
    }
    if (previousCoverUrl && previousCoverUrl !== coverImageUrl) {
      filteredMediaUrls = filteredMediaUrls.filter((url: string) => url !== previousCoverUrl);
    }

    const mediaUrlsForEntity = Array.isArray(entityData.image_album)
      ? entityData.image_album
      : Array.isArray(filteredMediaUrls)
        ? filteredMediaUrls
        : [];
    const entityDataForPost = {
      title: entityData.projectname || entityData.title || entityData.name || entityData.servicename || '',
      name: entityData.name || entityData.servicename || entityData.title || '',
      servicename: entityData.servicename || '',
      cover_image_url: coverImageUrl,
      media_urls: mediaUrlsForEntity,
    };

    const result = await this.db.query(
      `UPDATE posts
       SET content = $1, content_fa = $2, content_en = $3, media_urls = $4::jsonb, entity_data = $5::jsonb, last_known_type = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [content.en, content.fa, content.en, JSON.stringify(filteredMediaUrls), JSON.stringify(entityDataForPost), type, existingPost.id]
    );

    const updatedPost = result.rows[0];
    await this.savePostVersion(updatedPost.id, updatedPost, 'entity_updated', userIdToUse);

    return updatedPost;
  }

  async savePostVersion(postId: string, post: any, changeType: string, changedBy?: string): Promise<void> {
    try {
      const versionResult = await this.db.query(
        'SELECT MAX(version) as maxversion FROM post_versions WHERE post_id = $1',
        [postId]
      );
      const nextVersion = ((versionResult.rows[0]?.maxversion) || 0) + 1;

      await this.db.query(
        `INSERT INTO post_versions (post_id, version, content, content_fa, content_en, media_urls, tags, metadata, entity_data, author, change_type, changed_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())`,
        [
          postId,
          nextVersion,
          post.content || '',
          post.content_fa || '',
          post.content_en || '',
          JSON.stringify(post.media_urls || []),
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

  async getPostVersions(postId: string): Promise<any[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM post_versions WHERE post_id = $1 ORDER BY version DESC',
        [postId]
      );
      return result.rows.map((row: any) => ({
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

  private async resolveAuthor(userIdToUse: string, entityData: any): Promise<any> {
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

  private async resolveEntityContext(type: string, entityData: any): Promise<{project: any; activity: any; resource: any; projectName: string; activityName: string}> {
    let project = null;
    let activity = null;
    let resource = null;

    if (type === 'project_created' || type === 'project_updated' || type === 'project_deleted') {
      project = entityData;
    } else if (type === 'activity_created' || type === 'activity_updated' || type === 'activity_deleted') {
      activity = entityData;
      if (activity?.project_id) {
        const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [activity.project_id]);
        project = projResult.rows[0];
      }
    } else if (type === 'resource_added' || type === 'resource_updated' || type === 'resource_deleted') {
      resource = entityData;
      if (resource?.activity_id) {
        const actResult = await this.db.query('SELECT * FROM activities WHERE id = $1', [resource.activity_id]);
        activity = actResult.rows[0];
        if (activity?.project_id) {
          const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [activity.project_id]);
          project = projResult.rows[0];
        }
      } else if (resource?.project_id) {
        const projResult = await this.db.query('SELECT * FROM projects WHERE id = $1', [resource.project_id]);
        project = projResult.rows[0];
      }
    }

    const projectName = project?.projectname || '';
    const activityName = activity?.title || activity?.name || '';

    return { project, activity, resource, projectName, activityName };
  }

  private async resolveMediaUrls(type: string, entityData: any, context: {project: any; activity: any; resource: any; projectName: string; activityName: string}): Promise<string[]> {
    try {
      let column: string | null = null;
      let id: string | null = null;

      if (type === 'media_added') {
        id = entityData?.id;
        if (!id) return [];
        if (entityData?.image_album !== undefined || entityData?.projectname) {
          column = 'project_id';
        } else if (entityData?.metadata?.image_album !== undefined) {
          column = 'activity_id';
        } else {
          column = 'project_id';
        }
      } else {
        const entityType = this.getEntityType(type);
        if (entityType === 'project') {
          column = 'project_id';
          id = context.project?.id || entityData?.id;
        } else if (entityType === 'activity') {
          column = 'activity_id';
          id = context.activity?.id || entityData?.id;
        } else if (entityType === 'resource') {
          column = 'resource_id';
          id = context.resource?.id || entityData?.id;
        }
      }

      if (!column || !id) return [];

      const result = await this.db.query(
        `SELECT file_url, file_path, storage_type FROM media_files WHERE ${column} = $1 AND deleted_at IS NULL`,
        [id]
      );

      return result.rows
        .filter((row: any) => {
          if (!row.file_url) return false;
          if (row.storage_type === 'local' && row.file_path) {
            try {
              if (!fs.existsSync(row.file_path)) {
                return false;
              }
            } catch {
              return false;
            }
          }
          return true;
        })
        .map((row: any) => row.file_url);
    } catch (error) {
      console.error('Error resolving media URLs:', error);
      return [];
    }
  }

  private buildChangeDescription(type: string, changeDetails?: ChangeDetails, entityData?: any, author?: any): string {
    if (!changeDetails) return '';
    const actor = author?.name || author?.username || author?.email || changeDetails.userName || changeDetails.userEmail || 'A user';

    const descriptions: Record<string, (details: ChangeDetails, actor: string) => string> = {
      team_member_added: (d, actor) => `${actor} added as ${d.role || 'team member'}`,
      team_member_removed: (d, actor) => `${actor} removed`,
      media_added: (d, actor) => d.mediaUrl ? `Media added by ${actor}` : `Media added`,
      media_removed: (d, actor) => `Media removed by ${actor}`,
      media_changed: (d, actor) => `Media changed by ${actor}`,
      cover_changed: (d, actor) => `Cover image updated by ${actor}`,
      cover_removed: (d, actor) => `Cover image removed by ${actor}`,
      schedule_updated: (d, actor) => `Schedule updated by ${actor}`,
      milestone_added: (d, actor) => `Milestone added by ${actor}`,
      milestone_updated: (d, actor) => `Milestone updated by ${actor}`,
      milestone_removed: (d, actor) => `Milestone removed by ${actor}`,
      task_added: (d, actor) => `Task added by ${actor}`,
      task_updated: (d, actor) => `Task updated by ${actor}`,
      task_removed: (d, actor) => `Task removed by ${actor}`,
      document_added: (d, actor) => d.documentTitle ? `Document "${d.documentTitle}" added by ${actor}` : `Document added by ${actor}`,
      document_removed: (d, actor) => `Document removed by ${actor}`,
      field_updated: (d, actor) => d.field ? `${d.field} updated by ${actor}` : `Updated by ${actor}`,
    };

    const builder = descriptions[changeDetails.action || ''];
    if (builder) {
      return builder(changeDetails, actor);
    }

    if (changeDetails.action) {
      return `${changeDetails.action.replace(/_/g, ' ')} by ${actor}`;
    }

    return '';
  }

  private generateContent(type: string, entityData: any, projectName: string, activityName: string, changeDescription?: string, changeDetails?: ChangeDetails, author?: any): {fa: string, en: string} {
    const isDeliverable = entityData?.metadata?.isDeliverable === true;
    const title = entityData?.title || entityData?.name || entityData?.servicename || '';
    const resourceLabel = isDeliverable ? (title ? 'تحویلی' : 'یک تحویلی') : (title ? 'سرویس' : 'یک سرویس');
    const resourceLabelEn = isDeliverable ? (title ? 'Deliverable' : 'a deliverable') : (title ? 'Resource' : 'a resource');

    const entityTitle = entityData?.projectname || entityData?.title || entityData?.name || entityData?.servicename || 'this item';
    const prefix = entityTitle ? `${entityTitle}: ` : '';

    const specificChange = changeDescription || this.buildChangeDescription(type, changeDetails, entityData, author);

    const wrap = (text: string) => (text ? `${prefix}${text}` : '');

    const contentMap: Record<string, {fa: string, en: string}> = {
      project_created: {
        fa: wrap(specificChange || `پروژه ایجاد شد`),
        en: wrap(specificChange || `New project created`),
      },
      project_updated: {
        fa: wrap(specificChange || `پروژه به‌روزرسانی شد`),
        en: wrap(specificChange || `Project updated`),
      },
      project_deleted: {
        fa: wrap(specificChange || `پروژه حذف شد`),
        en: wrap(specificChange || `Project deleted`),
      },
      activity_created: {
        fa: wrap(specificChange || (projectName
          ? `فعالیت به پروژه "${projectName}" اضافه شد`
          : `فعالیت ایجاد شد`)),
        en: wrap(specificChange || (projectName
          ? `Activity added to project "${projectName}"`
          : `New activity created`)),
      },
      activity_updated: {
        fa: wrap(specificChange || (activityName && projectName
          ? `فعالیت در پروژه "${projectName}" به‌روزرسانی شد`
          : `فعالیت به‌روزرسانی شد`)),
        en: wrap(specificChange || (activityName && projectName
          ? `Activity in project "${projectName}" updated`
          : `Activity updated`)),
      },
      activity_deleted: {
        fa: wrap(specificChange || (activityName && projectName
          ? `فعالیت از پروژه "${projectName}" حذف شد`
          : `فعالیت حذف شد`)),
        en: wrap(specificChange || (activityName && projectName
          ? `Activity removed from project "${projectName}"`
          : `Activity deleted`)),
      },
      resource_added: {
        fa: wrap(specificChange || (activityName && projectName
          ? `${resourceLabel} به فعالیت "${activityName}" در پروژه "${projectName}" اضافه شد`
          : activityName
          ? `${resourceLabel} به فعالیت "${activityName}" اضافه شد`
          : projectName
          ? `${resourceLabel} به پروژه "${projectName}" اضافه شد`
          : `${resourceLabel} اضافه شد`)),
        en: wrap(specificChange || (activityName && projectName
          ? `${resourceLabelEn} added to activity "${activityName}" in project "${projectName}"`
          : activityName
          ? `${resourceLabelEn} added to activity "${activityName}"`
          : projectName
          ? `${resourceLabelEn} added in project "${projectName}"`
          : `${resourceLabelEn} added`)),
      },
      resource_updated: {
        fa: wrap(specificChange || `${resourceLabel} به‌روزرسانی شد`),
        en: wrap(specificChange || `${resourceLabelEn} updated`),
      },
      resource_deleted: {
        fa: wrap(specificChange || `${resourceLabel} حذف شد`),
        en: wrap(specificChange || `${resourceLabelEn} deleted`),
      },
      media_added: {
        fa: wrap(specificChange || (projectName
          ? `مدیا به پروژه اضافه شد`
          : activityName
          ? `مدیا به فعالیت اضافه شد`
          : `مدیا اضافه شد`)),
        en: wrap(specificChange || (projectName
          ? `Media added to project`
          : activityName
          ? `Media added to activity`
          : `Media added`)),
      },
      media_removed: {
        fa: wrap(specificChange || (projectName
          ? `مدیا از پروژه حذف شد`
          : activityName
          ? `مدیا از فعالیت حذف شد`
          : `مدیا حذف شد`)),
        en: wrap(specificChange || (projectName
          ? `Media removed from project`
          : activityName
          ? `Media removed from activity`
          : `Media removed`)),
      },
      media_changed: {
        fa: wrap(specificChange || (projectName
          ? `مدیا در پروژه تغییر کرد`
          : activityName
          ? `مدیا در فعالیت تغییر کرد`
          : `مدیا تغییر کرد`)),
        en: wrap(specificChange || (projectName
          ? `Media changed in project`
          : activityName
          ? `Media changed in activity`
          : `Media changed`)),
      },
    };

    return contentMap[type] || { fa: wrap(specificChange || 'فعالیت جدید'), en: wrap(specificChange || 'New activity') };
  }

  async deleteEntityPosts(type: string, entityId: string): Promise<void> {
    try {
      const entityType = this.getEntityType(type);
      if (!entityType || !entityId) {
        return;
      }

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
}
