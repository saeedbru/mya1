import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { getDatabase } from '@shared/database/connection';
import { CreateDocumentData, UpdateDocumentData, DocumentFilters } from '../types/document.types';
import ResourceService from '../services/resource.service';

const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../../../../uploads');

class DocumentController {
  private db;
  private resourceService: ResourceService;

  constructor() {
    this.db = getDatabase();
    this.resourceService = new ResourceService(getDatabase());
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters: DocumentFilters = {
        project_id: req.query.project_id as string,
        activity_id: req.query.activity_id as string,
        resource_id: req.query.resource_id as string,
        visibility: req.query.visibility as string,
        search: req.query.search as string,
        page: req.query.page ? Math.max(1, parseInt(req.query.page as string) || 1) : 1,
        limit: req.query.limit ? Math.max(1, parseInt(req.query.limit as string) || 20) : 20
      };

      const conditions: string[] = ['deleted_at IS NULL'];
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

      if (filters.resource_id) {
        conditions.push(`resource_id = $${paramIndex++}`);
        params.push(filters.resource_id);
      }

      if (filters.visibility) {
        conditions.push(`visibility = $${paramIndex++}`);
        params.push(filters.visibility);
      }

      if (filters.search) {
        conditions.push(`(title ILIKE $${paramIndex++} OR file_url ILIKE $${paramIndex++})`);
        params.push(`%${filters.search}%`, `%${filters.search}%`);
      }

      const whereClause = conditions.join(' AND ');

      const countQuery = `SELECT COUNT(*) FROM documents WHERE ${whereClause}`;
      const countResult = await this.db.query(countQuery, params);
      const total = parseInt(countResult.rows[0].count);

      const limit = filters.limit || 20;
      const offset = ((filters.page || 1) - 1) * limit;

      const query = `SELECT * FROM documents WHERE ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
      params.push(limit, offset);

      const result = await this.db.query(query, params);
      const documents = result.rows;

      const isLegacyPath = !req.path.startsWith('/api/v1');

      if (isLegacyPath) {
        res.json(documents);
      } else {
        res.json({
          data: documents,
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
      const result = await this.db.query('SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL', [id]);

      if (!result.rows[0]) {
        res.status(404).json({
          error: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found'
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

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      const body: CreateDocumentData = req.body || {};

      if (!body.title) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'title is required'
        });
        return;
      }

      const fileName = req.file ? req.file.originalname : body.file_name;
      const mimeType = req.file ? req.file.mimetype : body.mime_type;
      const fileSize = req.file ? req.file.size : body.file_size;

      let fileUrl: string = '';
      if (req.file) {
        const filename = req.file.filename;
        if (body.project_id) {
          fileUrl = `/uploads/projects/${body.project_id}/documents/${filename}`;
        } else if (body.activity_id) {
          fileUrl = `/uploads/activities/${body.activity_id}/documents/${filename}`;
        } else if (body.resource_id) {
          fileUrl = `/uploads/resources/${body.resource_id}/documents/${filename}`;
        } else if (body.uploaded_by) {
          fileUrl = `/uploads/users/${body.uploaded_by}/documents/${filename}`;
        } else {
          fileUrl = `/uploads/documents/${filename}`;
        }
      } else {
        fileUrl = body.file_url || '';
      }

      if (!fileUrl) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'file is required'
        });
        return;
      }

      const visibility = body.visibility || 'public';
      const uploadedBy = body.uploaded_by || userId;

      const query = `INSERT INTO documents (file_url, title, visibility, viewers, uploaded_by, project_id, activity_id, resource_id, file_name, mime_type, file_size, description, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW()) RETURNING *`;
      const result = await this.db.query(query, [
        fileUrl,
        body.title,
        visibility,
        body.viewers || [],
        uploadedBy,
        body.project_id || null,
        body.activity_id || null,
        body.resource_id || null,
        fileName || null,
        mimeType || null,
        fileSize || null,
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
      const body: UpdateDocumentData = req.body || {};

      const existing = await this.db.query('SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found'
        });
        return;
      }

      const updates: string[] = [];
      const params: unknown[] = [];
      let paramIndex = 1;

      if (body.title !== undefined) {
        updates.push(`title = $${paramIndex++}`);
        params.push(body.title);
      }

      if (body.description !== undefined) {
        updates.push(`description = $${paramIndex++}`);
        params.push(body.description);
      }

      if (body.visibility !== undefined) {
        updates.push(`visibility = $${paramIndex++}`);
        params.push(body.visibility);
      }

      if (body.viewers !== undefined) {
        updates.push(`viewers = $${paramIndex++}`);
        params.push(body.viewers);
      }

      if (body.file_name !== undefined) {
        updates.push(`file_name = $${paramIndex++}`);
        params.push(body.file_name);
      }

      if (body.mime_type !== undefined) {
        updates.push(`mime_type = $${paramIndex++}`);
        params.push(body.mime_type);
      }

      if (body.file_size !== undefined) {
        updates.push(`file_size = $${paramIndex++}`);
        params.push(body.file_size);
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

      const query = `UPDATE documents SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`;
      const result = await this.db.query(query, params);

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const existing = await this.db.query('SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found'
        });
        return;
      }

      const fileUrl = existing.rows[0].file_url;
      if (fileUrl) {
        try {
          const relativePath = fileUrl.startsWith('/media/')
            ? fileUrl.slice('/media'.length)
            : fileUrl.startsWith('/uploads/')
            ? fileUrl.slice('/uploads'.length)
            : fileUrl;
          const absolutePath = path.join(UPLOADS_ROOT, relativePath.startsWith('/') ? relativePath.slice(1) : relativePath);
          await fs.promises.unlink(absolutePath);
        } catch (err) {
          console.error('Failed to delete physical document file:', err);
        }
      }

      await this.db.query('UPDATE documents SET deleted_at = NOW() WHERE id = $1', [id]);

      res.json({ message: 'Document deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async addViewer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { userId } = req.body;

      if (!userId) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'userId is required'
        });
        return;
      }

      const existing = await this.db.query('SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found'
        });
        return;
      }

      const currentViewers = existing.rows[0].viewers || [];
      if (currentViewers.includes(userId)) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'User is already a viewer'
        });
        return;
      }

      const updatedViewers = [...currentViewers, userId];
      const result = await this.db.query('UPDATE documents SET viewers = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [updatedViewers, id]);

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async removeViewer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, userId } = req.params;
      const existing = await this.db.query('SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL', [id]);

      if (!existing.rows[0]) {
        res.status(404).json({
          error: 'DOCUMENT_NOT_FOUND',
          message: 'Document not found'
        });
        return;
      }

      const currentViewers = existing.rows[0].viewers || [];
      const updatedViewers = currentViewers.filter((viewerId: string) => viewerId !== userId);

      const result = await this.db.query('UPDATE documents SET viewers = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [updatedViewers, id]);

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async createForProject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: projectId } = req.params;
      const body: CreateDocumentData = {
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
      const result = await this.db.query('SELECT * FROM documents WHERE project_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC', [projectId]);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async createForActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: activityId } = req.params;
      const body: CreateDocumentData = {
        ...req.body,
        activity_id: activityId,
        title: req.body?.title || req.body?.name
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
      const result = await this.db.query('SELECT * FROM documents WHERE activity_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC', [activityId]);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async createForResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: resourceId } = req.params;
      const body: CreateDocumentData = {
        ...req.body,
        resource_id: resourceId
      };
      req.body = body;
      await this.create(req, res, next);
    } catch (error) {
      next(error);
    }
  }

  async getForResource(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: resourceId } = req.params;
      const documents = await this.resourceService.getDocuments(resourceId);
      res.json(documents);
    } catch (error) {
      next(error);
    }
  }

  async getForUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: userId } = req.params;
      const result = await this.db.query(
        `SELECT * FROM documents
         WHERE uploaded_by = $1 AND project_id IS NULL AND activity_id IS NULL AND resource_id IS NULL
           AND deleted_at IS NULL ORDER BY created_at DESC`,
        [userId]
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async createForUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id: userId } = req.params;
      const body: CreateDocumentData = {
        ...req.body,
        uploaded_by: userId
      };
      req.body = body;
      await this.create(req, res, next);
    } catch (error) {
      next(error);
    }
  }
}

export default new DocumentController();
