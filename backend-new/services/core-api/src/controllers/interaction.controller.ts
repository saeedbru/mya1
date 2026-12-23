import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs/promises';
import { getDatabase } from '@shared/database/connection';
import { i18nService } from '@shared/i18n/i18n.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import { InteractionService } from '../services/interaction.service';
import SmartPostService from '../services/smart-post.service';
import PermissionService from '@shared/services/permission.service';
import { getUserDisplayName } from '@shared/services/masking.service';

interface PostRow {
  author?: {
    name?: string;
    username?: string;
    email?: string;
    avatar?: string;
    avatarThumb?: string;
    role?: string;
  };
  author_display_name?: string;
  author_name?: string;
  author_username?: string;
  author_email?: string;
  author_avatar?: string;
  author_avatar_thumb?: string;
  author_role?: string;
  user_id?: string;
  authorId?: string;
  likes?: number;
  likes_count?: number;
  comments?: number;
  comments_count?: number;
  shares?: number;
  shares_count?: number;
  bookmarks?: number;
  bookmarks_count?: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
  entity_data?: unknown;
  [key: string]: unknown;
}

class InteractionController {
  private interactionService: InteractionService | null = null;

  private getInteractionService(): InteractionService {
    if (!this.interactionService) {
      this.interactionService = new InteractionService(getDatabase());
    }
    return this.interactionService;
  }

  private tableName(entityType: string): string {
    const map: Record<string, string> = {
      project: 'projects',
      activity: 'activities',
      resource: 'resources',
      post: 'posts',
    };
    return map[entityType] || entityType;
  }

  private async like(req: Request, res: Response, next: NextFunction, table: string) {
    try {
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const { id } = req.params;
      const db = getDatabase();
      
    const result = await db.query(
      `INSERT INTO likes (entity_type, entity_id, user_id, user_email) VALUES ($1, $2, $3, $4) ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
      [table, id, userId, userEmail]
    );

    const isNewLike = result.rows.length > 0;

    if (isNewLike && table === 'post') {
      await db.query(`UPDATE posts SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = $1`, [id]);
    }

    const likesCountResult = await db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [table, id]
    );
    const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

    const likedByResult = await db.query(
      `SELECT user_email FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [table, id]
    );
    const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

    res.status(201).json({
      likes: likesCount,
      likedBy,
      liked: true,
      message: isNewLike ? 'Liked' : 'Already liked',
    });
     } catch (error) {
       next(error);
     }
   }

   private async unlike(req: Request, res: Response, next: NextFunction, table: string) {
     try {
      const _userId = req.user?.userId;
       const { id } = req.params;
       const db = getDatabase();

        await db.query(
          `DELETE FROM likes WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
           [table, id, _userId]
        );

        if (table === 'post') {
          await db.query(`UPDATE posts SET likes_count = COALESCE(likes_count, 0) - 1 WHERE id = $1 AND likes_count > 0`, [id]);
        }

       const likesCountResult = await db.query(
         `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
         [table, id]
       );
       const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

       const likedByResult = await db.query(
         `SELECT user_email FROM likes WHERE entity_type = $1 AND entity_id = $2`,
         [table, id]
       );
       const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

       res.json({
         likes: likesCount,
         likedBy,
         liked: false,
         message: 'Unliked',
       });
     } catch (error) {
       next(error);
     }
   }

  private async comment(req: Request, res: Response, next: NextFunction, table: string) {
    try {
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const { id } = req.params;
      const { comment: commentText, parent_id } = req.body || {};
      const db = getDatabase();
      const isPost = table === 'post';
      const result = await db.query(
        `INSERT INTO comments (entity_type, entity_id, user_id, user_email, content, parent_id, post_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [table, id, userId, userEmail, commentText, parent_id || null, isPost ? id : null]
      );
      if (result.rows.length > 0) {
        try {
          await db.query(`UPDATE ${this.tableName(table)} SET comments_count = COALESCE(comments_count, 0) + 1 WHERE id = $1`, [id]);
        } catch {
          // ignore count update errors
        }
      }
      const row = result.rows[0];
      res.status(201).json({ ...row, comment: row.content });
    } catch (error) {
      next(error);
    }
  }

  private async share(req: Request, res: Response, next: NextFunction, table: string) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { target_user_email } = req.body || {};
      const db = getDatabase();
      const result = await db.query(
        `INSERT INTO shares (entity_type, entity_id, user_id, target_user_email) VALUES ($1, $2, $3, $4) RETURNING *`,
        [table, id, userId, target_user_email || null]
      );
      if (result.rows.length > 0) {
        try {
          await db.query(`UPDATE ${this.tableName(table)} SET shares_count = COALESCE(shares_count, 0) + 1 WHERE id = $1`, [id]);
        } catch {
          // ignore count update errors
        }
      }
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async bookmark(req: Request, res: Response, next: NextFunction, table: string): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const db = getDatabase();

      await db.query(
        `INSERT INTO bookmarks (entity_type, entity_id, user_id) VALUES ($1, $2, $3) ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
        [table, id, userId]
      );

      res.status(201).json({ bookmarked: true, message: 'Bookmarked' });
    } catch (error) {
      next(error);
    }
  }

  async unbookmark(req: Request, res: Response, next: NextFunction, table: string): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const db = getDatabase();

      await db.query(
        `DELETE FROM bookmarks WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
        [table, id, userId]
      );

      res.json({ bookmarked: false, message: 'Unbookmarked' });
    } catch (error) {
      next(error);
    }
  }

  async getBookmarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const db = getDatabase();
      const entityType = req.query.entity_type as string | undefined;

      let query = `SELECT b.* FROM bookmarks b WHERE b.user_id = $1`;
      const params: unknown[] = [userId];
      let paramIndex = 2;

      if (entityType) {
        query += ` AND b.entity_type = $${paramIndex}`;
        params.push(entityType);
        paramIndex++;
      }

      if (entityType === 'post') {
        query += ` AND EXISTS (SELECT 1 FROM posts p WHERE p.id = b.entity_id AND p.deleted_at IS NULL)`;
      }

      query += ` ORDER BY b.created_at DESC`;

      const result = await db.query(query, params);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getComments(req: Request, res: Response, next: NextFunction, table: string): Promise<void> {
    try {
      const { id } = req.params;
      const comments = await this.getInteractionService().getComments(table, id);
      res.json(comments);
    } catch (error) {
      next(error);
    }
  }

  async getLikes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type, id } = req.params;
      const db = getDatabase();
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }

      const result = await db.query(
        `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
        [type, id]
      );
      const count = parseInt(result.rows[0]?.count || '0', 10);

