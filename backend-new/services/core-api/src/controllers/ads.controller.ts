import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { getDatabase } from '@shared/database/connection';

const uploadsDir = path.resolve(process.cwd(), '../../uploads/ads');
const slideshowDir = path.resolve(process.cwd(), '../../uploads/slideshows');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(slideshowDir)) {
  fs.mkdirSync(slideshowDir, { recursive: true });
}

class AdsController {
  private db = getDatabase();

  // Ads Management

  async getAllAds(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query(
        'SELECT * FROM ads WHERE deleted_at IS NULL ORDER BY position ASC'
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getActiveAds(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const now = new Date().toISOString();
      const placement = typeof req.query.placement === 'string' ? req.query.placement : undefined;
      const plan = typeof req.query.plan === 'string' ? req.query.plan : undefined;
      const locale = typeof req.query.locale === 'string' ? req.query.locale : undefined;
      const domainParam = typeof req.query.domain === 'string' ? req.query.domain : undefined;
      const roleParam = typeof req.query.role === 'string' ? req.query.role : undefined;
      const domains = domainParam ? domainParam.split(',').map((v) => v.trim()).filter(Boolean) : [];
      const roles = roleParam ? roleParam.split(',').map((v) => v.trim()).filter(Boolean) : [];
      const domainFilterProvided = domainParam !== undefined;
      const roleFilterProvided = roleParam !== undefined;

      const conditions = [
        'deleted_at IS NULL',
        'is_active = true',
        '(start_date IS NULL OR start_date <= $1)',
        '(end_date IS NULL OR end_date >= $1)',
      ];
      const params: any[] = [now];

      if (placement) {
        params.push(placement);
        conditions.push(`(placement = $${params.length} OR placement = 'global' OR placement IS NULL)`);
      }
      if (plan) {
        params.push(plan);
        conditions.push(`(cardinality(target_plans) = 0 OR $${params.length} = ANY(target_plans))`);
      }
      if (locale) {
        params.push(locale);
        conditions.push(`(target_locale IS NULL OR target_locale = '' OR target_locale = $${params.length})`);
      }
      if (domainFilterProvided) {
        params.push(domains);
        conditions.push(`(cardinality(target_domains) = 0 OR target_domains && $${params.length}::text[])`);
      }
      if (roleFilterProvided) {
        params.push(roles);
        conditions.push(`(cardinality(target_roles) = 0 OR target_roles && $${params.length}::text[])`);
      }

      const result = await this.db.query(
        `SELECT * FROM ads WHERE ${conditions.join(' AND ')} ORDER BY position ASC`,
        params
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getAdById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        'SELECT * FROM ads WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'AD_NOT_FOUND',
          message: 'Ad not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async createAd(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { title, description, imageUrl, linkUrl, startDate, endDate, position, isActive, placement, targetPlans, targetLocale, targetDomains, targetRoles } = req.body;
      const plans = Array.isArray(targetPlans) ? targetPlans.filter((p: unknown) => typeof p === 'string' && p.trim()) : [];
      const domains = Array.isArray(targetDomains) ? targetDomains.filter((p: unknown) => typeof p === 'string' && p.trim()) : [];
      const roles = Array.isArray(targetRoles) ? targetRoles.filter((p: unknown) => typeof p === 'string' && p.trim()) : [];

      // Normalize startDate/endDate: convert empty strings to undefined so DB default is used
      const normalizedStartDate = startDate && startDate.trim() ? startDate : undefined;
      const normalizedEndDate = endDate && endDate.trim() ? endDate : undefined;

      const result = await this.db.query(
        `INSERT INTO ads (title, description, image_url, link_url, start_date, end_date, position, is_active, placement, target_plans, target_locale, target_domains, target_roles)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [title, description, imageUrl, linkUrl, normalizedStartDate, normalizedEndDate, position || 0, isActive !== false, placement || 'global', plans, targetLocale || null, domains, roles]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async updateAd(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { title, description, imageUrl, linkUrl, startDate, endDate, position, isActive, placement, targetPlans, targetLocale, targetDomains, targetRoles } = req.body;
      const plans = Array.isArray(targetPlans) ? targetPlans.filter((p: unknown) => typeof p === 'string' && p.trim()) : undefined;
      const domains = Array.isArray(targetDomains) ? targetDomains.filter((p: unknown) => typeof p === 'string' && p.trim()) : undefined;
      const roles = Array.isArray(targetRoles) ? targetRoles.filter((p: unknown) => typeof p === 'string' && p.trim()) : undefined;

      // Normalize startDate/endDate: convert empty strings to undefined so COALESCE uses DB default
      const normalizedStartDate = startDate && startDate.trim() ? startDate : undefined;
      const normalizedEndDate = endDate && endDate.trim() ? endDate : undefined;

      const result = await this.db.query(
        `UPDATE ads 
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             image_url = COALESCE($3, image_url),
             link_url = COALESCE($4, link_url),
             start_date = COALESCE($5, start_date),
             end_date = COALESCE($6, end_date),
             position = COALESCE($7, position),
             is_active = COALESCE($8, is_active),
             placement = COALESCE($9, placement),
             target_plans = COALESCE($10, target_plans),
             target_locale = NULLIF($11::text, ''),
             target_domains = COALESCE($12, target_domains),
             target_roles = COALESCE($13, target_roles),
             updated_at = NOW()
         WHERE id = $14 AND deleted_at IS NULL
         RETURNING *`,
        [title, description, imageUrl, linkUrl, normalizedStartDate, normalizedEndDate, position, isActive, placement, plans, targetLocale, domains, roles, id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'AD_NOT_FOUND',
          message: 'Ad not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteAd(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      const result = await this.db.query(
        'UPDATE ads SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING *',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'AD_NOT_FOUND',
          message: 'Ad not found'
        });
        return;
      }

      res.json({ success: true, message: 'Ad deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async reorderAds(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { ads } = req.body; // Array of { id, position }

      for (const ad of ads) {
        await this.db.query(
          'UPDATE ads SET position = $1 WHERE id = $2 AND deleted_at IS NULL',
          [ad.position, ad.id]
        );
      }

      res.json({ success: true, message: 'Ads reordered successfully' });
    } catch (error) {
      next(error);
    }
  }

  private async insertAdEvent(adId: string, eventType: string, placement?: string, userId?: string): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO ad_events (ad_id, event_type, placement, user_id) VALUES ($1, $2, $3, $4)`,
        [adId, eventType, (placement || 'global').slice(0, 50), userId || null]
      );
    } catch {
      // best-effort; do not break legacy counters
    }
  }

  async recordAdEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const eventType = String((req.body as any)?.type || '').trim().toLowerCase();
      const placement = String((req.body as any)?.placement || 'global').trim().toLowerCase();
      const allowed = new Set(['view', 'click', 'dismiss', 'hide']);
      if (!allowed.has(eventType)) {
        res.status(400).json({ error: 'INVALID_EVENT_TYPE', message: 'Invalid ad event type' });
        return;
      }
      const exists = await this.db.query('SELECT id FROM ads WHERE id = $1 AND deleted_at IS NULL', [id]);
      if (!exists.rows[0]) { res.status(404).json({ error: 'AD_NOT_FOUND', message: 'Ad not found' }); return; }
      const userId = (req as any).user?.userId || (req as any).user?.id;
      await this.insertAdEvent(id, eventType, placement, userId);
      if (eventType === 'view') await this.db.query('UPDATE ads SET views = views + 1 WHERE id = $1', [id]);
      if (eventType === 'click') await this.db.query('UPDATE ads SET clicks = clicks + 1 WHERE id = $1', [id]);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async incrementAdViews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const placement = typeof (req.body as any)?.placement === 'string' ? (req.body as any).placement : (typeof req.query.placement === 'string' ? req.query.placement : 'global');

      const result = await this.db.query(
        'UPDATE ads SET views = views + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING *',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'AD_NOT_FOUND',
          message: 'Ad not found'
        });
        return;
      }
      const userId = (req as any).user?.userId || (req as any).user?.id;
      await this.insertAdEvent(id, 'view', String(placement || 'global'), userId);

