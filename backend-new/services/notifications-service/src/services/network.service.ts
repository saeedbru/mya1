import { getDatabase } from '@shared/database/connection';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { UserProfile, UserSuggestion, NetworkStats, Follow } from '../types/notifications.types';

class NetworkService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  async followUser(followerId: string, followingId: string): Promise<Follow> {
    if (followerId === followingId) {
      throw new Error('Cannot follow yourself');
    }

    const existingResult = await this.db.query(
      'SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId]
    );

    if (existingResult.rows.length > 0) {
      return existingResult.rows[0];
    }

    const id = uuidv4();
    const result = await this.db.query(
      `INSERT INTO follows (id, follower_id, following_id, created_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [id, followerId, followingId]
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

  async getFollowers(userId: string, limit: number = 20, offset: number = 0): Promise<Follow[]> {
    const result = await this.db.query(
      `SELECT * FROM follows WHERE following_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, Math.min(limit, 100), offset]
    );
    return result.rows;
  }

  async getFollowing(userId: string, limit: number = 20, offset: number = 0): Promise<Follow[]> {
    const result = await this.db.query(
      `SELECT * FROM follows WHERE follower_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, Math.min(limit, 100), offset]
    );
    return result.rows;
  }

  async getUserProfile(currentUserId: string, userId: string): Promise<UserProfile | null> {
    const userResult = await this.db.query(
      `SELECT id, name, email, avatar_url, bio, role, organization_id, created_at FROM users WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return null;
    }

    const user = userResult.rows[0];

    const followResult = currentUserId ? await this.db.query(
      'SELECT id FROM follows WHERE follower_id = $1 AND following_id = $2',
      [currentUserId, userId]
    ) : { rows: [] };

    const followerCountResult = await this.db.query(
      'SELECT COUNT(*) as count FROM follows WHERE following_id = $1',
      [userId]
    );

    const followingCountResult = await this.db.query(
      'SELECT COUNT(*) as count FROM follows WHERE follower_id = $1',
      [userId]
    );

    return {
      ...user,
      is_following: followResult.rows.length > 0,
      follower_count: parseInt(followerCountResult.rows[0].count),
      following_count: parseInt(followingCountResult.rows[0].count),
    };
  }

  async getSuggestions(userId: string, limit: number = 20): Promise<UserSuggestion[]> {
    const currentUserResult = await this.db.query(
      'SELECT id, role, organization_id, bio, avatar_url FROM users WHERE id = $1',
      [userId]
    );

    if (currentUserResult.rows.length === 0) {
      return [];
    }

    const currentUser = currentUserResult.rows[0];

    const followingResult = await this.db.query(
      'SELECT following_id FROM follows WHERE follower_id = $1',
      [userId]
    );
    const followingIds = followingResult.rows.map((row: any) => row.following_id);
    followingIds.push(userId);

    const candidatesResult = await this.db.query(
      `SELECT id, name, email, avatar_url, bio, role, organization_id, created_at FROM users WHERE id != ALL($1::uuid[]) AND deleted_at IS NULL`,
      [followingIds]
    );

    const candidates = candidatesResult.rows;
    const suggestions: UserSuggestion[] = [];

    for (const candidate of candidates) {
      const score = await this.calculateSuggestionScore(userId, candidate, currentUser);
      suggestions.push({
        ...candidate,
        score: score.total,
        score_breakdown: score.breakdown,
      });
    }

    suggestions.sort((a, b) => b.score - a.score);
    return suggestions.slice(0, Math.min(limit, 100));
  }

  private async calculateSuggestionScore(currentUserId: string, candidate: any, currentUser: any): Promise<{ total: number; breakdown: any }> {
    const mutualConnectionsResult = await this.db.query(
      `SELECT COUNT(*) as count FROM follows f1
       JOIN follows f2 ON f1.following_id = f2.follower_id
       WHERE f1.follower_id = $1 AND f2.following_id = $2`,
      [currentUserId, candidate.id]
    );
    const mutualConnections = parseInt(mutualConnectionsResult.rows[0].count);

    const sameRole = currentUser.role && candidate.role && currentUser.role === candidate.role ? 1 : 0;
    const sameOrg = currentUser.organization_id && candidate.organization_id && currentUser.organization_id === candidate.organization_id ? 1 : 0;

    const bioCompleteness = candidate.bio && candidate.bio.length > 10 ? 1 : 0;
    const avatar = candidate.avatar_url ? 1 : 0;

    const recentActivityResult = await this.db.query(
      `SELECT COUNT(*) as count FROM inbox WHERE to_user_id = $1 AND created_at > NOW() - INTERVAL '7 days'`,
      [candidate.id]
    );
    const recentActivity = parseInt(recentActivityResult.rows[0].count) > 0 ? 1 : 0;

    const breakdown = {
      mutual_connections: Math.min(mutualConnections, 10),
      same_role: sameRole * 5,
      same_org: sameOrg * 5,
      bio_completeness: bioCompleteness * 2,
      avatar: avatar * 2,
      recent_activity: recentActivity * 3,
    };

    const total = Object.values(breakdown).reduce((sum: number, val: any) => sum + val, 0);

    return { total, breakdown };
  }

  async getNetworkStats(userId: string): Promise<NetworkStats> {
    const followersResult = await this.db.query(
      'SELECT COUNT(*) as count FROM follows WHERE following_id = $1',
      [userId]
    );

    const followingResult = await this.db.query(
      'SELECT COUNT(*) as count FROM follows WHERE follower_id = $1',
      [userId]
    );

    const mutualResult = await this.db.query(
      `SELECT COUNT(*) as count FROM follows f1
       JOIN follows f2 ON f1.following_id = f2.follower_id
       WHERE f1.follower_id = $1 AND f2.following_id = $1`,
      [userId]
    );

    return {
      followers_count: parseInt(followersResult.rows[0].count),
      following_count: parseInt(followingResult.rows[0].count),
      mutual_connections: parseInt(mutualResult.rows[0].count),
    };
  }
}

export { NetworkService };
export default new NetworkService();