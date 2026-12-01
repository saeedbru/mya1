import { Pool } from 'pg';

export interface Document {
  id: string;
  file_url: string;
  title: string;
  visibility: 'public' | 'private' | 'restricted';
  viewers: string[];
  uploaded_by: string;
  entity_type?: string;
  entity_id?: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface UploadDocumentData {
  file_url: string;
  title: string;
  visibility?: 'public' | 'private' | 'restricted';
  viewers?: string[];
  entity_type?: string;
  entity_id?: string;
  uploaded_by: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface UpdateDocumentData {
  title?: string;
  description?: string;
  visibility?: 'public' | 'private' | 'restricted';
  viewers?: string[];
}

class DocumentService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async uploadDocument(data: UploadDocumentData): Promise<Document> {
    const result = await this.db.query(
      `INSERT INTO documents (file_url, title, visibility, viewers, uploaded_by, entity_type, entity_id, file_name, mime_type, file_size, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING *`,
      [data.file_url, data.title, data.visibility || 'private', data.viewers || [], data.uploaded_by, data.entity_type || null, data.entity_id || null, data.file_name || null, data.mime_type || null, data.file_size || null]
    );
    return result.rows[0];
  }

  async getDocuments(entityType: string, entityId: string): Promise<Document[]> {
    const result = await this.db.query(
      'SELECT * FROM documents WHERE entity_type = $1 AND entity_id = $2 AND deleted_at IS NULL ORDER BY created_at DESC',
      [entityType, entityId]
    );
    return result.rows;
  }

  async getDocument(id: string): Promise<Document | null> {
    const result = await this.db.query(
      'SELECT * FROM documents WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    return result.rows[0] || null;
  }

  async updateDocument(id: string, data: UpdateDocumentData): Promise<Document | null> {
    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (data.title !== undefined) {
      updates.push(`title = $${paramIndex++}`);
      params.push(data.title);
    }
    if (data.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      params.push(data.description);
    }
    if (data.visibility !== undefined) {
      updates.push(`visibility = $${paramIndex++}`);
      params.push(data.visibility);
    }
    if (data.viewers !== undefined) {
      updates.push(`viewers = $${paramIndex++}`);
      params.push(data.viewers);
    }

    if (updates.length === 0) {
      return this.getDocument(id);
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await this.db.query(
      `UPDATE documents SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      params
    );
    return result.rows[0] || null;
  }

  async deleteDocument(id: string): Promise<boolean> {
    const result = await this.db.query(
      'UPDATE documents SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING *',
      [id]
    );
    return !!result.rows[0];
  }

  async updateVisibility(id: string, visibility: 'public' | 'private' | 'restricted'): Promise<void> {
    await this.db.query(
      'UPDATE documents SET visibility = $1, updated_at = NOW() WHERE id = $2 AND deleted_at IS NULL',
      [visibility, id]
    );
  }

  async addViewer(id: string, userId: string): Promise<void> {
    const existing = await this.db.query(
      'SELECT viewers FROM documents WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (!existing.rows[0]) {
      throw new Error('Document not found');
    }

    const currentViewers = existing.rows[0].viewers || [];
    if (!currentViewers.includes(userId)) {
      currentViewers.push(userId);
      await this.db.query(
        'UPDATE documents SET viewers = $1, updated_at = NOW() WHERE id = $2',
        [currentViewers, id]
      );
    }
  }

  async removeViewer(id: string, userId: string): Promise<void> {
    const existing = await this.db.query(
      'SELECT viewers FROM documents WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (!existing.rows[0]) {
      throw new Error('Document not found');
    }

    const currentViewers = existing.rows[0].viewers || [];
    const updatedViewers = currentViewers.filter((viewerId: string) => viewerId !== userId);
    await this.db.query(
      'UPDATE documents SET viewers = $1, updated_at = NOW() WHERE id = $2',
      [updatedViewers, id]
    );
  }
}

export default DocumentService;
