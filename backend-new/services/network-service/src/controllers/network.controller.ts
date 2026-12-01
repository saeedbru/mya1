import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';

class NetworkController {
  private db = getDatabase();

  async followUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { userId: targetUserId } = req.body;

      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      if (userId === targetUserId) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'Cannot follow yourself' });
        return;
      }

      const existingFollow = await this.db.query(
        'SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2',
        [userId, targetUserId]
      );

      if (existingFollow.rows.length > 0) {
        res.status(400).json({ error: 'ALREADY_FOLLOWING', message: 'Already following this user' });
        return;
      }

      const targetUserResult = await this.db.query('SELECT * FROM users WHERE id = $1', [targetUserId]);
      if (!targetUserResult.rows[0]) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      await this.db.query('INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)', [userId, targetUserId]);
      await this.db.query('UPDATE users SET following = array_append(following, $1) WHERE id = $2', [targetUserId, userId]);

      res.status(201).json({ success: true, message: 'Followed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async unfollowUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { userId: targetUserId } = req.params;

      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      await this.db.query('DELETE FROM follows WHERE follower_id = $1 AND following_id = $2', [userId, targetUserId]);
      await this.db.query('UPDATE users SET following = array_remove(following, $1) WHERE id = $2', [targetUserId, userId]);

      res.json({ success: true, message: 'Unfollowed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getFollowers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.userId || (req as any).user?.userId;

      const result = await this.db.query(
        `SELECT u.* FROM users u
         INNER JOIN follows f ON u.id = f.follower_id
         WHERE f.following_id = $1
         ORDER BY f.created_at DESC`,
        [userId]
      );

      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.userId || (req as any).user?.userId;

      const result = await this.db.query(
        `SELECT u.* FROM users u
         INNER JOIN follows f ON u.id = f.following_id
         WHERE f.follower_id = $1
         ORDER BY f.created_at DESC`,
        [userId]
      );

      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const limit = Math.max(1, parseInt(req.query.limit as string || '10', 10) || 10);

      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const followingResult = await this.db.query(
        `SELECT following_id FROM follows WHERE follower_id = $1`,
        [userId]
      );
      const followingIds = new Set(followingResult.rows.map((r: any) => r.following_id));

      const result = await this.db.query(
        `SELECT u.* FROM users u
         WHERE u.id != $1
           AND u.status = 'active'
           AND NOT (u.following @> ARRAY[$1]::uuid[])
         ORDER BY u.created_at DESC
         LIMIT $2`,
        [userId, limit]
      );

      const suggestions = result.rows.filter((user: any) => !followingIds.has(user.id));
      res.json(suggestions);
    } catch (error) {
      next(error);
    }
  }

  async isFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { userId: targetUserId } = req.params;

      if (!userId) {
        res.json({ following: false });
        return;
      }

      const result = await this.db.query(
        'SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2',
        [userId, targetUserId]
      );

      res.json({ following: result.rows.length > 0 });
    } catch (error) {
      next(error);
    }
  }

  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId } = req.params;

      const userResult = await this.db.query('SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL', [userId]);
      if (!userResult.rows[0]) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const user = userResult.rows[0];

      const followersCountResult = await this.db.query('SELECT COUNT(*) as count FROM follows WHERE following_id = $1', [userId]);
      const followingCountResult = await this.db.query('SELECT COUNT(*) as count FROM follows WHERE follower_id = $1', [userId]);

      res.json({
        ...user,
        followersCount: parseInt(followersCountResult.rows[0]?.count || '0', 10),
        followingCount: parseInt(followingCountResult.rows[0]?.count || '0', 10),
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new NetworkController();
