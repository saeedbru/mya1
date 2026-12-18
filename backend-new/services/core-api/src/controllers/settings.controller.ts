import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { getDatabase } from '@shared/database/connection';

const DEFAULT_USER_SETTINGS = {
  language: 'en',
  timezone: 'UTC',
  dateFormat: 'MM/dd/yyyy',
  timeFormat: '24h',
  theme: 'light',
  notifications: {
    email: {
      projectUpdates: true,
      activityReminders: true,
      mentions: true,
      comments: true,
      systemAlerts: true,
    },
    push: {
      projectUpdates: true,
      activityReminders: true,
      mentions: true,
      comments: true,
      systemAlerts: true,
    },
    sms: {
      projectUpdates: true,
      activityReminders: true,
      mentions: false,
      comments: false,
      systemAlerts: true,
    },
  },
  privacy: {
    profileVisibility: 'public',
    showEmail: true,
    showPhone: true,
    showLocation: false,
    allowMessages: 'everyone',
    showOnlineStatus: true,
  },
  security: {
    twoFactorEnabled: false,
    loginNotifications: true,
    sessionTimeout: 30,
    activeSessions: [],
  },
};

class SettingsController {
  private db = getDatabase();

  async getUserSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
        [userId]
      );

      if (result.rows.length === 0) {
        res.json({ ...DEFAULT_USER_SETTINGS });
        return;
      }

      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async updateUserSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const value = req.body || {};
      const result = await this.db.query(
        `INSERT INTO settings (scope, user_id, key, value) VALUES ('user', $1, 'user_settings', $2::jsonb) ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $2::jsonb, updated_at = NOW() RETURNING value`,
        [userId, JSON.stringify(value)]
      );

      const profileVisibility = value?.privacy?.profileVisibility;
      if (profileVisibility === 'public' || profileVisibility === 'private') {
        await this.db.query(
          'UPDATE users SET profile_visibility = $1, updated_at = NOW() WHERE id = $2',
          [profileVisibility, userId]
        );
      }

      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async getSystemLogo(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query("SELECT value FROM system_settings WHERE key = 'logo' LIMIT 1");
      if (result.rows.length === 0) {
        res.json({ logo: null });
        return;
      }
      res.json({ logo: result.rows[0].value });
    } catch (error) {
      next(error);
    }
  }

  async uploadLogo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'NO_FILE', message: 'Logo file is required' });
        return;
      }

      const ext = path.extname(file.originalname || file.filename);
      const storedFilename = path.extname(file.filename) ? file.filename : `${file.filename}${ext}`;
      const logoUrl = `/uploads/logos/${storedFilename}`;
      await this.db.query(
        `INSERT INTO system_settings (key, value, description, updated_at)
         VALUES ('logo', $1, 'Site logo', NOW())
         ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()`,
        [JSON.stringify(logoUrl)]
      );

      res.json({ logo: logoUrl });
    } catch (error) {
      next(error);
    }
  }

  async getSystemSetting(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const key = req.params.key;
      const result = await this.db.query("SELECT * FROM settings WHERE key = $1 LIMIT 1", [key]);
      if (result.rows.length === 0) {
        res.json({ data: { key, value: null } });
        return;
      }
      res.json({ data: result.rows[0] });
    } catch (error) {
      next(error);
    }
  }

  async setSystemSetting(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const key = req.params.key;
      const value = req.body?.value !== undefined ? req.body.value : req.body;
      const result = await this.db.query(
        `INSERT INTO settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = NOW() RETURNING *`,
        [key, JSON.stringify(value || {})]
      );
      res.json({ data: result.rows[0] });
    } catch (error) {
      next(error);
    }
  }

  async getAllSystemSettings(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query("SELECT * FROM settings");
      const settings: Record<string, unknown> = {};
      for (const row of result.rows) {
        settings[row.key] = row.value;
      }
      res.json({ data: settings });
    } catch (error) {
      next(error);
    }
  }

  async getUserSettingsById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.id;
      const result = await this.db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
        [userId]
      );
      if (result.rows.length === 0) {
        res.json({ ...DEFAULT_USER_SETTINGS });
        return;
      }
      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async updateUserSettingsById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.params.id;
      const value = req.body || {};
      const result = await this.db.query(
        `INSERT INTO settings (scope, user_id, key, value) VALUES ('user', $1, 'user_settings', $2::jsonb) ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $2::jsonb, updated_at = NOW() RETURNING value`,
        [userId, JSON.stringify(value)]
      );
      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async getUserSettingByKey(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const key = req.params.key;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const result = await this.db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = $2 LIMIT 1",
        [userId, key]
      );
      if (result.rows.length === 0) {
        res.json(null);
        return;
      }
      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async deleteSystemLogo(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.db.query("DELETE FROM system_settings WHERE key = 'logo'");
      res.json({ logo: null });
    } catch (error) {
      next(error);
    }
  }
}

export default new SettingsController();