      const likedByResult = await db.query(
        `SELECT user_email FROM likes WHERE entity_type = $1 AND entity_id = $2`,
        [type, id]
      );
      const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

      res.json({ likes: count, likedBy });
    } catch (error) {
      next(error);
    }
  }

  async likeComment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const { id } = req.params;
      const db = getDatabase();

      const result = await db.query(
        `INSERT INTO likes (entity_type, entity_id, user_id, user_email) VALUES ($1, $2, $3, $4) ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
        ['comment', id, userId, userEmail]
      );

      const liked = result.rows.length > 0;

      if (liked) {
        await db.query(`UPDATE comments SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = $1`, [id]);
      }

      const likesCountResult = await db.query(
        `SELECT COUNT(*) as count FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
        [id]
      );
      const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

      const likedByResult = await db.query(
        `SELECT user_email FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
        [id]
      );
      const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

      res.status(201).json({
        likes: likesCount,
        likedBy,
        liked,
        message: liked ? 'Liked' : 'Already liked',
      });
    } catch (error) {
      next(error);
    }
  }

  async unlikeComment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const db = getDatabase();

      await db.query(
        `DELETE FROM likes WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
        ['comment', id, userId]
      );

      await db.query(`UPDATE comments SET likes_count = COALESCE(likes_count, 0) - 1 WHERE id = $1 AND likes_count > 0`, [id]);

      const likesCountResult = await db.query(
        `SELECT COUNT(*) as count FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
        [id]
      );
      const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

      const likedByResult = await db.query(
        `SELECT user_email FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
        [id]
      );
      const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

      res.json({
        likes: likesCount,
        likedBy,
        liked: false,
        message: 'Unliked',
      });
    } catch (error) {
      next(error);
    }
  }

  async bookmarkEntity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const userEmail = req.user?.email;
      const { id } = req.params;
      const { entity_type } = req.body || {};
      const db = getDatabase();

      const path = req.path || req.originalUrl || '';
      const match = path.match(/\/(projects|activitys|activities|resources|posts)\//);
      const entityTypeMap: Record<string, string> = {
        'projects': 'project',
        'activitys': 'activity',
        'activities': 'activity',
        'resources': 'resource',
        'posts': 'post',
      };
      const routeEntityType = match ? entityTypeMap[match[1]] : null;
      const finalEntityType = entity_type || routeEntityType || 'project';

      const result = await db.query(
        `INSERT INTO bookmarks (entity_type, entity_id, user_id, user_email) VALUES ($1, $2, $3, $4) ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
        [finalEntityType, id, userId, userEmail]
      );

      const isNewBookmark = result.rows.length > 0;

      if (isNewBookmark && (finalEntityType === 'project' || finalEntityType === 'post')) {
        await db.query(
          `UPDATE ${finalEntityType === 'project' ? 'projects' : 'posts'} SET bookmarks_count = COALESCE(bookmarks_count, 0) + 1 WHERE id = $1`,
          [id]
        );
      }

      res.status(201).json({ bookmarked: true, message: isNewBookmark ? 'Bookmarked' : 'Already bookmarked' });
    } catch (error) {
      next(error);
    }
  }

  async unbookmarkEntity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { entity_type } = req.body || {};
      const db = getDatabase();

      const path = req.path || req.originalUrl || '';
      const match = path.match(/\/(projects|activitys|activities|resources|posts)\//);
      const entityTypeMap: Record<string, string> = {
        'projects': 'project',
        'activitys': 'activity',
        'activities': 'activity',
        'resources': 'resource',
        'posts': 'post',
      };
      const routeEntityType = match ? entityTypeMap[match[1]] : null;
      const finalEntityType = entity_type || routeEntityType || 'project';

      await db.query(
        `DELETE FROM bookmarks WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
        [finalEntityType, id, userId]
      );

      if (finalEntityType === 'project' || finalEntityType === 'post') {
        await db.query(
          `UPDATE ${finalEntityType === 'project' ? 'projects' : 'posts'} SET bookmarks_count = COALESCE(bookmarks_count, 0) - 1 WHERE id = $1 AND bookmarks_count > 0`,
          [id]
        );
      }

      res.json({ bookmarked: false, message: 'Bookmark removed' });
    } catch (error) {
      next(error);
    }
  }

  async isBookmarked(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { entity_type = 'project' } = req.query;
      const db = getDatabase();

      const result = await db.query(
        `SELECT * FROM bookmarks WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
        [entity_type, id, userId]
      );

      res.json({ bookmarked: result.rows.length > 0 });
    } catch (error) {
      next(error);
    }
  }

  async updateComment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { commentId } = req.params;
      const { content } = req.body || {};
      const db = getDatabase();

      const result = await db.query(
        `UPDATE comments SET content = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3 AND deleted_at IS NULL RETURNING *`,
        [content, commentId, userId]
      );

      if (result.rows.length === 0) {
        res.status(404).json({ error: 'COMMENT_NOT_FOUND', message: 'Comment not found' });
        return;
      }

      const row = result.rows[0];
      res.json({ ...row, comment: row.content });
    } catch (error) {
      next(error);
    }
  }

  async deleteComment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { commentId } = req.params;
      const db = getDatabase();

      const result = await db.query(
        `UPDATE comments SET deleted_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING id, entity_type, entity_id`,
        [commentId, userId]
      );

      if (result.rows.length === 0) {
        res.status(404).json({ error: 'COMMENT_NOT_FOUND', message: 'Comment not found' });
        return;
      }

      const row = result.rows[0];
      if (row.entity_type && row.entity_id) {
        await db.query(`UPDATE ${this.tableName(row.entity_type)} SET comments_count = COALESCE(comments_count, 0) - 1 WHERE id = $1 AND comments_count > 0`, [row.entity_id]);
      }

      res.json({ message: 'Comment deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async likeProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.like(req, res, next, 'project'); }
  async unlikeProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unlike(req, res, next, 'project'); }
  async commentProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.comment(req, res, next, 'project'); }
  async shareProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'project'); }
  async shareProjectInternal(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'project'); }

  async likeActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.like(req, res, next, 'activity'); }
  async unlikeActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unlike(req, res, next, 'activity'); }
  async commentActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.comment(req, res, next, 'activity'); }
  async shareActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'activity'); }
  async shareActivityInternal(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'activity'); }

  async likeResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.like(req, res, next, 'resource'); }
  async unlikeResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unlike(req, res, next, 'resource'); }
  async commentResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.comment(req, res, next, 'resource'); }
  async shareResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'resource'); }
  async shareResourceInternal(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'resource'); }

  async likePost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.like(req, res, next, 'post'); }
  async unlikePost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unlike(req, res, next, 'post'); }
  async commentPost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.comment(req, res, next, 'post'); }
  async sharePost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.share(req, res, next, 'post'); }

  async bookmarkProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.bookmark(req, res, next, 'project'); }
  async unbookmarkProject(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unbookmark(req, res, next, 'project'); }
  async bookmarkActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.bookmark(req, res, next, 'activity'); }
  async unbookmarkActivity(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unbookmark(req, res, next, 'activity'); }
  async bookmarkResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.bookmark(req, res, next, 'resource'); }
  async unbookmarkResource(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unbookmark(req, res, next, 'resource'); }
  async bookmarkPost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.bookmark(req, res, next, 'post'); }
  async unbookmarkPost(req: Request, res: Response, next: NextFunction): Promise<void> { await this.unbookmark(req, res, next, 'post'); }

  async updateProjectComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.updateComment(req, res, next); }
  async deleteProjectComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.deleteComment(req, res, next); }
  async updateActivityComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.updateComment(req, res, next); }
  async deleteActivityComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.deleteComment(req, res, next); }
  async updateResourceComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.updateComment(req, res, next); }
  async deleteResourceComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.deleteComment(req, res, next); }
  async updatePostComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.updateComment(req, res, next); }
  async deletePostComment(req: Request, res: Response, next: NextFunction): Promise<void> { await this.deleteComment(req, res, next); }

  async genericLike(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.likePost(req, res, next);
      if (type === 'activity') return this.likeActivity(req, res, next);
      if (type === 'resource') return this.likeResource(req, res, next);
      return this.likeProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async genericUnlike(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.unlikePost(req, res, next);
      if (type === 'activity') return this.unlikeActivity(req, res, next);
      if (type === 'resource') return this.unlikeResource(req, res, next);
      return this.unlikeProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async genericComment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.commentPost(req, res, next);
      if (type === 'activity') return this.commentActivity(req, res, next);
      if (type === 'resource') return this.commentResource(req, res, next);
      return this.commentProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async genericShare(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.sharePost(req, res, next);
      if (type === 'activity') return this.shareActivity(req, res, next);
      if (type === 'resource') return this.shareResource(req, res, next);
      return this.shareProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async genericBookmark(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.bookmarkPost(req, res, next);
      if (type === 'activity') return this.bookmarkActivity(req, res, next);
      if (type === 'resource') return this.bookmarkResource(req, res, next);
      return this.bookmarkProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async genericUnbookmark(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type } = req.params;
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }
      if (type === 'post') return this.unbookmarkPost(req, res, next);
      if (type === 'activity') return this.unbookmarkActivity(req, res, next);
      if (type === 'resource') return this.unbookmarkResource(req, res, next);
      return this.unbookmarkProject(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async getProjectComments(req: Request, res: Response, next: NextFunction): Promise<void> { await this.getComments(req, res, next, 'project'); }
  async getActivityComments(req: Request, res: Response, next: NextFunction): Promise<void> { await this.getComments(req, res, next, 'activity'); }
  async getResourceComments(req: Request, res: Response, next: NextFunction): Promise<void> { await this.getComments(req, res, next, 'resource'); }
  async getPostComments(req: Request, res: Response, next: NextFunction): Promise<void> { await this.getComments(req, res, next, 'post'); }

  async getShares(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type, id } = req.params;
      const db = getDatabase();
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }

      const result = await db.query(
        `SELECT COUNT(*) as count FROM shares WHERE entity_type = $1 AND entity_id = $2`,
        [type, id]
      );
      const count = parseInt(result.rows[0]?.count || '0', 10);
      res.json({ shares: count });
    } catch (error) {
      next(error);
    }
  }

  async getEntityShareRecipients(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { type, id } = req.params;
      const db = getDatabase();
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: 'Unsupported entity type' });
        return;
      }

      const result = await db.query(
        `SELECT s.target_user_email, s.created_at, u.id as user_id, u.name, u.username
         FROM shares s
         LEFT JOIN users u ON u.email = s.target_user_email
         WHERE s.entity_type = $1 AND s.entity_id = $2
         ORDER BY s.created_at DESC`,
        [type, id]
      );
      res.json({ recipients: result.rows });
    } catch (error) {
      next(error);
    }
  }

  async getUserLikes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = req.params;
      const { type } = req.query;
      const result = await this.getInteractionService().getUserLikes(userId as string, type as string | undefined);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async enrichEntity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { type, id } = req.params;
      const locale = getRequestLocale(req);
      const db = getDatabase();
      const allowed = ['project', 'activity', 'resource', 'post'];
      if (!allowed.includes(type)) {
        res.status(400).json({ error: 'INVALID_TYPE', message: i18nService.t('error.invalid_type', locale) });
        return;
      }

      const entityResult = await db.query(`SELECT * FROM ${type} WHERE id = $1`, [id]);
      if (entityResult.rows.length === 0) {
        res.status(404).json({ error: 'ENTITY_NOT_FOUND', message: 'Entity not found' });
        return;
      }

      const entity = { ...entityResult.rows[0], entity_type: type };
      const enriched = await this.getInteractionService().enrichEntityWithInteractions(entity, userId);
      res.json(enriched);
    } catch (error) {
      next(error);
    }
  }
}

class PostController {
  private db = getDatabase();
  private interactionService: InteractionService;
  private smartPostService: SmartPostService;

  constructor(interactionService?: InteractionService) {
    this.interactionService = interactionService || new InteractionService(getDatabase());
    this.smartPostService = new SmartPostService();
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit as string || '20', 10) || 20);
      const viewer = req.user;
      const conditions = ['p.deleted_at IS NULL'];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (req.query.status) {
        conditions.push(`p.status = $${paramIndex}`);
        params.push(req.query.status);
        paramIndex++;
      } else if (!viewer?.userId) {
        conditions.push(`p.status != $${paramIndex}`);
        params.push('draft');
        paramIndex++;
      } else if (viewer?.userId) {
        conditions.push(`(p.status != $${paramIndex} OR p.user_id = $${paramIndex + 1})`);
        params.push('draft', viewer.userId);
        paramIndex += 2;
      }

      if (req.query.entityType) {
        conditions.push(`p.entity_type = $${paramIndex}`);
        params.push(req.query.entityType);
        paramIndex++;
      }
      if (req.query.entityId) {
        conditions.push(`p.entity_id = $${paramIndex}`);
        params.push(req.query.entityId);
        paramIndex++;
      }

      const whereParams = params.slice();
      let joinParamIndex = 0;
      if (viewer?.userId) {
        if (req.query.status) {
          joinParamIndex = paramIndex;
          params.push(viewer.userId);
          paramIndex++;
        } else {
          joinParamIndex = 2;
        }
      }

      const likeJoin = viewer?.userId
        ? `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $${joinParamIndex}`
        : `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND false`;

      const bookmarkJoin = viewer?.userId
        ? `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND b.user_id = $${joinParamIndex}`
        : `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND false`;

      const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const limitOffsetIndex = params.length + 1;
        const query = `
          SELECT p.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role,
                 CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked",
                 CASE WHEN b.id IS NOT NULL THEN true ELSE false END as "isBookmarked"
          FROM posts p
          LEFT JOIN users u ON p.user_id = u.id
          ${likeJoin}
          ${bookmarkJoin}
          ${whereClause}
          ORDER BY COALESCE(p.pinned, false) DESC, GREATEST(p.created_at, p.updated_at) DESC
          LIMIT $${limitOffsetIndex} OFFSET $${limitOffsetIndex + 1}
        `;
        params.push(limit, (page - 1) * limit);
        const result = await this.db.query(query, params);
        const totalResult = await this.db.query(`SELECT COUNT(*) FROM posts p ${whereClause}`, whereParams);
      const total = parseInt(totalResult.rows[0].count, 10);
      const data = await Promise.all(result.rows.map((row) => this.mapPostWithPermissions(row, viewer)));
      res.json({ data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user || null;
      const userId = user?.userId;
      const likeJoin = userId
        ? `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $2`
        : `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND false`;
      const bookmarkJoin = userId
        ? `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND b.user_id = $2`
        : `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND false`;
      const result = await this.db.query(
        `SELECT p.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role,
                CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked",
                CASE WHEN b.id IS NOT NULL THEN true ELSE false END as "isBookmarked"
         FROM posts p
         LEFT JOIN users u ON p.user_id = u.id
         ${likeJoin}
         ${bookmarkJoin}
         WHERE p.id = $1 AND p.deleted_at IS NULL`,
        userId ? [id, userId] : [id]
      );
      if (result.rows.length === 0) { res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' }); return; }
      const post = this.mapPostRow(result.rows[0]);
      const [canEdit, canDelete, canViewHistory] = await Promise.all([
        PermissionService.canEditPost(user, post),
        PermissionService.canDeletePost(user, post),
        PermissionService.canViewPostHistory(user, post),
      ]);
      res.json({ ...post, canEdit, canDelete, canViewHistory });
    } catch (error) {
      next(error);
    }
  }

  private mapPostRow(row: PostRow) {
    const author = (row.author && typeof row.author === 'object' ? row.author : {}) as NonNullable<PostRow['author']>;
    let entityData = row.entity_data;
    if (typeof entityData === 'string') {
      try {
        entityData = JSON.parse(entityData);
      } catch {
        entityData = undefined;
      }
    }
    if (row.entity_type && row.entity_id) {
      const rowCover = typeof row.cover_image_url === 'string' ? row.cover_image_url : '';
      const rowMedia = Array.isArray(row.media_urls) ? row.media_urls : [];
      const existing = (entityData && typeof entityData === 'object') ? (entityData as Record<string, unknown>) : {};
      entityData = {
        ...existing,
        cover_image_url: rowCover || (typeof existing.cover_image_url === 'string' ? existing.cover_image_url : ''),
        media_urls: rowMedia.length > 0 ? rowMedia : (Array.isArray(existing.media_urls) ? existing.media_urls : []),
      };
    }
    return {
      ...row,
      authorName: getUserDisplayName({ display_name: row.author_display_name, name: row.author_name || author.name, username: row.author_username || author.username, email: row.author_email || author.email }, 'Unknown'),
      authorUsername: row.author_username || author.username || '',
      authorAvatar: row.author_avatar || author.avatar || '',
      authorAvatarThumb: row.author_avatar_thumb || author.avatarThumb || '',
      authorRole: row.author_role || author.role || '',
      authorEmail: row.author_email || author.email || '',
      authorId: row.user_id || row.authorId || '',
      likes: typeof row.likes === 'number' ? row.likes : (typeof row.likes_count === 'number' ? row.likes_count : 0),
      comments: typeof row.comments === 'number' ? row.comments : (typeof row.comments_count === 'number' ? row.comments_count : 0),
      shares: typeof row.shares === 'number' ? row.shares : (typeof row.shares_count === 'number' ? row.shares_count : 0),
      bookmarks: typeof row.bookmarks === 'number' ? row.bookmarks : (typeof row.bookmarks_count === 'number' ? row.bookmarks_count : 0),
      isLiked: typeof row.isLiked === 'boolean' ? row.isLiked : false,
      isBookmarked: typeof row.isBookmarked === 'boolean' ? row.isBookmarked : false,
      createdAt: row.createdAt || row.created_at,
      updatedAt: row.updatedAt || row.updated_at,
      entityData,
    };
  }

  private async mapPostWithPermissions(row: PostRow, user: { userId?: string; id?: string; role?: string } | null | undefined) {
    const post = this.mapPostRow(row);
    const [canEdit, canDelete] = await Promise.all([
      PermissionService.canEditPost(user, post),
      PermissionService.canDeletePost(user, post),
    ]);
    return { ...post, canEdit, canDelete };
  }

  private resolvePostAuthor(author: unknown, userId?: string) {
    if (!author || typeof author !== 'object') {
      return author ? { ...(author as Record<string, unknown>) } : undefined;
    }
    const authorRecord = author as Record<string, unknown>;
    return {
      id: authorRecord.id || userId || '',
      username: authorRecord.username || '',
      name: authorRecord.name || '',
      displayName: authorRecord.displayName || authorRecord.display_name || '',
      display_name: authorRecord.display_name || authorRecord.displayName || '',
      email: authorRecord.email || '',
      avatar: authorRecord.avatar || '',
      avatarThumb: authorRecord.avatarThumb || '',
    };
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const body = req.body || {};

      let privacyLevel = body.privacyLevel || body.visibility || 'public';
      if (privacyLevel === 'entity_members') privacyLevel = 'public';
      if (privacyLevel === 'entity_only') privacyLevel = 'public';
      if (privacyLevel === 'followers_only') privacyLevel = 'public';

      const contentEn = typeof body.contentEn === 'string' ? body.contentEn : '';
      const contentFa = typeof body.contentFa === 'string' ? body.contentFa : '';
      const content = body.content || contentEn || contentFa || '';
      const mediaFiles = Array.isArray(body.mediaFiles) ? body.mediaFiles : [];
      const mediaUrls = Array.isArray(body.media_urls) ? body.media_urls : mediaFiles;

const result = await this.db.query(
      `INSERT INTO posts (user_id, content, media_urls, tags, visibility, allow_comments, pinned, status, approval_status, approved_by, approved_at, metadata, entity_id, entity_type, entity_data, content_fa, content_en, likes_count, comments_count, shares_count)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'approved', $9, NOW(), $10::jsonb, $11, $12, $13::jsonb, $14, $15, $16, $17, $18)
       RETURNING *`,
         [
            userId,
            content,
            JSON.stringify(mediaUrls),
            Array.isArray(body.tags) ? body.tags : [],
            body.visibility || 'public',
            body.allow_comments !== false,
            !!body.pinned,
            'active',
            userId,
            JSON.stringify(body.metadata || {}),
            body.entity_id || null,
            body.entity_type || null,
            JSON.stringify(body.entity_id && body.entity_type ? await this.fetchEntityData(body.entity_id, body.entity_type) || {} : {}),
            typeof body.content_fa === 'string' ? body.content_fa : content,
            typeof body.content_en === 'string' ? body.content_en : content,
            body.likes || 0,
            body.comments || 0,
            body.shares || 0
          ]
        );
      const postId = result.rows[0]?.id;
      if (postId && body.entity_id && body.entity_type) {
        const entityData = await this.fetchEntityData(body.entity_id, body.entity_type);
        if (entityData) {
          await this.db.query('UPDATE posts SET entity_data = $1::jsonb WHERE id = $2', [JSON.stringify(entityData), postId]);
        }
      }

      if (postId && Array.isArray(mediaUrls) && mediaUrls.length > 0) {
        const movedMediaUrls = await this.movePostMediaFromTemp(postId, mediaUrls);
        if (movedMediaUrls.length > 0) {
          await this.db.query('UPDATE posts SET media_urls = $1::jsonb WHERE id = $2', [JSON.stringify(movedMediaUrls), postId]);
        }
      }

      try {
        await this.smartPostService.savePostVersion(result.rows[0].id, result.rows[0], 'created', userId);
      } catch {
        // ignore version save errors
      }

      const finalRow = await this.db.query('SELECT * FROM posts WHERE id = $1', [postId]);
      res.status(201).json(finalRow.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  private async movePostMediaFromTemp(postId: string, mediaUrls: string[]): Promise<string[]> {
    const uploadsRoot = path.resolve(process.cwd(), '../../uploads');
    const tempDir = path.join(uploadsRoot, 'posts', 'temp');
    const targetDir = path.join(uploadsRoot, 'posts', postId);

    try {
      await fs.mkdir(targetDir, { recursive: true });
    } catch {
      return mediaUrls;
    }

    const movedUrls: string[] = [];

    for (const url of mediaUrls) {
      try {
        if (typeof url !== 'string') continue;

        if (!url.startsWith('/uploads/posts/temp/')) {
          movedUrls.push(url);
          continue;
        }

        const fileName = url.split('/').pop();
        if (!fileName || !fileName.includes('.')) {
          continue;
        }

        const srcPath = path.join(tempDir, fileName);
        const destPath = path.join(targetDir, fileName);
        const newUrl = `/uploads/posts/${postId}/${fileName}`;

        try {
          await fs.access(destPath);
          movedUrls.push(newUrl);
          continue;
        } catch {
          // not yet in target
        }

        try {
          await fs.access(srcPath);
          await fs.rename(srcPath, destPath);
          movedUrls.push(newUrl);
        } catch {
          try {
            await fs.access(destPath);
            movedUrls.push(newUrl);
          } catch {
            // missing in both temp and target
          }
        }
      } catch {
        continue;
      }
    }

    return movedUrls;
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user || null;
      const body = req.body || {};
      const author = body.author ? this.resolvePostAuthor(body.author) : undefined;

      const postResult = await this.db.query('SELECT * FROM posts WHERE id = $1 AND deleted_at IS NULL', [id]);
      if (postResult.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }

      const post = postResult.rows[0];
      const canEdit = await PermissionService.canEditPost(user, post);
      if (!canEdit) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to edit this post' });
        return;
      }

      const updates: string[] = [];
      const params: unknown[] = [];
      let idx = 1;

      const allowed = ['content', 'content_fa', 'content_en', 'tags', 'visibility', 'allow_comments', 'pinned', 'status', 'privacy_level', 'entity_id', 'entity_type', 'project_id', 'project_name', 'activity_id', 'activity_name'];
      for (const field of allowed) {
        if (field in body) {
          const val = body[field];
          updates.push(`${field} = $${idx}`);
          params.push(val);
          idx++;
        }
      }

      if ('media_urls' in body || 'mediaFiles' in body) {
        let mediaUrls = Array.isArray(body.media_urls)
          ? body.media_urls
          : Array.isArray(body.mediaFiles)
            ? body.mediaFiles
            : [];
        if (id && Array.isArray(mediaUrls) && mediaUrls.length > 0) {
          mediaUrls = await this.movePostMediaFromTemp(id, mediaUrls);
        }
        updates.push(`media_urls = $${idx}`);
        params.push(JSON.stringify(mediaUrls));
        idx++;
      }

      if ('metadata' in body) {
        updates.push(`metadata = $${idx}`);
        params.push(JSON.stringify(body.metadata || {}));
        idx++;
      }

      if ('author' in body && author) {
        updates.push(`author = $${idx}`);
        params.push(JSON.stringify(author));
        idx++;
      }

      updates.push('updated_at = NOW()');
      params.push(id);
      const result = await this.db.query(`UPDATE posts SET ${updates.join(', ')} WHERE id = $${idx} AND deleted_at IS NULL RETURNING *`, params);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }

      try {
        await this.smartPostService.savePostVersion(result.rows[0].id, result.rows[0], 'updated', user?.userId);
      } catch {
        // ignore version save errors
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async getVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const viewer = req.user || null;

      const postResult = await this.db.query('SELECT entity_id, entity_type, user_id FROM posts WHERE id = $1 AND deleted_at IS NULL', [id]);
      if (postResult.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }

      const postRow = postResult.rows[0];
      const postForCheck = {
        id,
        entity_id: postRow.entity_id,
        entity_type: postRow.entity_type,
        user_id: postRow.user_id,
      };

      if (!(await PermissionService.canViewPostHistory(viewer, postForCheck))) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to view post history' });
        return;
      }

      const versions = await this.smartPostService.getPostVersions(id);
      res.json({ data: versions });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user || null;

      const postResult = await this.db.query('SELECT * FROM posts WHERE id = $1 AND deleted_at IS NULL', [id]);
      if (postResult.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }

      const post = postResult.rows[0];
      const canDelete = await PermissionService.canDeletePost(user, post);
      if (!canDelete) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You do not have permission to delete this post' });
        return;
      }

      await this.db.query('UPDATE posts SET deleted_at = NOW() WHERE id = $1', [id]);
      res.json({ message: 'Post deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

   async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
     try {
       const viewer = req.user || null;
       const userId = viewer?.userId;
       const page = Math.max(1, parseInt(req.query.page as string || '1', 10) || 1);
       const limit = Math.max(1, parseInt(req.query.limit as string || '20', 10) || 20);

       let whereClause = 'WHERE p.deleted_at IS NULL';
       const params: unknown[] = [];
       let paramIndex = 1;

         if (!userId) {
           whereClause += ` AND p.visibility = $${paramIndex}`;
           params.push('public');
           paramIndex++;
         } else {
           whereClause += ` AND (p.visibility = $${paramIndex} OR p.user_id = $${paramIndex + 1})`;
           params.push('public', userId);
           paramIndex += 2;
         }

         const likeJoin = userId
           ? `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $2`
           : `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND false`;

         const bookmarkJoin = userId
           ? `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND b.user_id = $2`
           : `LEFT JOIN bookmarks b ON b.entity_type = 'post' AND b.entity_id = p.id AND false`;

        const limitOffsetIndex = params.length + 1;
        const query = `
          SELECT p.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role,
                 CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked",
                 CASE WHEN b.id IS NOT NULL THEN true ELSE false END as "isBookmarked"
          FROM posts p
          LEFT JOIN users u ON p.user_id = u.id
          ${likeJoin}
          ${bookmarkJoin}
           ${whereClause}
           ORDER BY GREATEST(p.created_at, p.updated_at) DESC
           LIMIT $${limitOffsetIndex} OFFSET $${limitOffsetIndex + 1}
         `;
         params.push(limit, (page - 1) * limit);
         const result = await this.db.query(query, params);
         const totalResult = await this.db.query(`SELECT COUNT(*) FROM posts p ${whereClause}`, params.slice(0, -2));
       const total = parseInt(totalResult.rows[0].count, 10);

       const data = await Promise.all(result.rows.map((row) => this.mapPostWithPermissions(row, viewer)));
       res.json({
         data,
         pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
       });
     } catch (error) {
       next(error);
     }
   }

  async uploadMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[] | undefined;

      if (!files || files.length === 0) {
        res.status(400).json({ error: 'NO_FILES', message: 'No files uploaded' });
        return;
      }

      const mediaFiles = files.map((file) => ({
        url: `/uploads/posts/temp/${file.filename}`,
        type: file.mimetype.startsWith('video') ? 'video' : 'image',
        mimetype: file.mimetype,
        originalName: file.originalname,
        size: file.size,
      }));

      res.status(201).json({ mediaFiles });
    } catch (error) {
      next(error);
    }
  }

    async getPostComments(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const { id } = req.params;
        const parent_id = req.query.parent_id as string || null;
        let query = `SELECT c.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role
                     FROM comments c
                     LEFT JOIN users u ON c.user_id = u.id
                     WHERE c.entity_type = 'post' AND c.entity_id = $1 AND c.deleted_at IS NULL`;
        const params: unknown[] = [id];
        if (parent_id) { query += ' AND c.parent_id = $2'; params.push(parent_id); }
        const result = await this.db.query(query + ' ORDER BY c.created_at ASC', params);
        const comments = result.rows.map((row) => ({
          ...row,
          comment: row.content,
          likes: parseInt(row.likes_count || '0', 10),
          likedBy: [],
          authorName: getUserDisplayName({ display_name: row.author_display_name, name: row.author_name, username: row.author_username, email: row.author_email }, 'Unknown'),
          authorUsername: row.author_username || '',
          authorAvatar: row.author_avatar || '',
          authorAvatarThumb: row.author_avatar_thumb || '',
          authorRole: row.author_role || '',
          authorEmail: row.author_email || '',
        }));

        if (comments.length > 0) {
          const commentIds = comments.map((c) => c.id);
          const likesMap = await this.interactionService.getCommentLikes(commentIds);
          for (const comment of comments) {
            const likedBy = likesMap.get(comment.id);
            if (likedBy) {
              comment.likedBy = likedBy.filter(Boolean);
            }
          }
        }

        res.json(comments);
      } catch (error) {
        next(error);
      }
    }

   async addComment(req: Request, res: Response, next: NextFunction): Promise<void> {
     try {
       const userId = req.user?.userId;
       const userEmail = req.user?.email;
       const { id } = req.params;
       const { content, parent_id } = req.body || {};
       const result = await this.db.query(
         `INSERT INTO comments (post_id, user_id, user_email, content, parent_id, entity_type, entity_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
         [id, userId, userEmail, content, parent_id || null, 'post', id]
       );
       await this.db.query(`UPDATE posts SET comments_count = COALESCE(comments_count, 0) + 1 WHERE id = $1`, [id]);
       const row = result.rows[0];
        const userResult = await this.db.query(`SELECT name, display_name, username, email, avatar_url, avatar_url as avatar_thumb, role FROM users WHERE id = $1`, [userId]);
       const userRow = userResult.rows[0] || {};
       const commentWithAuthor = {
         ...row,
         comment: row.content,
          authorName: getUserDisplayName({ ...userRow, email: userRow.email || userEmail }, 'Unknown'),
         authorUsername: userRow.username || '',
         authorAvatar: userRow.avatar_url || '',
         authorAvatarThumb: userRow.avatar_url || '',
         authorRole: userRow.role || '',
         authorEmail: userRow.email || userEmail || '',
       };
       res.status(201).json(commentWithAuthor);
     } catch (error) {
       next(error);
     }
   }

  async getPopularPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const limit = Math.max(1, parseInt(req.query.limit as string || '10', 10) || 10);
      const days = parseInt(req.query.days as string || '7', 10);
      const userId = req.user?.userId;
      
      const sinceDate = new Date();
      sinceDate.setDate(sinceDate.getDate() - days);
      
      const likeJoin = userId
        ? `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $3`
        : `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND false`;

      const result = await this.db.query(
        `SELECT p.*, 
                (SELECT COUNT(*) FROM likes WHERE entity_type = 'post' AND entity_id = p.id) as like_count,
                (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
                u.name as author_name,
                u.display_name as author_display_name,
                u.username as author_username,
                u.email as author_email,
                u.avatar_url as author_avatar,
                u.avatar_url as author_avatar_thumb,
                u.role as author_role,
                CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked"
         FROM posts p
         LEFT JOIN users u ON p.user_id = u.id
         ${likeJoin}
         WHERE p.deleted_at IS NULL 
         AND p.created_at >= $1
         ORDER BY (p.likes_count + p.comments_count) DESC
         LIMIT $2`,
        userId ? [sinceDate.toISOString(), limit, userId] : [sinceDate.toISOString(), limit]
      );

      const posts = result.rows.map((row) => {
        const mapped = this.mapPostRow(row);
        return {
          ...mapped,
          likes: row.like_count || row.likes_count || 0,
          comments: row.comment_count || row.comments_count || 0,
          views: row.views_count || 0,
          createdAt: row.created_at,
        };
      });

      res.json(posts);
    } catch (error) {
      next(error);
    }
  }

  async pinPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query('UPDATE posts SET pinned = true WHERE id = $1 RETURNING *', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }
      res.json(this.mapPostRow(result.rows[0]));
    } catch (error) {
      next(error);
    }
  }

  async unpinPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query('UPDATE posts SET pinned = false WHERE id = $1 RETURNING *', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'Post not found' });
        return;
      }
      res.json(this.mapPostRow(result.rows[0]));
    } catch (error) {
      next(error);
    }
  }

  async getMyPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const viewer = req.user || null;
      const userId = viewer?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const page = Math.max(1, parseInt(req.query.page as string || '1', 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit as string || '20', 10) || 20);

      const result = await this.db.query(
        `SELECT p.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role,
                CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked"
         FROM posts p
         LEFT JOIN users u ON p.user_id = u.id
         LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $1
         WHERE p.deleted_at IS NULL
           AND (
             p.user_id = $1
             OR EXISTS (
               SELECT 1 FROM entity_assignments ea
               WHERE ea.entity_id = p.entity_id
                 AND ea.entity_type = p.entity_type
                 AND ea.status != 'rejected'
                 AND (ea.user_id = $1 OR ea.email = $2)
             )
           )
          ORDER BY COALESCE(p.pinned, false) DESC, GREATEST(p.created_at, p.updated_at) DESC
          LIMIT $3 OFFSET $4`,
        [userId, req.user?.email, limit, (page - 1) * limit]
      );

      const totalResult = await this.db.query(
        `SELECT COUNT(*) FROM posts p
         WHERE p.deleted_at IS NULL
           AND (
             p.user_id = $1
             OR EXISTS (
               SELECT 1 FROM entity_assignments ea
               WHERE ea.entity_id = p.entity_id
                 AND ea.entity_type = p.entity_type
                 AND ea.status != 'rejected'
                 AND (ea.user_id = $1 OR ea.email = $2)
             )
           )`,
        [userId, req.user?.email]
      );

      const total = parseInt(totalResult.rows[0].count, 10);
      const data = await Promise.all(result.rows.map((row) => this.mapPostWithPermissions(row, viewer)));
      res.json({ data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
    } catch (error) {
      next(error);
    }
  }

  async searchPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = req.query.q as string || '';
      const searchTerm = `%${q}%`;
      const userId = req.user?.userId;
      const likeJoin = userId
        ? `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND l.user_id = $2`
        : `LEFT JOIN likes l ON l.entity_type = 'post' AND l.entity_id = p.id AND false`;
      const result = await this.db.query(
        `SELECT p.*, u.name as author_name, u.display_name as author_display_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role,
                CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END as "isLiked"
         FROM posts p
         LEFT JOIN users u ON p.user_id = u.id
         ${likeJoin}
          WHERE p.deleted_at IS NULL AND (p.content ILIKE $1 OR p.title ILIKE $1)
          ORDER BY GREATEST(p.created_at, p.updated_at) DESC`,
        userId ? [searchTerm, userId] : [searchTerm]
      );
      const posts = result.rows.map((row) => this.mapPostRow(row));
      res.json({ data: posts });
    } catch (error) {
      next(error);
    }
  }

  async getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const totalResult = await this.db.query('SELECT COUNT(*) FROM posts WHERE deleted_at IS NULL');
      const total = parseInt(totalResult.rows[0].count, 10);
      res.json({ total, data: [] });
    } catch (error) {
      next(error);
    }
  }

  async approvePost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;
      if (!user?.userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const result = await this.smartPostService.approvePost(id, user.userId);
      if (!result) {
        res.status(404).json({ error: 'Post not found or cannot be approved' });
        return;
      }
      res.json({ data: result, message: 'Post approved successfully' });
    } catch (error) {
      next(error);
    }
  }

  async rejectPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const user = req.user;
      if (!user?.userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const result = await this.smartPostService.rejectPost(id, user.userId, reason);
      if (!result) {
        res.status(404).json({ error: 'Post not found or cannot be rejected' });
        return;
      }
      res.json({ data: result, message: 'Post rejected successfully' });
    } catch (error) {
      next(error);
    }
  }

  async deletePostByOwner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const user = req.user;
      if (!user?.userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const result = await this.smartPostService.deletePostByOwner(id, user.userId);
      if (!result) {
        res.status(404).json({ error: 'Post not found or cannot be deleted' });
        return;
      }
      res.json({ data: result, message: 'Post deleted by owner' });
    } catch (error) {
      next(error);
    }
  }

  async getPendingApprovalPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      if (!user?.userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const posts = await this.smartPostService.getPendingApprovalPosts(user.userId);
      res.json({ data: posts });
    } catch (error) {
      next(error);
    }
  }

  private async fetchEntityData(entityId: string, entityType: string) {
    try {
      let title = '';
      let coverImageUrl: string | null = null;
      let mediaUrls: string[] = [];

      if (entityType === 'project') {
        const result = await this.db.query('SELECT projectname as title, cover_image_url, image_album FROM projects WHERE id = $1 AND deleted_at IS NULL', [entityId]);
        const row = result.rows[0];
        if (row) {
          title = row.title || '';
          coverImageUrl = row.cover_image_url || null;
          mediaUrls = Array.isArray(row.image_album) ? row.image_album : (typeof row.image_album === 'string' ? (() => { try { return JSON.parse(row.image_album); } catch { return []; } })() : []);
        }
      } else if (entityType === 'activity') {
        const result = await this.db.query("SELECT title, cover_image_url, metadata->'image_album' as image_album FROM activities WHERE id = $1 AND deleted_at IS NULL", [entityId]);
        const row = result.rows[0];
        if (row) {
          title = row.title || '';
          coverImageUrl = row.cover_image_url || null;
          mediaUrls = Array.isArray(row.image_album) ? row.image_album : (typeof row.image_album === 'string' ? (() => { try { return JSON.parse(row.image_album); } catch { return []; } })() : []);
        }
      } else if (entityType === 'resource') {
        const result = await this.db.query('SELECT title, cover_image_url, image_album FROM resources WHERE id = $1 AND deleted_at IS NULL', [entityId]);
        const row = result.rows[0];
        if (row) {
          title = row.title || '';
          coverImageUrl = row.cover_image_url || null;
          mediaUrls = Array.isArray(row.image_album) ? row.image_album : (typeof row.image_album === 'string' ? (() => { try { return JSON.parse(row.image_album); } catch { return []; } })() : []);
        }
      }

      const column = entityType === 'project' ? 'project_id' : entityType === 'activity' ? 'activity_id' : 'resource_id';
      const mediaResult = await this.db.query(
        `SELECT file_url FROM media_files WHERE ${column} = $1 AND deleted_at IS NULL`,
        [entityId]
      );
      for (const row of mediaResult.rows) {
        if (typeof row.file_url === 'string' && row.file_url && !mediaUrls.includes(row.file_url)) {
          mediaUrls.push(row.file_url);
        }
      }

      return {
        title,
        cover_image_url: coverImageUrl,
        media_urls: mediaUrls,
      };
    } catch (error) {
      console.error('Error fetching entity data for post:', error);
      return null;
    }
  }
}

export default new InteractionController();
export { PostController };
