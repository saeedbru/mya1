import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import { CreateLaborRowData, UpdateLaborRowData, LaborRowFilters, LaborSummary } from '../types/labor.types';
import { getUserDisplayName } from '@shared/services/masking.service';

class LaborController {
  private db;

  constructor() {
    this.db = getDatabase();
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: LaborRowFilters = {
        project_id: req.query.project_id as string,
        activity_id: req.query.activity_id as string,
        user_id: req.query.user_id as string,
        date_from: req.query.date_from as string,
        date_to: req.query.date_to as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const conditions: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (filters.project_id) {
        conditions.push(`project_id = $${paramIndex++}`);
        params.push(filters.project_id);
      }

      if (filters.activity_id) {
        conditions.push(`activity_id = $${paramIndex++}`);
        params.push(filters.activity_id);
      }

      if (filters.user_id) {
        conditions.push(`user_id = $${paramIndex++}`);
        params.push(filters.user_id);
      }

      if (filters.date_from) {
        conditions.push(`date >= $${paramIndex++}`);
        params.push(filters.date_from);
      }

      if (filters.date_to) {
        conditions.push(`date <= $${paramIndex++}`);
        params.push(filters.date_to);
      }

      const whereClause = conditions.length > 0 ? conditions.join(' AND ') : 'TRUE';

      const countQuery = `SELECT COUNT(*) FROM labor_rows WHERE ${whereClause}`;
      const countResult = await this.db.query(countQuery, params);
      const total = parseInt(countResult.rows[0].count);

      const limit = filters.limit || 20;
      const offset = ((filters.page || 1) - 1) * limit;

      const query = `SELECT * FROM labor_rows WHERE ${whereClause} ORDER BY date DESC, created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
      params.push(limit, offset);

      const result = await this.db.query(query, params);
      const laborRows = result.rows;

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(laborRows);
      } else {
        res.json({
          data: laborRows,
          pagination: {
            page: filters.page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
          }
        });
      }
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [id]);

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const body: CreateLaborRowData = req.body || {};

      if (!body.date) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'date is required'
        });
        return;
      }

      if (body.hours === undefined || body.hours === null) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'hours is required'
        });
        return;
      }

      const userIdValue = body.user_id || userId;
      const userName = body.user_name || getUserDisplayName(req.user, 'User');

      const query = `INSERT INTO labor_rows (project_id, activity_id, assignment_id, user_id, user_name, date, hours, description, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()) RETURNING *`;
      const result = await this.db.query(query, [
        body.project_id || null,
        body.activity_id || null,
        body.assignment_id || null,
        userIdValue || null,
        userName,
        body.date,
        body.hours,
        body.description || null
      ]);

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const body: UpdateLaborRowData = req.body || {};

      const existing = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }

      const updates: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (body.date !== undefined) {
        updates.push(`date = $${paramIndex++}`);
        params.push(body.date);
      }

      if (body.hours !== undefined) {
        updates.push(`hours = $${paramIndex++}`);
        params.push(body.hours);
      }

      if (body.description !== undefined) {
        updates.push(`description = $${paramIndex++}`);
        params.push(body.description);
      }

      if (body.user_name !== undefined) {
        updates.push(`user_name = $${paramIndex++}`);
        params.push(body.user_name);
      }

      if (updates.length === 0) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'No valid fields to update'
        });
        return;
      }

      updates.push(`updated_at = NOW()`);
      params.push(id);

      const query = `UPDATE labor_rows SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
      const result = await this.db.query(query, params);

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const existing = await this.db.query('SELECT * FROM labor_rows WHERE id = $1', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'LABOR_ROW_NOT_FOUND',
          message: 'Labor row not found'
        });
        return;
      }

      await this.db.query('DELETE FROM labor_rows WHERE id = $1', [id]);

      res.json({ message: 'Labor row deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const project_id = req.query.project_id as string;
      const activity_id = req.query.activity_id as string;
      const user_id = req.query.user_id as string;
      const date_from = req.query.date_from as string;
      const date_to = req.query.date_to as string;

      const conditions: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (project_id) {
        conditions.push(`project_id = $${paramIndex++}`);
        params.push(project_id);
      }

      if (activity_id) {
        conditions.push(`activity_id = $${paramIndex++}`);
        params.push(activity_id);
      }

      if (user_id) {
        conditions.push(`user_id = $${paramIndex++}`);
        params.push(user_id);
      }

      if (date_from) {
        conditions.push(`date >= $${paramIndex++}`);
        params.push(date_from);
      }

      if (date_to) {
        conditions.push(`date <= $${paramIndex++}`);
        params.push(date_to);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const totalResult = await this.db.query(`SELECT COALESCE(SUM(hours), 0) as total_hours, COUNT(*) as row_count FROM labor_rows ${whereClause}`, params);

      const byProjectResult = await this.db.query(`SELECT project_id, COALESCE(SUM(hours), 0) as total_hours, COUNT(*) as row_count FROM labor_rows ${whereClause} GROUP BY project_id`, params);

      const byActivityResult = await this.db.query(`SELECT activity_id, COALESCE(SUM(hours), 0) as total_hours, COUNT(*) as row_count FROM labor_rows ${whereClause} GROUP BY activity_id`, params);

      const byUserResult = await this.db.query(`SELECT user_id, user_name, COALESCE(SUM(hours), 0) as total_hours, COUNT(*) as row_count FROM labor_rows ${whereClause} GROUP BY user_id, user_name`, params);

      const summary: LaborSummary = {
        total_hours: parseFloat(totalResult.rows[0].total_hours),
        by_project: byProjectResult.rows.map((row) => ({
          project_id: row.project_id,
          total_hours: parseFloat(row.total_hours),
          row_count: parseInt(row.row_count)
        })),
        by_activity: byActivityResult.rows.map((row) => ({
          activity_id: row.activity_id,
          total_hours: parseFloat(row.total_hours),
          row_count: parseInt(row.row_count)
        })),
        by_user: byUserResult.rows.map((row) => ({
          user_id: row.user_id,
          user_name: row.user_name,
          total_hours: parseFloat(row.total_hours),
          row_count: parseInt(row.row_count)
        }))
      };

      res.json(summary);
    } catch (error) {
      next(error);
    }
  }

  async createForProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: projectId } = req.params;
      const body: CreateLaborRowData = {
        ...req.body,
        project_id: projectId
      };
      req.body = body;
      await this.create(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async getForProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: projectId } = req.params;
      const result = await this.db.query('SELECT * FROM labor_rows WHERE project_id = $1 ORDER BY date DESC, created_at DESC', [projectId]);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async createForActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: activityId } = req.params;
      const body: CreateLaborRowData = {
        ...req.body,
        activity_id: activityId
      };
      req.body = body;
      await this.create(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async getForActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: activityId } = req.params;
      const result = await this.db.query('SELECT * FROM labor_rows WHERE activity_id = $1 ORDER BY date DESC, created_at DESC', [activityId]);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }
}

export default new LaborController();
