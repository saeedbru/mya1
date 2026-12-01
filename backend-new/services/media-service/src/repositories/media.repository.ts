import { Pool } from 'pg';
import { MediaFile } from '../types/media.types';

class MediaRepository {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async create(mediaFile: Omit<MediaFile, 'id' | 'created_at' | 'updated_at'>): Promise<MediaFile> {
    const result = await this.db.query(`
      INSERT INTO media_files (
        original_name, file_name, mime_type, file_size, file_type,
        storage_type, file_path, file_url, thumbnail_url, metadata,
        uploaded_by, project_id, activity_id, resource_id, folder, is_public
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `, [
      mediaFile.original_name,
      mediaFile.file_name,
      mediaFile.mime_type,
      mediaFile.file_size,
      mediaFile.file_type,
      mediaFile.storage_type,
      mediaFile.file_path,
      mediaFile.file_url,
      mediaFile.thumbnail_url || null,
      JSON.stringify(mediaFile.metadata),
      mediaFile.uploaded_by,
      mediaFile.project_id || null,
      mediaFile.activity_id || null,
      mediaFile.resource_id || null,
      mediaFile.folder || null,
      mediaFile.is_public || false
    ]);

    return result.rows[0];
  }

  async findById(id: string): Promise<MediaFile | null> {
    const result = await this.db.query(
      'SELECT * FROM media_files WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    return result.rows[0] || null;
  }

  async findByUserId(userId: string, limit: number = 20, offset: number = 0): Promise<MediaFile[]> {
    const result = await this.db.query(`
      SELECT * FROM media_files
      WHERE uploaded_by = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `, [userId, limit, offset]);
    return result.rows;
  }

  async findByProjectId(projectId: string): Promise<MediaFile[]> {
    const result = await this.db.query(`
      SELECT * FROM media_files
      WHERE project_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [projectId]);
    return result.rows;
  }

  async findByActivityId(activityId: string): Promise<MediaFile[]> {
    const result = await this.db.query(`
      SELECT * FROM media_files
      WHERE activity_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [activityId]);
    return result.rows;
  }

  async findByResourceId(resourceId: string): Promise<MediaFile[]> {
    const result = await this.db.query(`
      SELECT * FROM media_files
      WHERE resource_id = $1 AND deleted_at IS NULL
      ORDER BY created_at DESC
    `, [resourceId]);
    return result.rows;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query(
      'DELETE FROM media_files WHERE id = $1',
      [id]
    );
    return !!result.rowCount && result.rowCount > 0;
  }

  async addToProcessingQueue(mediaFileId: string, operation: string, parameters: any): Promise<void> {
    await this.db.query(`
      INSERT INTO media_processing_queue (media_file_id, operation, parameters)
      VALUES ($1, $2, $3)
    `, [mediaFileId, operation, JSON.stringify(parameters)]);
  }

  async getStats(): Promise<any> {
    const totalResult = await this.db.query(`
      SELECT COUNT(*) as total_files, SUM(file_size) as total_size
      FROM media_files WHERE deleted_at IS NULL
    `);

    const typeResult = await this.db.query(`
      SELECT file_type, COUNT(*) as count
      FROM media_files WHERE deleted_at IS NULL
      GROUP BY file_type
    `);

    const todayResult = await this.db.query(`
      SELECT COUNT(*) as count
      FROM media_files
      WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE
    `);

    const weekResult = await this.db.query(`
      SELECT COUNT(*) as count
      FROM media_files
      WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE - INTERVAL '7 days'
    `);

    const monthResult = await this.db.query(`
      SELECT COUNT(*) as count
      FROM media_files
      WHERE deleted_at IS NULL AND created_at >= CURRENT_DATE - INTERVAL '30 days'
    `);

    const byType: Record<string, number> = {};
    typeResult.rows.forEach((row: any) => {
      byType[row.file_type] = parseInt(row.count);
    });

    return {
      total_files: parseInt(totalResult.rows[0]?.total_files || '0'),
      total_size: parseInt(totalResult.rows[0]?.total_size || '0'),
      by_type: byType,
      by_format: {},
      uploads_today: parseInt(todayResult.rows[0]?.count || '0'),
      uploads_this_week: parseInt(weekResult.rows[0]?.count || '0'),
      uploads_this_month: parseInt(monthResult.rows[0]?.count || '0')
    };
  }
}

export default MediaRepository;
