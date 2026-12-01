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

  async getActiveAds(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const now = new Date().toISOString();
      const result = await this.db.query(
        `SELECT * FROM ads 
         WHERE deleted_at IS NULL 
         AND is_active = true 
         AND (start_date IS NULL OR start_date <= $1)
         AND (end_date IS NULL OR end_date >= $1)
         ORDER BY position ASC`,
        [now]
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
      const { title, description, imageUrl, linkUrl, startDate, endDate, position, isActive } = req.body;

      const result = await this.db.query(
        `INSERT INTO ads (title, description, image_url, link_url, start_date, end_date, position, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [title, description, imageUrl, linkUrl, startDate, endDate, position || 0, isActive !== false]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async updateAd(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { title, description, imageUrl, linkUrl, startDate, endDate, position, isActive } = req.body;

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
             updated_at = NOW()
         WHERE id = $9 AND deleted_at IS NULL
         RETURNING *`,
        [title, description, imageUrl, linkUrl, startDate, endDate, position, isActive, id]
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

  async incrementAdViews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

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

      res.json({ success: true, views: result.rows[0].views });
    } catch (error) {
      next(error);
    }
  }

  async incrementAdClicks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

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

      res.json({ success: true, clicks: result.rows[0].clicks });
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
