import { Pool } from 'pg';
import crypto from 'crypto';

interface Session {
  id: string;
  user_id: string;
  token_hash: string;
  refresh_token_hash?: string;
  user_agent?: string;
  ip_address?: string;
  device_fingerprint?: string;
  expires_at: Date;
  last_used_at: Date;
  revoked_at?: Date;
  revoked_reason?: string;
  created_at: Date;
}

interface CreateSessionParams {
  userId: string;
  tokenHash: string;
  refreshTokenHash?: string;
  userAgent?: string;
  ipAddress?: string;
}

class SessionService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async createSession(params: CreateSessionParams): Promise<Session> {
    const { userId, tokenHash, refreshTokenHash, userAgent, ipAddress } = params;
    const deviceFingerprint = this.generateDeviceFingerprint(userAgent);
    
    const result = await this.db.query(
      `INSERT INTO sessions 
       (user_id, token_hash, refresh_token_hash, user_agent, ip_address, device_fingerprint, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW() + INTERVAL '7 days')
       RETURNING *`,
      [userId, tokenHash, refreshTokenHash, userAgent, ipAddress, deviceFingerprint]
    );

    return result.rows[0];
  }

  async getSessionByTokenHash(tokenHash: string): Promise<Session | null> {
    const result = await this.db.query(
      `SELECT * FROM sessions 
       WHERE token_hash = $1 
       AND revoked_at IS NULL 
       AND expires_at > NOW()`,
      [tokenHash]
    );

    return result.rows[0] || null;
  }

  async getSessionByRefreshTokenHash(refreshTokenHash: string): Promise<Session | null> {
    const result = await this.db.query(
      `SELECT * FROM sessions 
       WHERE refresh_token_hash = $1 
       AND revoked_at IS NULL 
       AND expires_at > NOW()`,
      [refreshTokenHash]
    );

    return result.rows[0] || null;
  }

  async revokeSession(sessionId: string, reason: string = 'user_logout'): Promise<void> {
    await this.db.query(
      `UPDATE sessions 
       SET revoked_at = NOW(), revoked_reason = $1
       WHERE id = $2`,
      [reason, sessionId]
    );
  }

  async revokeAllUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
    const query = exceptSessionId
      ? `UPDATE sessions 
         SET revoked_at = NOW(), revoked_reason = 'security_revoke'
         WHERE user_id = $1 AND id != $2 AND revoked_at IS NULL`
      : `UPDATE sessions 
         SET revoked_at = NOW(), revoked_reason = 'security_revoke'
         WHERE user_id = $1 AND revoked_at IS NULL`;

    await this.db.query(query, exceptSessionId ? [userId, exceptSessionId] : [userId]);
  }

  async revokeAllSessions(userId: string): Promise<void> {
    return this.revokeAllUserSessions(userId);
  }

  async getUserSessions(userId: string): Promise<Session[]> {
    const result = await this.db.query(
      `SELECT * FROM sessions 
       WHERE user_id = $1 
       AND revoked_at IS NULL 
       AND expires_at > NOW()
       ORDER BY last_used_at DESC`,
      [userId]
    );

    return result.rows;
  }

  async updateLastUsed(sessionId: string): Promise<void> {
    await this.db.query(
      `UPDATE sessions 
       SET last_used_at = NOW()
       WHERE id = $1`,
      [sessionId]
    );
  }

  async cleanupExpiredSessions(): Promise<number> {
    const result = await this.db.query(
      `DELETE FROM sessions 
       WHERE expires_at < NOW() OR 
       (revoked_at IS NOT NULL AND revoked_at < NOW() - INTERVAL '30 days')`
    );

    return result.rowCount || 0;
  }

  private generateDeviceFingerprint(userAgent?: string): string {
    if (!userAgent) return crypto.randomBytes(16).toString('hex');
    
    return crypto
      .createHash('sha256')
      .update(userAgent)
      .digest('hex')
      .substring(0, 32);
  }

  async isSessionValid(sessionId: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT id FROM sessions 
       WHERE id = $1 
       AND revoked_at IS NULL 
       AND expires_at > NOW()`,
      [sessionId]
    );

    return (result.rowCount ?? 0) > 0;
  }

  async getSessionCount(userId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT COUNT(*) as count FROM sessions 
       WHERE user_id = $1 
       AND revoked_at IS NULL 
       AND expires_at > NOW()`,
      [userId]
    );

    return parseInt(result.rows[0].count, 10);
  }

  async getAllSessions(params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    latestPerUser?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ sessions: Session[]; total: number }> {
    const { page, limit, search, status, startDate, endDate, latestPerUser, sortBy, sortOrder } = params;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      conditions.push(`(
        u.email ILIKE $${paramIndex} OR 
        u.username ILIKE $${paramIndex} OR 
        u.name ILIKE $${paramIndex} OR
        u.display_name ILIKE $${paramIndex} OR
        COALESCE(s.ip_address::text, '') ILIKE $${paramIndex}
      )`);
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    if (status === 'active') {
      conditions.push(`s.revoked_at IS NULL AND s.expires_at > NOW()`);
    } else if (status === 'revoked') {
      conditions.push(`s.revoked_at IS NOT NULL`);
    } else if (status === 'expired') {
      conditions.push(`s.expires_at <= NOW()`);
    }

    if (startDate) {
      conditions.push(`s.created_at >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      conditions.push(`s.created_at <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sortDir = sortOrder === 'asc' ? 'ASC' : 'DESC';
    const sortColumnMap: Record<string, string> = {
      created_at: 's.created_at',
      last_used_at: 's.last_used_at',
      ip_address: 's.ip_address',
      email: 'u.email',
      user: "COALESCE(u.display_name, u.name, u.username, u.email)",
      device: `CASE
        WHEN s.user_agent IS NULL OR s.user_agent = '' THEN 0
        WHEN s.user_agent ILIKE '%Mobile%' THEN 1
        WHEN s.user_agent ILIKE '%Tablet%' THEN 2
        ELSE 3
      END`,
      browser: `CASE
        WHEN s.user_agent IS NULL OR s.user_agent = '' THEN 0
        WHEN s.user_agent ILIKE '%Chrome%' AND s.user_agent NOT ILIKE '%Edg%' THEN 1
        WHEN s.user_agent ILIKE '%Firefox%' THEN 2
        WHEN s.user_agent ILIKE '%Safari%' AND s.user_agent NOT ILIKE '%Chrome%' THEN 3
        WHEN s.user_agent ILIKE '%Edg%' THEN 4
        WHEN s.user_agent ILIKE '%Opera%' OR s.user_agent ILIKE '%OPR%' THEN 5
        ELSE 6
      END`,
      status: `CASE WHEN s.revoked_at IS NOT NULL THEN 2 WHEN s.expires_at <= NOW() THEN 1 ELSE 0 END`,
    };
    const outerSortColumnMap: Record<string, string> = {
      created_at: 't.created_at',
      last_used_at: 't.last_used_at',
      ip_address: 't.ip_address',
      email: 't.email',
      user: "COALESCE(t.display_name, t.name, t.username, t.email)",
      device: `CASE
        WHEN t.user_agent IS NULL OR t.user_agent = '' THEN 0
        WHEN t.user_agent ILIKE '%Mobile%' THEN 1
        WHEN t.user_agent ILIKE '%Tablet%' THEN 2
        ELSE 3
      END`,
      browser: `CASE
        WHEN t.user_agent IS NULL OR t.user_agent = '' THEN 0
        WHEN t.user_agent ILIKE '%Chrome%' AND t.user_agent NOT ILIKE '%Edg%' THEN 1
        WHEN t.user_agent ILIKE '%Firefox%' THEN 2
        WHEN t.user_agent ILIKE '%Safari%' AND t.user_agent NOT ILIKE '%Chrome%' THEN 3
        WHEN t.user_agent ILIKE '%Edg%' THEN 4
        WHEN t.user_agent ILIKE '%Opera%' OR t.user_agent ILIKE '%OPR%' THEN 5
        ELSE 6
      END`,
      status: `CASE WHEN t.revoked_at IS NOT NULL THEN 2 WHEN t.expires_at <= NOW() THEN 1 ELSE 0 END`,
    };
    const orderByColumn = sortBy && sortColumnMap[sortBy] ? sortColumnMap[sortBy] : 's.created_at';
    const outerOrderByColumn = sortBy && outerSortColumnMap[sortBy] ? outerSortColumnMap[sortBy] : 't.created_at';
    const orderByClause = `ORDER BY ${orderByColumn} ${sortDir}, s.created_at DESC`;
    const outerOrderByClause = `ORDER BY ${outerOrderByColumn} ${sortDir}, t.created_at DESC`;

    const countQuery = latestPerUser
      ? `
      SELECT COUNT(*) as count
      FROM (
        SELECT DISTINCT ON (s.user_id) s.id
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        ${whereClause}
        ORDER BY s.user_id, s.created_at DESC
      ) t
    `
      : `
      SELECT COUNT(*) as count 
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      ${whereClause}
    `;
    const countResult = await this.db.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    const dataQuery = latestPerUser
      ? `
      SELECT * FROM (
        SELECT DISTINCT ON (s.user_id) s.*, u.email, u.username, u.name, u.display_name, u.role
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        ${whereClause}
        ORDER BY s.user_id, s.created_at DESC
      ) t
      ${outerOrderByClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `
      : `
      SELECT s.*, u.email, u.username, u.name, u.display_name, u.role
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      ${whereClause}
      ${orderByClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);
    const dataResult = await this.db.query(dataQuery, queryParams);

    return { sessions: dataResult.rows, total };
  }
}

export default SessionService;