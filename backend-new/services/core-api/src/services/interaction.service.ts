import { Pool } from 'pg';
import { getDatabase } from '@shared/database/connection';

class InteractionService {
  private db: Pool;

  constructor(db?: Pool) {
    this.db = db || getDatabase();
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

  // Likes
  async likeEntity(entityType: string, entityId: string, userId: string, userEmail: string) {
    const result = await this.db.query(
      `INSERT INTO likes (entity_type, entity_id, user_id, user_email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
      [entityType, entityId, userId, userEmail]
    );

    const liked = result.rows.length > 0;

    if (entityType === 'project') {
      await this.db.query(`UPDATE projects SET updated_at = NOW() WHERE id = $1`, [entityId]);
    }

    const likesCountResult = await this.db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

    const likedByResult = await this.db.query(
      `SELECT user_email FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

    return { likes: likesCount, likedBy, liked };
  }

  async unlikeEntity(entityType: string, entityId: string, userId: string) {
    await this.db.query(
      `DELETE FROM likes WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
      [entityType, entityId, userId]
    );

    const likesCountResult = await this.db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

    const likedByResult = await this.db.query(
      `SELECT user_email FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

    return { likes: likesCount, likedBy, liked: false };
  }

  async getLikes(entityType: string, entityId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    return parseInt(result.rows[0]?.count || '0', 10);
  }

  async getUserLikes(userId: string, entityType?: string) {
    if (entityType) {
      const result = await this.db.query(
        `SELECT * FROM likes WHERE user_id = $1 AND entity_type = $2 ORDER BY created_at DESC`,
        [userId, entityType]
      );
      return result.rows;
    }
    const result = await this.db.query(
      `SELECT * FROM likes WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async isLiked(entityType: string, entityId: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      'SELECT * FROM likes WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3',
      [entityType, entityId, userId]
    );
    return result.rows.length > 0;
  }

  // Comments
  async createComment(
    entityType: string,
    entityId: string,
    userId: string,
    userEmail: string,
    text: string,
    parentId?: string
  ) {
    const result = await this.db.query(
      `INSERT INTO comments (entity_type, entity_id, user_id, user_email, content, parent_id, post_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [entityType, entityId, userId, userEmail, text, parentId || null, entityType === 'post' ? entityId : null]
    );

    if (result.rows.length > 0) {
      await this.db.query(
        `UPDATE ${this.tableName(entityType)} SET comments_count = COALESCE(comments_count, 0) + 1 WHERE id = $1`,
        [entityId]
      );
    }

    return result.rows[0];
  }

  async getComments(entityType: string, entityId: string) {
    const result = await this.db.query(
      `SELECT c.*, u.name as author_name, u.username as author_username, u.email as author_email, u.avatar_url as author_avatar, u.avatar_url as author_avatar_thumb, u.role as author_role FROM comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.entity_type = $1 AND c.entity_id = $2 AND c.deleted_at IS NULL
       ORDER BY c.created_at ASC`,
      [entityType, entityId]
    );

    const commentMap = new Map();
    const roots: Array<Record<string, unknown>> = [];
    const allCommentIds: string[] = [];

    for (const row of result.rows) {
      const comment = {
        ...row,
        comment: row.content,
        likes: parseInt(row.likes_count || '0', 10),
        likedBy: [],
        replies: [],
        authorName: row.author_name || 'Unknown',
        authorUsername: row.author_username || '',
        authorAvatar: row.author_avatar || '',
        authorAvatarThumb: row.author_avatar_thumb || '',
        authorRole: row.author_role || '',
        authorEmail: row.author_email || '',
      };
      commentMap.set(comment.id, comment);
      allCommentIds.push(comment.id);
    }

    if (allCommentIds.length > 0) {
      const likesResult = await this.db.query(
        `SELECT entity_id, user_email FROM likes WHERE entity_type = 'comment' AND entity_id = ANY($1::uuid[])`,
        [allCommentIds]
      );
      const likesMap = new Map<string, string[]>();
      for (const row of likesResult.rows) {
        const cid = row.entity_id as string;
        let emails = likesMap.get(cid);
        if (!emails) {
          emails = [];
          likesMap.set(cid, emails);
        }
        emails.push(row.user_email as string);
      }
      for (const [cid, emails] of likesMap) {
        if (commentMap.has(cid)) {
          commentMap.get(cid).likedBy = emails.filter(Boolean);
        }
      }
    }

    for (const comment of commentMap.values()) {
      if (comment.parent_id && commentMap.has(comment.parent_id)) {
        commentMap.get(comment.parent_id).replies.push(comment);
      } else {
        roots.push(comment);
      }
    }

    return roots;
  }

  async getCommentLikes(commentIds: string[]): Promise<Map<string, string[]>> {
    if (commentIds.length === 0) {
      return new Map();
    }

    const likesResult = await this.db.query(
      `SELECT entity_id, user_email FROM likes WHERE entity_type = 'comment' AND entity_id = ANY($1::uuid[])`,
      [commentIds]
    );

    const likesMap = new Map<string, string[]>();
    for (const row of likesResult.rows) {
      const cid = row.entity_id as string;
      let emails = likesMap.get(cid);
      if (!emails) {
        emails = [];
        likesMap.set(cid, emails);
      }
      emails.push(row.user_email as string);
    }

    return likesMap;
  }

  async updateComment(id: string, userId: string, text: string) {
    const result = await this.db.query(
      `UPDATE comments SET content = $1, updated_at = NOW()
       WHERE id = $2 AND user_id = $3 AND deleted_at IS NULL RETURNING *`,
      [text, id, userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0];
  }

  async deleteComment(id: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE comments SET deleted_at = NOW()
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING id, entity_type, entity_id`,
      [id, userId]
    );
    if (result.rows.length > 0) {
      const row = result.rows[0];
      if (row.entity_type && row.entity_id) {
        await this.db.query(
          `UPDATE ${this.tableName(row.entity_type)} SET comments_count = COALESCE(comments_count, 0) - 1 WHERE id = $1 AND comments_count > 0`,
          [row.entity_id]
        );
      }
    }
    return result.rows.length > 0;
  }

  async likeComment(commentId: string, userId: string, userEmail: string) {
    const result = await this.db.query(
      `INSERT INTO likes (entity_type, entity_id, user_id, user_email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
      ['comment', commentId, userId, userEmail]
    );

    const liked = result.rows.length > 0;

    if (liked) {
      await this.db.query(
        `UPDATE comments SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = $1`,
        [commentId]
      );
    }

    const likesCountResult = await this.db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
      [commentId]
    );
    const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

    const likedByResult = await this.db.query(
      `SELECT user_email FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
      [commentId]
    );
    const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

    return { likes: likesCount, likedBy, liked };
  }

  async unlikeComment(commentId: string, userId: string) {
    await this.db.query(
      `DELETE FROM likes WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
      ['comment', commentId, userId]
    );

    await this.db.query(
      `UPDATE comments SET likes_count = COALESCE(likes_count, 0) - 1 WHERE id = $1 AND likes_count > 0`,
      [commentId]
    );

    const likesCountResult = await this.db.query(
      `SELECT COUNT(*) as count FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
      [commentId]
    );
    const likesCount = parseInt(likesCountResult.rows[0]?.count || '0', 10);

    const likedByResult = await this.db.query(
      `SELECT user_email FROM likes WHERE entity_type = 'comment' AND entity_id = $1`,
      [commentId]
    );
    const likedBy = likedByResult.rows.map((r) => r.user_email).filter(Boolean);

    return { likes: likesCount, likedBy, liked: false };
  }

  // Shares
  async shareEntity(entityType: string, entityId: string, userId: string, targetEmails?: string[]) {
    const targetEmail = targetEmails?.[0] || null;
    const result = await this.db.query(
      `INSERT INTO shares (entity_type, entity_id, user_id, target_user_email)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [entityType, entityId, userId, targetEmail]
    );

    if (entityType === 'post') {
      await this.db.query(
        `UPDATE posts SET shares_count = COALESCE(shares_count, 0) + 1 WHERE id = $1`,
        [entityId]
      );
    }

    return result.rows[0];
  }

  async getShares(entityType: string, entityId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT COUNT(*) as count FROM shares WHERE entity_type = $1 AND entity_id = $2`,
      [entityType, entityId]
    );
    return parseInt(result.rows[0]?.count || '0', 10);
  }

  async getUserShares(userId: string) {
    const result = await this.db.query(
      `SELECT * FROM shares WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async getEntityShareRecipients(entityType: string, entityId: string) {
    const result = await this.db.query(
      `SELECT s.target_user_email, s.created_at, u.id as user_id, u.name, u.username
       FROM shares s
       LEFT JOIN users u ON u.email = s.target_user_email
       WHERE s.entity_type = $1 AND s.entity_id = $2
       ORDER BY s.created_at DESC`,
      [entityType, entityId]
    );
    return result.rows;
  }

  // Bookmarks
  async bookmarkEntity(entityType: string, entityId: string, userId: string, userEmail: string) {
    const result = await this.db.query(
      `INSERT INTO bookmarks (entity_type, entity_id, user_id, user_email)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (entity_type, entity_id, user_id) DO NOTHING RETURNING *`,
      [entityType, entityId, userId, userEmail]
    );

    const bookmarked = result.rows.length > 0;

    if (bookmarked && (entityType === 'project' || entityType === 'post')) {
      await this.db.query(
        `UPDATE ${entityType === 'project' ? 'projects' : 'posts'} SET bookmarks_count = COALESCE(bookmarks_count, 0) + 1 WHERE id = $1`,
        [entityId]
      );
    }

    return { bookmarked, message: bookmarked ? 'Bookmarked' : 'Already bookmarked' };
  }

  async unbookmarkEntity(entityType: string, entityId: string, userId: string) {
    await this.db.query(
      `DELETE FROM bookmarks WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3`,
      [entityType, entityId, userId]
    );

    if (entityType === 'project' || entityType === 'post') {
      await this.db.query(
        `UPDATE ${entityType === 'project' ? 'projects' : 'posts'} SET bookmarks_count = COALESCE(bookmarks_count, 0) - 1 WHERE id = $1 AND bookmarks_count > 0`,
        [entityId]
      );
    }

    return { bookmarked: false, message: 'Bookmark removed' };
  }

  async getBookmarks(userId: string) {
    const result = await this.db.query(
      `SELECT * FROM bookmarks WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async isBookmarked(entityType: string, entityId: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      'SELECT * FROM bookmarks WHERE entity_type = $1 AND entity_id = $2 AND user_id = $3',
      [entityType, entityId, userId]
    );
    return result.rows.length > 0;
  }

  async enrichEntityWithInteractions(entity: Record<string, unknown>, userId?: string) {
    const entityType = String(entity.entity_type || entity.type || '');
    const entityId = String(entity.id || entity.entity_id || '');

    if (!entityType || !entityId) {
      return entity;
    }

    const [likesCount, commentsCountResult, sharesCount] = await Promise.all([
      this.getLikes(entityType, entityId),
      this.db.query(
        `SELECT COUNT(*) as count FROM comments WHERE entity_type = $1 AND entity_id = $2 AND deleted_at IS NULL`,
        [entityType, entityId]
      ),
      this.getShares(entityType, entityId),
    ]);

    const commentsCount = parseInt(commentsCountResult.rows[0]?.count || '0', 10);

    const enriched: Record<string, unknown> & {
      entity_type: string;
      likes: number;
      likesCount: number;
      commentsCount: number;
      shares: number;
      sharesCount: number;
      liked?: boolean;
      bookmarked?: boolean;
    } = {
      ...entity,
      entity_type: entityType,
      likes: likesCount,
      likesCount,
      commentsCount,
      shares: sharesCount,
      sharesCount,
    };

    if (userId) {
      enriched.liked = await this.isLiked(entityType, entityId, userId);
      enriched.bookmarked = await this.isBookmarked(entityType, entityId, userId);
    }

    return enriched;
  }

  // Aliases for backward compatibility
  async like(entityType: string, entityId: string, userId: string, userEmail: string) {
    return this.likeEntity(entityType, entityId, userId, userEmail);
  }

  async unlike(entityType: string, entityId: string, userId: string) {
    return this.unlikeEntity(entityType, entityId, userId);
  }

  async share(entityType: string, entityId: string, userId: string, targetEmails?: string[]) {
    return this.shareEntity(entityType, entityId, userId, targetEmails);
  }

  async bookmark(entityType: string, entityId: string, userId: string, userEmail: string) {
    return this.bookmarkEntity(entityType, entityId, userId, userEmail);
  }

  async unbookmark(entityType: string, entityId: string, userId: string) {
    return this.unbookmarkEntity(entityType, entityId, userId);
  }
}

export { InteractionService };
export default new InteractionService(getDatabase());
