import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import { getRedis } from '@shared/database/redis.connection';
import inboxService, { getRecipientLocale, isEmailEnabledForUser, isSmsEnabledForUser } from '@shared/services/inbox.service';
import maskingService, { getUserDisplayName } from '@shared/services/masking.service';
import { translateRoleLabel } from '@shared/services/inbox-template.service';
import networkService from '../services/network.service';
import { i18nService } from '@shared/i18n/i18n.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import path from 'path';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { sendEmail } from '../services/email.service';
import { sendSms } from '@shared/services/sms.service';

class UserController {
  private db = getDatabase();
  private maskingService = maskingService;
  private networkService: typeof networkService = networkService;

  async followUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (userId === targetUserId) {
        res.status(400).json({
          error: 'INVALID_REQUEST',
          message: 'Cannot follow yourself'
        });
        return;
      }

      const targetUserResult = await this.db.query(
        'SELECT * FROM users WHERE id = $1',
        [targetUserId]
      );
      const targetUser = targetUserResult.rows[0];

      if (!targetUser) {
        res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      await this.networkService.followUser(userId, targetUserId);

      try {
        const locale = getRequestLocale(req);
        const currentUserResult = await this.db.query(
          'SELECT username, name, display_name, email FROM users WHERE id = $1',
          [userId]
        );
        const currentUser = currentUserResult.rows[0];
        const displayName = getUserDisplayName(currentUser, userId);
        await inboxService.sendInboxNotification(
          targetUserId,
          'follow',
          i18nService.t('notification.follow_notification', locale, { userName: displayName }),
          i18nService.t('notification.follow_notification', locale, { userName: displayName }),
          i18nService.t('notification.follow_notification', 'fa', { userName: displayName }),
          userId,
          undefined,
          undefined,
          { key: 'notification.follow_notification', params: { userName: displayName } }
        );
      } catch (inboxError) {
        console.error('Failed to send inbox notification:', inboxError);
      }

      res.json({ success: true, message: 'Followed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async unfollowUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const didUnfollow = await this.networkService.unfollowUser(userId, targetUserId);

      if (didUnfollow) {
        try {
          await getRedis().publish(
            'network:follow-changed',
            JSON.stringify({ action: 'unfollow', followerId: userId, followingId: targetUserId })
          );
        } catch (publishError) {
          console.error('Failed to publish follow change event:', publishError);
        }
      }

      res.json({ success: true, message: 'Unfollowed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.id;
      const following = await this.networkService.getFollowing(userId);
      res.json(following);
    } catch (error) {
      next(error);
    }
  }

  async getFollowers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.id;
      const followers = await this.networkService.getFollowers(userId);
      res.json(followers);
    } catch (error) {
      next(error);
    }
  }

  async isFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;

      if (!userId) {
        res.json({ following: false });
        return;
      }

      const following = await this.networkService.isFollowing(userId, targetUserId);
      res.json({ following });
    } catch (error) {
      next(error);
    }
  }

  async getMaskedUserData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.id;
      const viewerId = req.user?.userId;
      const viewerRole = req.user?.role;

      const userResult = await this.db.query(
        'SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL',
        [userId]
      );

      if (!userResult.rows[0]) {
        res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      const user = userResult.rows[0];
      const viewer = viewerId ? { id: viewerId, role: viewerRole } : null;

      // Check if should mask
      const shouldMask = this.maskingService.shouldMaskUser(user, viewer);

      if (shouldMask) {
        const maskedUser = this.maskingService.maskUser(user);
        res.json(maskedUser);
      } else {
        res.json(user);
      }
    } catch (error) {
      next(error);
    }
  }

  async toggleMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user has permission to change masking
      const userResult = await this.db.query(
        'SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );

      if (!userResult.rows[0]) {
        res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      const user = userResult.rows[0];

      // Only allow user to mask themselves or admin to mask anyone
      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only toggle your own masking'
        });
        return;
      }

      // Toggle masking
      const newMaskedState = !user.masked;
      await this.db.query(
        'UPDATE users SET masked = $1 WHERE id = $2',
        [newMaskedState, targetUserId]
      );

      res.json({ masked: newMaskedState });
    } catch (error) {
      next(error);
    }
  }

  async updateDisplayName(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;
      const { displayName } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user has permission
      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only update your own display names'
        });
        return;
      }

      const updateFields: { display_name?: string } = {};
      if (displayName !== undefined) updateFields.display_name = displayName;

      if (Object.keys(updateFields).length === 0) {
        res.status(400).json({
          error: 'NO_DATA',
          message: 'No valid fields to update'
        });
        return;
      }

      const updates: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (displayName !== undefined) {
        updates.push(`display_name = $${paramIndex}`);
        params.push(displayName);
        paramIndex++;
      }

      updates.push(`updated_at = NOW()`);
      params.push(targetUserId);

      const result = await this.db.query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
        params
      );

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      // Check if user has permission - only admin can update other users
      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only update your own profile'
        });
        return;
      }

      // Non-admin users cannot change role or status
      if (!isAdmin) {
        delete req.body.role;
        delete req.body.status;
      }

      // Check if user exists
      const userResult = await this.db.query(
        'SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );

      if (userResult.rows.length === 0) {
        res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      // Build update query dynamically
      const allowedFields = ['name', 'email', 'phone', 'username', 'role', 'status', 'type'];
      const updates: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          const dbField = field === 'name' ? 'name' : field;
          updates.push(`${dbField} = $${paramIndex}`);
          params.push(req.body[field]);
          paramIndex++;
        }
      }

      if (updates.length === 0) {
        res.status(400).json({
          error: 'NO_DATA',
          message: 'No valid fields to update'
        });
        return;
      }

      updates.push(`updated_at = NOW()`);
      params.push(targetUserId);

      const result = await this.db.query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
        params
      );

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async uploadAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      let targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (targetUserId === 'me' || !targetUserId) {
        targetUserId = userId;
      }

      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only upload your own avatar'
        });
        return;
      }

      let avatarUrl = req.body?.avatarUrl || req.body?.url;

      if (!avatarUrl && req.file) {
        avatarUrl = `/uploads/users/${targetUserId}/${req.file.filename}`;
      } else if (!avatarUrl && Array.isArray(req.files) && req.files.length > 0) {
        avatarUrl = `/uploads/users/${targetUserId}/${req.files[0].filename}`;
      }

      if (avatarUrl && !avatarUrl.startsWith('/') && !/^https?:\/\//i.test(avatarUrl)) {
        avatarUrl = `/uploads/users/${targetUserId}/${avatarUrl}`;
      }

      if (!avatarUrl) {
        res.status(400).json({
          error: 'NO_AVATAR_URL',
          message: 'Avatar URL or file is required'
        });
        return;
      }

      const previousAvatarResult = await this.db.query(
        'SELECT avatar_url FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );
      const previousAvatarUrl = previousAvatarResult.rows[0]?.avatar_url || null;

      if (previousAvatarUrl && previousAvatarUrl !== avatarUrl) {
        const relativePath = previousAvatarUrl.startsWith('/media/')
          ? previousAvatarUrl.slice('/media'.length)
          : previousAvatarUrl.startsWith('/uploads/')
          ? previousAvatarUrl.slice('/uploads'.length)
          : `users/${targetUserId}/${previousAvatarUrl}`;

        const absolutePath = path.resolve(process.cwd(), '../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

        try {
          await fsPromises.unlink(absolutePath);
        } catch (err) {
          console.error('Failed to delete previous avatar file:', err);
        }

        try {
          await this.db.query(
            'UPDATE media_files SET deleted_at = NOW() WHERE file_url = $1 AND deleted_at IS NULL',
            [previousAvatarUrl]
          );
        } catch (err) {
          console.error('Failed to clear previous avatar media record:', err);
        }
      }

      const result = await this.db.query(
        'UPDATE users SET avatar = $1, avatar_thumb = $1, avatar_url = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [avatarUrl, targetUserId]
      );

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      let targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (targetUserId === 'me' || !targetUserId) {
        targetUserId = userId;
      }

      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only delete your own avatar'
        });
        return;
      }

      const previousAvatarResult = await this.db.query(
        'SELECT avatar_url FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );
      const previousAvatarUrl = previousAvatarResult.rows[0]?.avatar_url || null;

      if (previousAvatarUrl) {
        const relativePath = previousAvatarUrl.startsWith('/media/')
          ? previousAvatarUrl.slice('/media'.length)
          : previousAvatarUrl.startsWith('/uploads/')
          ? previousAvatarUrl.slice('/uploads'.length)
          : `users/${targetUserId}/${previousAvatarUrl}`;

        const absolutePath = path.resolve(process.cwd(), '../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

        try {
          await fsPromises.unlink(absolutePath);
        } catch (err) {
          console.error('Failed to delete previous avatar file:', err);
        }

        try {
          await this.db.query(
            'UPDATE media_files SET deleted_at = NOW() WHERE file_url = $1 AND deleted_at IS NULL',
            [previousAvatarUrl]
          );
        } catch (err) {
          console.error('Failed to clear previous avatar media record:', err);
        }
      }

      const result = await this.db.query(
        'UPDATE users SET avatar = NULL, avatar_thumb = NULL, avatar_url = NULL, updated_at = NOW() WHERE id = $1 RETURNING *',
        [targetUserId]
      );

      res.json(result.rows[0] ? { success: true, message: 'Avatar deleted successfully' } : { success: false, message: 'User not found' });
    } catch (error) {
      next(error);
    }
  }

  async getAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        'SELECT id, avatar FROM users WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (result.rows.length === 0 || !result.rows[0].avatar) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Avatar not found' });
        return;
      }

      const avatarPath = result.rows[0].avatar;
      const relativePath = avatarPath.startsWith('/media/')
        ? avatarPath.slice('/media'.length)
        : avatarPath.startsWith('/uploads/')
        ? avatarPath.slice('/uploads'.length)
        : `users/${id}/${avatarPath}`;

      const uploadsDir = path.resolve(process.cwd(), '../../uploads');
      const absolutePath = path.join(uploadsDir, relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

      if (!fs.existsSync(absolutePath)) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Avatar file not found' });
        return;
      }

      const ext = path.extname(absolutePath).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(absolutePath);
    } catch (error) {
      next(error);
    }
  }

  async getAvatarThumb(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        'SELECT id, avatar_thumb FROM users WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (result.rows.length === 0 || !result.rows[0].avatar_thumb) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Avatar thumb not found' });
        return;
      }

      const avatarPath = result.rows[0].avatar_thumb;
      const relativePath = avatarPath.startsWith('/media/')
        ? avatarPath.slice('/media'.length)
        : avatarPath.startsWith('/uploads/')
        ? avatarPath.slice('/uploads'.length)
        : `users/${id}/${avatarPath}`;

      const uploadsDir = path.resolve(process.cwd(), '../../uploads');
      const absolutePath = path.join(uploadsDir, relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

      if (!fs.existsSync(absolutePath)) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Avatar thumb file not found' });
        return;
      }

      const ext = path.extname(absolutePath).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(absolutePath);
    } catch (error) {
      next(error);
    }
  }

  async uploadCover(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      let targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (targetUserId === 'me' || !targetUserId) {
        targetUserId = userId;
      }

      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only upload your own cover image'
        });
        return;
      }

      let coverUrl = req.body?.coverUrl || req.body?.url;

      if (!coverUrl && req.file) {
        coverUrl = `/uploads/users/${targetUserId}/${req.file.filename}`;
      } else if (!coverUrl && Array.isArray(req.files) && req.files.length > 0) {
        coverUrl = `/uploads/users/${targetUserId}/${req.files[0].filename}`;
      }

      if (!coverUrl) {
        res.status(400).json({
          error: 'NO_COVER_URL',
          message: 'Cover URL or file is required'
        });
        return;
      }

      const previousCoverResult = await this.db.query(
        'SELECT cover_image_url FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );
      const previousCoverUrl = previousCoverResult.rows[0]?.cover_image_url || null;

      if (previousCoverUrl && previousCoverUrl !== coverUrl) {
        const relativePath = previousCoverUrl.startsWith('/media/')
          ? previousCoverUrl.slice('/media'.length)
          : previousCoverUrl.startsWith('/uploads/')
          ? previousCoverUrl.slice('/uploads'.length)
          : `users/${targetUserId}/${previousCoverUrl}`;

        const absolutePath = path.resolve(process.cwd(), '../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

        try {
          await fsPromises.unlink(absolutePath);
        } catch (err) {
          console.error('Failed to delete previous cover file:', err);
        }

        try {
          await this.db.query(
            'UPDATE media_files SET deleted_at = NOW() WHERE file_url = $1 AND deleted_at IS NULL',
            [previousCoverUrl]
          );
        } catch (err) {
          console.error('Failed to clear previous cover media record:', err);
        }
      }

      const result = await this.db.query(
        'UPDATE users SET cover_image_url = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [coverUrl, targetUserId]
      );

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteCover(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      let targetUserId = req.params.id;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (targetUserId === 'me' || !targetUserId) {
        targetUserId = userId;
      }

      const isAdmin = req.user?.role === 'admin';
      if (userId !== targetUserId && !isAdmin) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'You can only delete your own cover image'
        });
        return;
      }

      const previousCoverResult = await this.db.query(
        'SELECT cover_image_url FROM users WHERE id = $1 AND deleted_at IS NULL',
        [targetUserId]
      );
      const previousCoverUrl = previousCoverResult.rows[0]?.cover_image_url || null;

      if (previousCoverUrl) {
        const relativePath = previousCoverUrl.startsWith('/media/')
          ? previousCoverUrl.slice('/media'.length)
          : previousCoverUrl.startsWith('/uploads/')
          ? previousCoverUrl.slice('/uploads'.length)
          : `users/${targetUserId}/${previousCoverUrl}`;

        const absolutePath = path.resolve(process.cwd(), '../../uploads', relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

        try {
          await fsPromises.unlink(absolutePath);
        } catch (err) {
          console.error('Failed to delete previous cover file:', err);
        }

        try {
          await this.db.query(
            'UPDATE media_files SET deleted_at = NOW() WHERE file_url = $1 AND deleted_at IS NULL',
            [previousCoverUrl]
          );
        } catch (err) {
          console.error('Failed to clear previous cover media record:', err);
        }
      }

      const result = await this.db.query(
        'UPDATE users SET cover_image_url = NULL, updated_at = NOW() WHERE id = $1 RETURNING *',
        [targetUserId]
      );

      res.json(result.rows[0] ? { success: true, message: 'Cover image deleted successfully' } : { success: false, message: 'User not found' });
    } catch (error) {
      next(error);
    }
  }

  async getCover(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        'SELECT id, cover_image_url FROM users WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (result.rows.length === 0 || !result.rows[0].cover_image_url) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Cover image not found' });
        return;
      }

      const coverPath = result.rows[0].cover_image_url;
      const relativePath = coverPath.startsWith('/media/')
        ? coverPath.slice('/media'.length)
        : coverPath.startsWith('/uploads/')
        ? coverPath.slice('/uploads'.length)
        : coverPath;

      const uploadsDir = path.resolve(process.cwd(), '../../uploads');
      const absolutePath = path.join(uploadsDir, relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);

      if (!fs.existsSync(absolutePath)) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Cover image file not found' });
        return;
      }

      const ext = path.extname(absolutePath).toLowerCase();
      const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(absolutePath);
    } catch (error) {
      next(error);
    }
  }

  async getPublicUsers(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query(
        `SELECT id, email, username, name, display_name, avatar_url, cover_image_url, bio, type, role, status, created_at, updated_at
         FROM users
         WHERE status = 'active' AND deleted_at IS NULL
         ORDER BY created_at DESC`,
        []
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getOnlineUsers(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query(
        `SELECT u.id, u.username, u.name, u.avatar_url, u.cover_image_url, u.status, u.updated_at,
                us.value as user_settings, ps.value as privacy_settings
         FROM users u
         LEFT JOIN settings us ON us.scope = 'user' AND us.user_id = u.id AND us.key = 'user_settings'
         LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = u.id AND ps.key = 'privacy_settings'
         WHERE u.status = 'active' AND u.deleted_at IS NULL
         ORDER BY u.updated_at DESC
         LIMIT 50`,
        []
      );
      const users = result.rows.map((row) => {
        let privacy = {
          profileVisibility: 'public',
          showEmail: true,
          showPhone: true,
          showLocation: false,
          allowMessages: 'everyone',
          showOnlineStatus: true,
        };
        if (row.user_settings?.privacy) {
          privacy = { ...privacy, ...row.user_settings.privacy };
        } else if (row.privacy_settings) {
          privacy = { ...privacy, ...row.privacy_settings };
        }
        return { ...row, privacy };
      });
      res.json(users);
    } catch (error) {
      next(error);
    }
  }

  async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        `SELECT id, email, username, name, avatar_url, cover_image_url, bio, type, role, status, created_at, updated_at
         FROM users
         WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = (req.query.q as string) || '';
      const searchTerm = `%${q}%`;

      const result = await this.db.query(
        `SELECT id, email, username, name, display_name, avatar_url, cover_image_url, bio, type, role, status, created_at, updated_at
         FROM users
         WHERE status = 'active' AND deleted_at IS NULL
           AND (name ILIKE $1 OR email ILIKE $1 OR username ILIKE $1 OR display_name ILIKE $1)
         ORDER BY created_at DESC
         LIMIT 50`,
        [searchTerm]
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getNetworkSuggestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const suggestions = await this.networkService.getSuggestions(userId, 10);
      res.json(suggestions);
    } catch (error) {
      next(error);
    }
  }

  async getMyAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const result = await this.db.query(
        `SELECT id, entity_type, entity_id, role, category, user_id, email, name, phone, masking, status, assigned_by_user_id, assigned_by_name, created_at, updated_at
         FROM entity_assignments
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      );

      res.json({ data: result.rows });
    } catch (error) {
      next(error);
    }
  }

  async updateMyAssignmentMasking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const assignmentId = req.params.id;
      const { masking } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (!masking) {
        res.status(400).json({
          error: 'MISSING_MASKING',
          message: 'Masking value is required'
        });
        return;
      }

      const result = await this.db.query(
        `UPDATE entity_assignments
         SET masking = $1
         WHERE id = $2 AND user_id = $3
         RETURNING *`,
        [masking, assignmentId, userId]
      );

      if (result.rows.length === 0) {
        res.status(404).json({
          error: 'ASSIGNMENT_NOT_FOUND',
          message: 'Assignment not found'
        });
        return;
      }

      res.json({ data: result.rows[0], message: 'Assignment masking updated successfully' });
    } catch (error) {
      next(error);
    }
  }

  private async ensureLegalEntityOrganization(
    user: { id: string; type: string; organization_id?: string | null; name?: string | null; email?: string | null; phone?: string | null; username?: string | null },
    res: Response
  ): Promise<string | null> {
    if (user.type !== 'legal') {
      res.status(400).json({ error: 'NOT_LEGAL_ENTITY', message: 'This user is not a legal entity' });
      return null;
    }

    if (user.organization_id) {
      const orgResult = await this.db.query(
        'SELECT id FROM organizations WHERE id = $1 AND deleted_at IS NULL',
        [user.organization_id]
      );
      if (orgResult.rows.length === 0) {
        res.status(404).json({ error: 'ORGANIZATION_NOT_FOUND', message: 'Organization not found' });
        return null;
      }
      return user.organization_id;
    }

    const client = await this.db.connect();
    try {
      await client.query('BEGIN');
      const lockedUser = await client.query(
        `SELECT id, type, organization_id, name, email, phone, username
         FROM users
         WHERE id = $1 AND deleted_at IS NULL
         FOR UPDATE`,
        [user.id]
      );
      const current = lockedUser.rows[0];
      if (!current) {
        await client.query('ROLLBACK');
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return null;
      }
      if (current.type !== 'legal') {
        await client.query('ROLLBACK');
        res.status(400).json({ error: 'NOT_LEGAL_ENTITY', message: 'This user is not a legal entity' });
        return null;
      }
      if (current.organization_id) {
        const existingOrg = await client.query(
          'SELECT id FROM organizations WHERE id = $1 AND deleted_at IS NULL',
          [current.organization_id]
        );
        await client.query('COMMIT');
        if (existingOrg.rows.length === 0) {
          res.status(404).json({ error: 'ORGANIZATION_NOT_FOUND', message: 'Organization not found' });
          return null;
        }
        return current.organization_id;
      }

      const orgName = current.name || current.username || current.email || 'Organization';
      const organizationResult = await client.query(
        `INSERT INTO organizations (name, legal_name, email, phone, type)
         VALUES ($1, $1, $2, $3, 'company')
         RETURNING id`,
        [orgName, current.email || null, current.phone || null]
      );
      const organizationId = organizationResult.rows[0].id as string;

      await client.query(
        'UPDATE users SET organization_id = $1, is_legal_representative = COALESCE(is_legal_representative, true) WHERE id = $2',
        [organizationId, current.id]
      );

      const existingMember = await client.query(
        'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2',
        [organizationId, current.id]
      );
      if (existingMember.rows.length === 0) {
        await client.query(
          "INSERT INTO legal_users (user_id, organization_id, role, is_primary) VALUES ($1, $2, 'representative', true)",
          [current.id, organizationId]
        );
      }

      await client.query('COMMIT');
      return organizationId;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async getLegalEntityTeam(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      const userResult = await this.db.query(
        `SELECT id, email, username, name, avatar_url, bio, type, role, status, organization_id, created_at, updated_at
         FROM users
         WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );

      if (userResult.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const legalEntity = userResult.rows[0];

      const organizationId = await this.ensureLegalEntityOrganization(legalEntity, res);
      if (!organizationId) {
        return;
      }

      const teamQueryAll = () => this.db.query(
        `SELECT lu.id, lu.user_id, lu.organization_id, lu.role, lu.is_primary, lu.masking, lu.role_start_date, lu.role_end_date, lu.description, lu.created_at, lu.updated_at,
                u.name, u.display_name, u.username, u.email, u.avatar_url, u.status
         FROM legal_users lu
         LEFT JOIN users u ON u.id = lu.user_id
         WHERE lu.organization_id = $1 AND u.deleted_at IS NULL
         ORDER BY lu.is_primary DESC, lu.created_at ASC`,
        [organizationId]
      );
      const teamQueryWithMasking = () => this.db.query(
        `SELECT lu.id, lu.user_id, lu.organization_id, lu.role, lu.is_primary, lu.masking, lu.created_at, lu.updated_at,
                u.name, u.display_name, u.username, u.email, u.avatar_url, u.status
         FROM legal_users lu
         LEFT JOIN users u ON u.id = lu.user_id
         WHERE lu.organization_id = $1 AND u.deleted_at IS NULL
         ORDER BY lu.is_primary DESC, lu.created_at ASC`,
        [organizationId]
      );
      const teamQueryBase = () => this.db.query(
        `SELECT lu.id, lu.user_id, lu.organization_id, lu.role, lu.is_primary, lu.created_at, lu.updated_at,
                u.name, u.display_name, u.username, u.email, u.avatar_url, u.status
         FROM legal_users lu
         LEFT JOIN users u ON u.id = lu.user_id
         WHERE lu.organization_id = $1 AND u.deleted_at IS NULL
         ORDER BY lu.is_primary DESC, lu.created_at ASC`,
        [organizationId]
      );

      let teamResult;
      try {
        teamResult = await teamQueryAll();
      } catch (queryError: any) {
        // Backward-compatible fallback when optional columns are missing (migrations 089/099 not applied).
        if (queryError?.code !== '42703') throw queryError;
        try {
          teamResult = await teamQueryWithMasking();
        } catch (maskingQueryError: any) {
          if (maskingQueryError?.code !== '42703') throw maskingQueryError;
          teamResult = await teamQueryBase();
        }
      }

      const viewerId = req.user?.userId || null;
      const viewerRole = String(req.user?.role || '').toLowerCase();
      const isAdmin = viewerRole === 'admin';
      const isOwner = viewerId ? String(legalEntity.id) === String(viewerId) : false;
      let isPrimaryRepresentative = false;
      if (viewerId && !isOwner && !isAdmin) {
        const primaryResult = await this.db.query(
          'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND is_primary = true',
          [organizationId, viewerId]
        );
        isPrimaryRepresentative = primaryResult.rows.length > 0;
      }
      const isManager = isAdmin || isOwner || isPrimaryRepresentative;

      const team = teamResult.rows
        .filter((row) => {
          const masking = String(row.masking || 'private').toLowerCase();
          const isSelf = viewerId ? String(row.user_id) === String(viewerId) : false;
          if (isAdmin || isOwner) return true;
          if (masking === 'public') return true;
          if (masking === 'private') return isManager || isSelf;
          if (masking === 'rejected') return isSelf || isManager;
          return false;
        })
        .map((row) => ({
          id: row.id,
          userId: row.user_id,
          organizationId: row.organization_id,
          role: row.role,
          isPrimary: row.is_primary,
          masking: row.masking || 'private',
          roleStartDate: row.role_start_date,
          roleEndDate: row.role_end_date,
          description: row.description || '',
          name: getUserDisplayName({ ...row, id: row.user_id }, 'Unknown'),
          username: row.username,
          email: row.email,
          avatarUrl: row.avatar_url,
          status: row.status,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));

      res.json({ data: team });
    } catch (error) {
      next(error);
    }
  }

  async addLegalEntityTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const currentUserId = req.user?.userId;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';
      const { userId: bodyUserId, targetUserId: bodyTargetUserId, role, name, email, masking, roleStartDate, roleEndDate, description } = req.body;
      const targetUserId = bodyUserId || bodyTargetUserId;

      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      if (!targetUserId && !email) {
        res.status(400).json({ error: 'USER_REQUIRED', message: 'User ID or email is required' });
        return;
      }

      const userResult = await this.db.query(
        `SELECT id, email, username, name, avatar_url, type, role, status, organization_id
         FROM users
         WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );

      if (userResult.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const legalEntity = userResult.rows[0];

      const organizationId = await this.ensureLegalEntityOrganization(legalEntity, res);
      if (!organizationId) {
        return;
      }

      const isOwner = isAdmin || String(legalEntity.id) === String(currentUserId);
      const isSelfAssign = String(targetUserId || '') === String(currentUserId);
      if (!isOwner && !isSelfAssign) {
        const primaryResult = await this.db.query(
          'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND is_primary = true',
          [organizationId, currentUserId]
        );
        if (primaryResult.rows.length === 0) {
          res.status(403).json({ error: 'FORBIDDEN', message: 'Only the legal entity owner or primary representative can manage team members' });
          return;
        }
      }

      let resolvedUserId = targetUserId;
      let resolvedName = name;

      if (!resolvedUserId && email) {
        const existingUser = await this.db.query(
          'SELECT id, name, display_name, username FROM users WHERE email = $1 AND deleted_at IS NULL',
          [email]
        );
        if (existingUser.rows.length > 0) {
          resolvedUserId = existingUser.rows[0].id;
          resolvedName = resolvedName || getUserDisplayName(existingUser.rows[0], '');
        } else {
          res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User with this email not found' });
          return;
        }
      }

      if (!resolvedUserId) {
        res.status(400).json({ error: 'USER_REQUIRED', message: 'User ID or email is required' });
        return;
      }

      const finalRole = role || 'representative';
      const existingMember = await this.db.query(
        'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND role = $3',
        [organizationId, resolvedUserId, finalRole]
      );

      if (existingMember.rows.length > 0) {
        res.status(409).json({ error: 'ALREADY_MEMBER', message: 'User already has this role in this organization' });
        return;
      }
      const finalMasking = ['public', 'private', 'rejected'].includes(masking) ? masking : 'private';
      const finalRoleStartDate = roleStartDate ? String(roleStartDate).slice(0, 10) : null;
      const finalRoleEndDate = roleEndDate ? String(roleEndDate).slice(0, 10) : null;
      const finalDescription = typeof description === 'string' ? description.trim() : (description ?? null);

      const insertWithAll = () => this.db.query(
        `INSERT INTO legal_users (user_id, organization_id, role, is_primary, masking, role_start_date, role_end_date, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, user_id, organization_id, role, is_primary, masking, role_start_date, role_end_date, description, created_at, updated_at`,
        [resolvedUserId, organizationId, finalRole, false, finalMasking, finalRoleStartDate, finalRoleEndDate, finalDescription]
      );
      const insertWithMaskingOnly = () => this.db.query(
        `INSERT INTO legal_users (user_id, organization_id, role, is_primary, masking)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, user_id, organization_id, role, is_primary, masking, created_at, updated_at`,
        [resolvedUserId, organizationId, finalRole, false, finalMasking]
      );
      const insertBase = () => this.db.query(
        `INSERT INTO legal_users (user_id, organization_id, role, is_primary)
         VALUES ($1, $2, $3, $4)
         RETURNING id, user_id, organization_id, role, is_primary, created_at, updated_at`,
        [resolvedUserId, organizationId, finalRole, false]
      );

      let memberResult;
      try {
        memberResult = await insertWithAll();
      } catch (insertError: any) {
        // Backward-compatible fallback when optional columns are missing (migrations 089/099 not applied).
        if (insertError?.code !== '42703') throw insertError;
        try {
          memberResult = await insertWithMaskingOnly();
        } catch (maskingInsertError: any) {
          if (maskingInsertError?.code !== '42703') throw maskingInsertError;
          memberResult = await insertBase();
        }
      }

      const member = memberResult.rows[0];
      const userInfo = await this.db.query(
        'SELECT name, display_name, username, email, phone, avatar_url, status FROM users WHERE id = $1',
        [resolvedUserId]
      );

      const userRow = userInfo.rows[0] || {};

      try {
        const actorResult = await this.db.query(
          'SELECT name, display_name, username, email FROM users WHERE id = $1',
          [currentUserId]
        );
        const actorName = getUserDisplayName(actorResult.rows[0] || { id: currentUserId }, 'Admin');
        const locale = await getRecipientLocale(resolvedUserId, 'fa');
        const roleName = String(finalRole || 'representative');
        const roleLabel = translateRoleLabel(roleName, locale);
        const title = locale === 'fa' ? 'عضویت در تیم سازمانی' : 'Legal entity team assignment';
        const message = locale === 'fa'
          ? `${actorName} شما را با نقش ${roleLabel} به تیم سازمانی «${legalEntity.name || legalEntity.username || ''}» اضافه کرد`
          : `${actorName} added you to the legal entity team as ${roleLabel}`;

        await inboxService.sendInboxNotification(
          resolvedUserId,
          'teamAssignment',
          title,
          message,
          message,
          currentUserId,
          String(id),
          finalRole,
          {
            key: 'notification.legal_entity_team_assignment',
            params: {
              actorName,
              role: roleName,
              organizationName: legalEntity.name || legalEntity.username || '',
            },
          }
        );

        if (userRow.email && await isEmailEnabledForUser(resolvedUserId, 'teamAssignment')) {
          await sendEmail({
            to: userRow.email,
            subject: title,
            text: message,
            html: `<p>${message}</p>`,
            locale,
            templateKey: 'legal_entity_team_assignment',
          });
        }

        if (userRow.phone && await isSmsEnabledForUser(resolvedUserId, 'teamAssignment')) {
          await sendSms(userRow.phone, message, { locale, templateKey: 'legal_entity_team_assignment_sms' });
        }
      } catch (notificationError) {
        console.error('Failed to send legal entity team assignment notifications:', notificationError);
      }

      res.status(201).json({
        id: member.id,
        userId: member.user_id,
        organizationId: member.organization_id,
        role: member.role,
        isPrimary: member.is_primary,
        masking: member.masking || 'private',
        roleStartDate: member.role_start_date,
        roleEndDate: member.role_end_date,
        description: member.description || '',
        name: resolvedName || getUserDisplayName(userRow, 'Unknown'),
        username: userRow.username,
        email: userRow.email,
        avatarUrl: userRow.avatar_url,
        status: userRow.status,
        createdAt: member.created_at,
        updatedAt: member.updated_at,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateLegalEntityTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const currentUserId = req.user?.userId;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';
      const { role, masking, roleStartDate, roleEndDate, description } = req.body;

      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const hasRoleStartDate = Object.prototype.hasOwnProperty.call(req.body || {}, 'roleStartDate');
      const hasRoleEndDate = Object.prototype.hasOwnProperty.call(req.body || {}, 'roleEndDate');
      const hasDescription = Object.prototype.hasOwnProperty.call(req.body || {}, 'description');
      if (!role && !masking && !hasRoleStartDate && !hasRoleEndDate && !hasDescription) {
        res.status(400).json({ error: 'UPDATE_REQUIRED', message: 'Role, masking, dates or description is required' });
        return;
      }

      const userResult = await this.db.query(
        `SELECT id, type, organization_id FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );

      if (userResult.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const legalEntity = userResult.rows[0];

      const organizationId = await this.ensureLegalEntityOrganization(legalEntity, res);
      if (!organizationId) {
        return;
      }

      const selectMemberAll = () => this.db.query(
        'SELECT id, user_id, role, masking, is_primary, role_start_date, role_end_date, description FROM legal_users WHERE id = $1 AND organization_id = $2',
        [memberId, organizationId]
      );
      const selectMemberWithMasking = () => this.db.query(
        'SELECT id, user_id, role, masking, is_primary FROM legal_users WHERE id = $1 AND organization_id = $2',
        [memberId, organizationId]
      );
      const selectMemberBase = () => this.db.query(
        'SELECT id, user_id, role, is_primary FROM legal_users WHERE id = $1 AND organization_id = $2',
        [memberId, organizationId]
      );

      let memberResult;
      try {
        memberResult = await selectMemberAll();
      } catch (selectError: any) {
        if (selectError?.code !== '42703') throw selectError;
        try {
          memberResult = await selectMemberWithMasking();
        } catch (maskingSelectError: any) {
          if (maskingSelectError?.code !== '42703') throw maskingSelectError;
          memberResult = await selectMemberBase();
        }
      }

      if (memberResult.rows.length === 0) {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'Team member not found' });
        return;
      }

      const member = memberResult.rows[0];

      if (String(member.user_id) === String(legalEntity.id) && member.is_primary) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot change the role of the legal entity itself' });
        return;
      }

      const isOwner = isAdmin || String(legalEntity.id) === String(currentUserId);
      let isPrimaryRepresentative = false;
      if (!isOwner) {
        const primaryResult = await this.db.query(
          'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND is_primary = true',
          [organizationId, currentUserId]
        );
        isPrimaryRepresentative = primaryResult.rows.length > 0;
      }
      const isManager = isOwner || isPrimaryRepresentative;
      const isSelf = String(member.user_id) === String(currentUserId);
      const normalizedMasking = masking ? String(masking).toLowerCase() : '';
      const isSelfMaskingOnly = isSelf
        && !role
        && !hasRoleStartDate
        && !hasRoleEndDate
        && !hasDescription
        && ['public', 'private'].includes(normalizedMasking);
      const isSelfDetailsOnly = isSelf && !role && !masking && (hasRoleStartDate || hasRoleEndDate || hasDescription);
      if (!isManager && !isSelfDetailsOnly && !isSelfMaskingOnly) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only the legal entity owner or primary representative can manage team members' });
        return;
      }
      if (masking && !isManager && !(isSelfMaskingOnly && ['public', 'private'].includes(normalizedMasking))) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only the legal entity owner or primary representative can change this masking' });
        return;
      }

      const finalRole = role || member.role;
      if (role && role !== member.role) {
        const duplicateRole = await this.db.query(
          'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND role = $3 AND id <> $4',
          [organizationId, member.user_id, finalRole, memberId]
        );
        if (duplicateRole.rows.length > 0) {
          res.status(409).json({ error: 'ALREADY_MEMBER', message: 'User already has this role in this organization' });
          return;
        }
      }
      const finalMasking = masking && ['public', 'private', 'rejected'].includes(masking) ? masking : (member.masking || 'private');
      const finalRoleStartDate = hasRoleStartDate ? (roleStartDate ? String(roleStartDate).slice(0, 10) : null) : (member.role_start_date ?? null);
      const finalRoleEndDate = hasRoleEndDate ? (roleEndDate ? String(roleEndDate).slice(0, 10) : null) : (member.role_end_date ?? null);
      const finalDescription = hasDescription ? (typeof description === 'string' ? description.trim() : (description ?? null)) : (member.description ?? null);

      const updateWithAll = () => this.db.query(
        'UPDATE legal_users SET role = $1, masking = $2, role_start_date = $3, role_end_date = $4, description = $5, updated_at = NOW() WHERE id = $6 RETURNING id, user_id, organization_id, role, is_primary, masking, role_start_date, role_end_date, description, created_at, updated_at',
        [finalRole, finalMasking, finalRoleStartDate, finalRoleEndDate, finalDescription, memberId]
      );
      const updateWithMaskingOnly = () => this.db.query(
        'UPDATE legal_users SET role = $1, masking = $2, updated_at = NOW() WHERE id = $3 RETURNING id, user_id, organization_id, role, is_primary, masking, created_at, updated_at',
        [finalRole, finalMasking, memberId]
      );
      const updateBase = () => this.db.query(
        'UPDATE legal_users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, user_id, organization_id, role, is_primary, created_at, updated_at',
        [finalRole, memberId]
      );

      let updatedResult;
      try {
        updatedResult = await updateWithAll();
      } catch (updateError: any) {
        // Backward-compatible fallback when optional columns are missing (migrations 089/099 not applied).
        if (updateError?.code !== '42703') throw updateError;
        try {
          updatedResult = await updateWithMaskingOnly();
        } catch (maskingUpdateError: any) {
          if (maskingUpdateError?.code !== '42703') throw maskingUpdateError;
          updatedResult = await updateBase();
        }
      }

      const updated = updatedResult.rows[0];
      const userInfo = await this.db.query(
        'SELECT name, display_name, username, email, avatar_url, status FROM users WHERE id = $1',
        [updated.user_id]
      );

      const userRow = userInfo.rows[0] || {};

      res.json({
        id: updated.id,
        userId: updated.user_id,
        organizationId: updated.organization_id,
        role: updated.role,
        isPrimary: updated.is_primary,
        masking: updated.masking || 'private',
        roleStartDate: updated.role_start_date,
        roleEndDate: updated.role_end_date,
        description: updated.description || '',
        name: getUserDisplayName(userRow, 'Unknown'),
        username: userRow.username,
        email: userRow.email,
        avatarUrl: userRow.avatar_url,
        status: userRow.status,
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
      });
    } catch (error) {
      next(error);
    }
  }

  async getUserLegalTeamMemberships(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const viewerId = req.user?.userId || null;
      const viewerRole = String(req.user?.role || '').toLowerCase();
      const isAdmin = viewerRole === 'admin';
      const isSelf = viewerId ? String(viewerId) === String(id) : false;

      const result = await this.db.query(
        `SELECT lu.id, lu.user_id, lu.organization_id, lu.role, lu.is_primary, lu.masking, lu.role_start_date, lu.role_end_date, lu.description,
                lu.created_at, lu.updated_at,
                o.name AS organization_name, o.legal_name AS organization_legal_name,
                u.name AS org_user_name, u.username AS org_username, u.display_name AS org_display_name
         FROM legal_users lu
         JOIN organizations o ON o.id = lu.organization_id
         LEFT JOIN users u ON u.id = lu.user_id
         WHERE lu.user_id = $1
         ORDER BY lu.role_start_date DESC NULLS LAST, lu.created_at DESC`,
        [id]
      );

      const data = result.rows
        .filter((row) => {
          const masking = String(row.masking || 'private').toLowerCase();
          if (isAdmin || isSelf) return true;
          if (masking === 'public') return true;
          // private/rejected: hidden from public profile viewers
          return false;
        })
        .map((row) => ({
          id: row.id,
          userId: row.user_id,
          organizationId: row.organization_id,
          role: row.role,
          isPrimary: row.is_primary,
          masking: row.masking || 'private',
          roleStartDate: row.role_start_date,
          roleEndDate: row.role_end_date,
          description: row.description || '',
          organizationName: row.organization_legal_name || row.organization_name || '',
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));

      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  async deleteLegalEntityTeamMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, memberId } = req.params;
      const currentUserId = req.user?.userId;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';

      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }

      const userResult = await this.db.query(
        `SELECT id, type, organization_id FROM users WHERE id = $1 AND deleted_at IS NULL`,
        [id]
      );

      if (userResult.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const legalEntity = userResult.rows[0];

      const organizationId = await this.ensureLegalEntityOrganization(legalEntity, res);
      if (!organizationId) {
        return;
      }

      const memberResult = await this.db.query(
        'SELECT id, user_id, is_primary FROM legal_users WHERE id = $1 AND organization_id = $2',
        [memberId, organizationId]
      );

      if (memberResult.rows.length === 0) {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'Team member not found' });
        return;
      }

      const member = memberResult.rows[0];

      if (String(member.user_id) === String(legalEntity.id) && member.is_primary) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot remove the legal entity itself' });
        return;
      }

      if (member.is_primary) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot remove the primary representative. Transfer primary role first.' });
        return;
      }

      const isOwner = isAdmin || String(legalEntity.id) === String(currentUserId);
      if (!isOwner) {
        const primaryResult = await this.db.query(
          'SELECT id FROM legal_users WHERE organization_id = $1 AND user_id = $2 AND is_primary = true',
          [organizationId, currentUserId]
        );
        if (primaryResult.rows.length === 0) {
          res.status(403).json({ error: 'FORBIDDEN', message: 'Only the legal entity owner or primary representative can manage team members' });
          return;
        }
      }

      await this.db.query(
        'DELETE FROM legal_users WHERE id = $1 AND organization_id = $2',
        [memberId, organizationId]
      );

      res.json({ success: true, message: 'Team member removed successfully' });
    } catch (error) {
      next(error);
    }
  }
}

export default new UserController();
