import { Pool } from 'pg';

export interface AuditLogRecord {
  id: string;
  actor_user_id?: string | null;
  actor_email?: string | null;
  actor_name?: string | null;
  action: string;
  target_type: string;
  target_id?: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

class AuditLogService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async log(params: {
    actorUserId?: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO admin_audit_logs (actor_user_id, action, target_type, target_id, metadata)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          params.actorUserId || null,
          params.action,
          params.targetType,
          params.targetId || null,
          JSON.stringify(params.metadata || {}),
        ]
      );
    } catch {
      // Audit logging must not block admin actions (e.g. table not migrated yet).
    }
  }

  async list(params: {
    page: number;
    limit: number;
    search?: string;
    action?: string;
    targetType?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<{ logs: AuditLogRecord[]; total: number }> {
    const { page, limit, search, action, targetType, startDate, endDate } = params;
    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (search) {
      conditions.push(`(
        a.action ILIKE $${idx} OR
        a.target_type ILIKE $${idx} OR
        COALESCE(a.target_id::text, '') ILIKE $${idx} OR
        COALESCE(u.email, '') ILIKE $${idx} OR
        COALESCE(u.name, '') ILIKE $${idx} OR
        COALESCE(u.display_name, '') ILIKE $${idx}
      )`);
      values.push(`%${search}%`);
      idx++;
    }
    if (action) {
      conditions.push(`a.action = $${idx}`);
      values.push(action);
      idx++;
    }
    if (targetType) {
      conditions.push(`a.target_type = $${idx}`);
      values.push(targetType);
      idx++;
    }
    if (startDate) {
      conditions.push(`a.created_at >= $${idx}`);
      values.push(startDate);
      idx++;
    }
    if (endDate) {
      conditions.push(`a.created_at <= $${idx}`);
      values.push(endDate);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await this.db.query(
      `SELECT COUNT(*) as count
       FROM admin_audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ${where}`,
      values
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const dataValues = [...values, limit, offset];
    const dataResult = await this.db.query(
      `SELECT a.id, a.actor_user_id, u.email as actor_email, COALESCE(u.display_name, u.name, u.username) as actor_name,
              a.action, a.target_type, a.target_id, a.metadata, a.created_at
       FROM admin_audit_logs a
       LEFT JOIN users u ON u.id = a.actor_user_id
       ${where}
       ORDER BY a.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      dataValues
    );

    return { logs: dataResult.rows, total };
  }
}

export default AuditLogService;