      res.json({ success: true, views: result.rows[0].views });
    } catch (error) {
      next(error);
    }
  }

  async getTargetingProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId || (req as any).user?.id;
      if (!userId) { res.status(401).json({ error: 'UNAUTHORIZED' }); return; }
      const result = await this.db.query(
        'SELECT user_id, domains, roles, source, updated_at FROM user_targeting_profiles WHERE user_id = $1',
        [userId]
      );
      const row = result.rows[0];
      res.json({
        domains: Array.isArray(row?.domains) ? row.domains : [],
        roles: Array.isArray(row?.roles) ? row.roles : [],
        source: row?.source || 'none',
        updatedAt: row?.updated_at || null,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateTargetingProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId || (req as any).user?.id;
      if (!userId) { res.status(401).json({ error: 'UNAUTHORIZED' }); return; }
      const domains = Array.isArray((req.body as any)?.domains)
        ? (req.body as any).domains.filter((v: unknown) => typeof v === 'string' && v.trim()).map((v: string) => v.trim())
        : [];
      const roles = Array.isArray((req.body as any)?.roles)
        ? (req.body as any).roles.filter((v: unknown) => typeof v === 'string' && v.trim()).map((v: string) => v.trim())
        : [];
      const result = await this.db.query(
        `INSERT INTO user_targeting_profiles (user_id, domains, roles, source, updated_at)
         VALUES ($1, $2, $3, 'manual', NOW())
         ON CONFLICT (user_id)
         DO UPDATE SET domains = EXCLUDED.domains, roles = EXCLUDED.roles, source = 'manual', updated_at = NOW()
         RETURNING user_id, domains, roles, source, updated_at`,
        [userId, domains, roles]
      );
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async getTargetingContext(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId || (req as any).user?.id;
      if (!userId) {
        res.json({ domains: [], roles: [], planType: null });
        return;
      }
      const result = await this.db.query(
        `SELECT project_domain, team, creator_id
         FROM projects
         WHERE deleted_at IS NULL
           AND (creator_id = $1 OR team::text LIKE '%' || $2 || '%')`,
        [userId, String(userId)]
      );
      const domains = new Set<string>();
      const roles = new Set<string>();
      for (const row of result.rows) {
        const domain = String(row.project_domain || '').trim();
        if (domain) domains.add(domain);
        let team: any[] = [];
        try {
          team = Array.isArray(row.team) ? row.team : (typeof row.team === 'string' ? JSON.parse(row.team) : []);
        } catch { team = []; }
        for (const member of team) {
          const memberId = String(member?.userId || member?.id || member?.user_id || '');
          if (memberId && memberId === String(userId)) {
            const roleName = String(member?.role || member?.displayRole || member?.roleName || member?.role_name || '').trim();
            if (roleName) roles.add(roleName);
          }
        }
        if (String(row.creator_id) === String(userId)) {
          roles.add('owner');
        }
      }
      let planType: string | null = null;
      try {
        const planRes = await this.db.query(
          `SELECT plan_type FROM user_subscriptions WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > NOW()) ORDER BY created_at DESC LIMIT 1`,
          [userId]
        );
        planType = planRes.rows[0]?.plan_type || null;
      } catch {
        // ignore if table differs
      }
      // Structured source of truth: explicit user targeting profile (manual). Merged with project-derived signals.
      try {
        const profileRes = await this.db.query(
          'SELECT domains, roles FROM user_targeting_profiles WHERE user_id = $1',
          [userId]
        );
        const profile = profileRes.rows[0];
        if (Array.isArray(profile?.domains)) {
          for (const d of profile.domains) { const v = String(d || '').trim(); if (v) domains.add(v); }
        }
        if (Array.isArray(profile?.roles)) {
          for (const r of profile.roles) { const v = String(r || '').trim(); if (v) roles.add(v); }
        }
      } catch {
        // table may not exist yet in older envs
      }
      res.json({ domains: Array.from(domains), roles: Array.from(roles), planType });
    } catch (error) {
      next(error);
    }
  }

  async incrementAdClicks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const placement = typeof (req.body as any)?.placement === 'string' ? (req.body as any).placement : (typeof req.query.placement === 'string' ? req.query.placement : 'global');

      const result = await this.db.query(
        'UPDATE ads SET clicks = clicks + 1 WHERE id = $1 AND deleted_at IS NULL RETURNING *',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'AD_NOT_FOUND',
          message: 'Ad not found'
        });
        return;
      }
      const userId = (req as any).user?.userId || (req as any).user?.id;
      await this.insertAdEvent(id, 'click', String(placement || 'global'), userId);

      res.json({ success: true, clicks: result.rows[0].clicks });
    } catch (error) {
      next(error);
    }
  }

  async getAdsReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const from = typeof req.query.from === 'string' ? req.query.from : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;
      const placement = typeof req.query.placement === 'string' ? req.query.placement : undefined;
      const params: any[] = [];
      const where: string[] = ['a.deleted_at IS NULL'];
      let joinWhere = '';
      if (from) { params.push(from); joinWhere += ` AND e.created_at >= $${params.length}`; }
      if (to) { params.push(to); joinWhere += ` AND e.created_at <= $${params.length}`; }
      if (placement) { params.push(placement); joinWhere += ` AND e.placement = $${params.length}`; }
      const result = await this.db.query(
        `SELECT
           a.id, a.title, a.placement, a.is_active, a.views as total_views, a.clicks as total_clicks,
           COALESCE(SUM(CASE WHEN e.event_type='view' THEN 1 ELSE 0 END),0)::int AS views,
           COALESCE(SUM(CASE WHEN e.event_type='click' THEN 1 ELSE 0 END),0)::int AS clicks,
           COALESCE(SUM(CASE WHEN e.event_type='dismiss' THEN 1 ELSE 0 END),0)::int AS dismisses,
           COALESCE(SUM(CASE WHEN e.event_type='hide' THEN 1 ELSE 0 END),0)::int AS hides
         FROM ads a
         LEFT JOIN ad_events e ON e.ad_id = a.id ${joinWhere}
         WHERE ${where.join(' AND ')}
         GROUP BY a.id
         ORDER BY a.created_at DESC`,
        params
      );
      const byPlacement = await this.db.query(
        `SELECT COALESCE(e.placement, a.placement, 'global') as placement,
           COALESCE(SUM(CASE WHEN e.event_type='view' THEN 1 ELSE 0 END),0)::int AS views,
           COALESCE(SUM(CASE WHEN e.event_type='click' THEN 1 ELSE 0 END),0)::int AS clicks,
           COALESCE(SUM(CASE WHEN e.event_type='dismiss' THEN 1 ELSE 0 END),0)::int AS dismisses,
           COALESCE(SUM(CASE WHEN e.event_type='hide' THEN 1 ELSE 0 END),0)::int AS hides
         FROM ads a
         LEFT JOIN ad_events e ON e.ad_id = a.id ${joinWhere}
         WHERE a.deleted_at IS NULL
         GROUP BY COALESCE(e.placement, a.placement, 'global')
         ORDER BY views DESC`,
        params
      );
      const daily = await this.db.query(
        `SELECT to_char(date_trunc('day', e.created_at), 'YYYY-MM-DD') as day,
           COALESCE(SUM(CASE WHEN e.event_type='view' THEN 1 ELSE 0 END),0)::int AS views,
           COALESCE(SUM(CASE WHEN e.event_type='click' THEN 1 ELSE 0 END),0)::int AS clicks,
           COALESCE(SUM(CASE WHEN e.event_type='dismiss' THEN 1 ELSE 0 END),0)::int AS dismisses,
           COALESCE(SUM(CASE WHEN e.event_type='hide' THEN 1 ELSE 0 END),0)::int AS hides
         FROM ad_events e
         JOIN ads a ON a.id = e.ad_id
         WHERE a.deleted_at IS NULL ${joinWhere}
         GROUP BY date_trunc('day', e.created_at)
         ORDER BY day ASC
         LIMIT 90`,
        params
      );
      res.json({ items: result.rows, byPlacement: byPlacement.rows, daily: daily.rows });
    } catch (error) {
      next(error);
    }
  }

  // Slideshow Management

  async getAllSlides(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query(
        'SELECT * FROM slideshow WHERE deleted_at IS NULL ORDER BY position ASC'
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getActiveSlides(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.db.query(
        'SELECT * FROM slideshow WHERE deleted_at IS NULL AND is_active = true ORDER BY position ASC'
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getSlideById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query(
        'SELECT * FROM slideshow WHERE id = $1 AND deleted_at IS NULL',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'SLIDE_NOT_FOUND',
          message: 'Slide not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async createSlide(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filename, url, title, description, position, isActive } = req.body;

      const result = await this.db.query(
        `INSERT INTO slideshow (filename, url, title, description, position, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [filename, url, title, description, position || 0, isActive !== false]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async updateSlide(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { filename, url, title, description, position, isActive } = req.body;

      const result = await this.db.query(
        `UPDATE slideshow 
         SET filename = COALESCE($1, filename),
             url = COALESCE($2, url),
             title = COALESCE($3, title),
             description = COALESCE($4, description),
             position = COALESCE($5, position),
             is_active = COALESCE($6, is_active),
             updated_at = NOW()
         WHERE id = $7 AND deleted_at IS NULL
         RETURNING *`,
        [filename, url, title, description, position, isActive, id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'SLIDE_NOT_FOUND',
          message: 'Slide not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteSlide(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      const result = await this.db.query(
        'UPDATE slideshow SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING *',
        [id]
      );

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'SLIDE_NOT_FOUND',
          message: 'Slide not found'
        });
        return;
      }

      res.json({ success: true, message: 'Slide deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async reorderSlides(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slides } = req.body; // Array of { id, position }

      for (const slide of slides) {
        await this.db.query(
          'UPDATE slideshow SET position = $1 WHERE id = $2 AND deleted_at IS NULL',
          [slide.position, slide.id]
        );
      }

      res.json({ success: true, message: 'Slides reordered successfully' });
    } catch (error) {
      next(error);
    }
  }

  async uploadAds(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[] | undefined;

      if (!files || files.length === 0) {
        res.status(400).json({ error: 'NO_FILES', message: 'No files uploaded' });
        return;
      }

      const uploadedAds = await Promise.all(
        files.map(async (file) => {
          const ext = path.extname(file.originalname || file.filename);
          const storedFilename = path.extname(file.filename) ? file.filename : `${file.filename}${ext}`;
          const result = await this.db.query(
            `INSERT INTO ads (title, description, image_url, is_active, position)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [
              path.basename(file.originalname || storedFilename),
              '',
              `/uploads/ads/${storedFilename}`,
              true,
              0,
            ]
          );
          return result.rows[0];
        })
      );

      res.status(201).json(uploadedAds);
    } catch (error) {
      next(error);
    }
  }

  async uploadSlideshow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const files = req.files as Express.Multer.File[] | undefined;

      if (!files || files.length === 0) {
        res.status(400).json({ error: 'NO_FILES', message: 'No files uploaded' });
        return;
      }

      const uploadedSlides = await Promise.all(
        files.map(async (file) => {
          const ext = path.extname(file.originalname || file.filename);
          const storedFilename = path.extname(file.filename) ? file.filename : `${file.filename}${ext}`;
          const result = await this.db.query(
            `INSERT INTO slideshow (filename, url, title, description, is_active, position)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
              file.originalname || storedFilename,
              `/uploads/slideshows/${storedFilename}`,
              path.basename(file.originalname || storedFilename),
              '',
              true,
              0,
            ]
          );
          return result.rows[0];
        })
      );

      res.status(201).json(uploadedSlides);
    } catch (error) {
      next(error);
    }
  }
}

export default new AdsController();
