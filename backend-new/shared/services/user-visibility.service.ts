import { getDatabase } from '../database/connection';
import { Pool } from 'pg';

export type ProfileVisibility = 'public' | 'private' | 'contacts_only';

export interface UserVisibilityCheckResult {
  canView: boolean;
  reason: 'public' | 'self' | 'contact' | 'private' | 'blocked';
}

/**
 * Check if a viewer can see a target user's profile based on privacy settings
 * and network relationships (follows).
 */
export class UserVisibilityService {
  private db: Pool;

  constructor() {
    this.db = getDatabase();
  }

  /**
   * Check if viewer can see target user's profile
   */
  async canViewUser(viewerId: string | null, targetUser: any): Promise<UserVisibilityCheckResult> {
    // User can always see themselves
    if (viewerId && targetUser.id === viewerId) {
      return { canView: true, reason: 'self' };
    }

    // Get target user's privacy settings
    const privacy = targetUser.privacy || targetUser.privacy_settings || targetUser.user_settings?.privacy || {};
    const profileVisibility: ProfileVisibility = privacy.profileVisibility || targetUser.profile_visibility || 'public';

    // Public profiles are visible to everyone
    if (profileVisibility === 'public') {
      return { canView: true, reason: 'public' };
    }

    // Private profiles are only visible to self (handled above)
    if (profileVisibility === 'private') {
      return { canView: false, reason: 'private' };
    }

    // Contacts-only: check if viewer is in target's network (followers or following)
    if (profileVisibility === 'contacts_only') {
      if (!viewerId) {
        return { canView: false, reason: 'private' };
      }

      // Check if viewer follows target OR target follows viewer (mutual or one-way connection)
      const followResult = await this.db.query(
        `SELECT 1 FROM follows WHERE (follower_id = $1 AND following_id = $2) OR (follower_id = $2 AND following_id = $1) LIMIT 1`,
        [viewerId, targetUser.id]
      );

      if (followResult.rows.length > 0) {
        return { canView: true, reason: 'contact' };
      }

      return { canView: false, reason: 'private' };
    }

    // Default to private for unknown visibility values
    return { canView: false, reason: 'private' };
  }

  /**
   * Build SQL condition for filtering users by visibility for a given viewer
   * Returns a WHERE clause fragment and parameter values
   */
  buildVisibilityFilter(viewerId: string | null, tableAlias: string = 'u'): { condition: string; params: any[] } {
    const params: any[] = [];
    let idx = 1;

    if (!viewerId) {
      // Guest users can only see public profiles
      return {
        condition: `${tableAlias}.profile_visibility = 'public'`,
        params: []
      };
    }

    // Authenticated users can see:
    // 1. Public profiles
    // 2. Their own profile
    // 3. Profiles with contacts_only where there's a follow relationship
    const viewerIdParam = `$${idx++}`;
    params.push(viewerId);

    const condition = `(
      ${tableAlias}.profile_visibility = 'public'
      OR ${tableAlias}.id = ${viewerIdParam}::uuid
      OR (
        ${tableAlias}.profile_visibility = 'contacts_only'
        AND EXISTS (
          SELECT 1 FROM follows f
          WHERE (f.follower_id = ${viewerIdParam}::uuid AND f.following_id = ${tableAlias}.id)
             OR (f.follower_id = ${tableAlias}.id AND f.following_id = ${viewerIdParam}::uuid)
        )
      )
    )`;

    return { condition, params };
  }

  /**
   * Get list of user IDs that the viewer can see (for bulk operations)
   */
  async getVisibleUserIds(viewerId: string | null): Promise<string[]> {
    if (!viewerId) {
      const result = await this.db.query(`SELECT id FROM users WHERE profile_visibility = 'public' AND deleted_at IS NULL`);
      return result.rows.map((r: any) => r.id);
    }

    const result = await this.db.query(
      `SELECT u.id FROM users u
       WHERE u.deleted_at IS NULL
         AND (
           u.profile_visibility = 'public'
           OR u.id = $1::uuid
           OR (
             u.profile_visibility = 'contacts_only'
             AND EXISTS (
               SELECT 1 FROM follows f
               WHERE (f.follower_id = $1::uuid AND f.following_id = u.id)
                  OR (f.follower_id = u.id AND f.following_id = $1::uuid)
             )
           )
         )`,
      [viewerId]
    );

    return result.rows.map((r: any) => r.id);
  }
}

export default new UserVisibilityService();