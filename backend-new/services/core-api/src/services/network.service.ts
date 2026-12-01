import { Pool } from 'pg';
import { getDatabase } from '@shared/database/connection';

class NetworkService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  async followUser(followerId: string, followingId: string): Promise<any> {
    if (followerId === followingId) {
      throw new Error('Cannot follow yourself');
    }

    const existing = await this.db.query(
      'SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId]
    );
    if (existing.rows.length > 0) {
      return existing.rows[0];
    }

    const result = await this.db.query(
      'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2) RETURNING *',
      [followerId, followingId]
    );
    return result.rows[0];
  }

  async unfollowUser(followerId: string, followingId: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async getFollowers(userId: string): Promise<any[]> {
    const result = await this.db.query(
      `SELECT u.* FROM users u
       INNER JOIN follows f ON u.id = f.follower_id
       WHERE f.following_id = $1
       ORDER BY f.created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async getFollowing(userId: string): Promise<any[]> {
    const result = await this.db.query(
      `SELECT u.* FROM users u
       INNER JOIN follows f ON u.id = f.following_id
       WHERE f.follower_id = $1
       ORDER BY f.created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async getSuggestions(userId: string, limit: number = 10): Promise<any[]> {
    const followingResult = await this.db.query(
      'SELECT following_id FROM follows WHERE follower_id = $1',
      [userId]
    );
    const followingIds = new Set(followingResult.rows.map((r: any) => r.following_id));
    followingIds.add(userId);

    const result = await this.db.query(
      `SELECT * FROM users
       WHERE id != ALL($1::uuid[])
         AND status = 'active'
         AND deleted_at IS NULL
       ORDER BY created_at DESC
       LIMIT $2`,
      [Array.from(followingIds), limit]
    );
    return result.rows.filter((u: any) => !followingIds.has(u.id));
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const result = await this.db.query(
      'SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId]
    );
    return result.rows.length > 0;
  }
}

export default new NetworkService();
