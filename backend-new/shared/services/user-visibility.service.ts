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
  buildVisibilityFilter(viewerId: string | null, tableAlias: string = 'u', parameterIndex: number = 1): { condition: string; params: any[] } {
    const params: any[] = [];
    const effectiveVisibility = `COALESCE(
      (
        SELECT COALESCE(
          us.value->'privacy'->>'profileVisibility',
          ps.value->>'profileVisibility',
          us.value->'privacy'->>'profile_visibility',
          ps.value->>'profile_visibility'
        )
        FROM settings us
        LEFT JOIN settings ps
          ON ps.scope = 'user'
         AND ps.user_id = us.user_id
         AND ps.key = 'privacy_settings'
        WHERE us.scope = 'user'
          AND us.user_id = ${tableAlias}.id
          AND us.key = 'user_settings'
        LIMIT 1
      ),
      (
        SELECT COALESCE(ps.value->>'profileVisibility', ps.value->>'profile_visibility')
        FROM settings ps
        WHERE ps.scope = 'user'
          AND ps.user_id = ${tableAlias}.id
          AND ps.key = 'privacy_settings'
        LIMIT 1
      ),
      CASE
        WHEN ${tableAlias}.profile_visibility = 'friends' THEN 'contacts_only'
        ELSE ${tableAlias}.profile_visibility
      END,
      'public'
    )`;

    if (!viewerId) {
      return {
        condition: `(${effectiveVisibility} = 'public')`,
        params: []
      };
    }

    const viewerIdParam = `$${parameterIndex}`;
    params.push(viewerId);

    const condition = `(
      ${effectiveVisibility} = 'public'
      OR ${tableAlias}.id = ${viewerIdParam}::uuid
      OR (
        ${effectiveVisibility} = 'contacts_only'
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