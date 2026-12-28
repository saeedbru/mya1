import { Pool } from 'pg';
import crypto from 'crypto';

interface GuestSession {
  id: string;
  session_id: string;
  device_fingerprint?: string;
  ip_address?: string;
  user_agent?: string;
  referrer?: string;
  landing_page: string;
  current_page: string;
  country_code?: string;
  city?: string;
  first_visit: Date;
  last_activity: Date;
  expires_at: Date;
  page_views: number;
  is_bounce: boolean;
  status: 'active' | 'expired' | 'converted';
  converted_user_id?: string;
  converted_at?: Date;
}

interface CreateGuestSessionParams {
  sessionId: string;
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  landingPage?: string;
  currentPage?: string;
  countryCode?: string;
  city?: string;
}

class GuestSessionService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  private generateDeviceFingerprint(userAgent?: string, ip?: string): string {
    const input = `${userAgent || ''}|${ip || ''}`;
    return crypto.createHash('sha256').update(input).digest('hex').substring(0, 32);
  }

  async createOrUpdateSession(params: CreateGuestSessionParams): Promise<GuestSession> {
    const { sessionId, ipAddress, userAgent, referrer, landingPage, currentPage, countryCode, city } = params;
    const deviceFingerprint = this.generateDeviceFingerprint(userAgent, ipAddress);

    const existing = await this.db.query(
      `SELECT * FROM guest_sessions 
       WHERE session_id = $1 AND status = 'active' AND expires_at > NOW()`,
      [sessionId]
    );

    if (existing.rows.length > 0) {
      const session = existing.rows[0];
      const newPageViews = session.page_views + 1;
      
      const result = await this.db.query(
        `UPDATE guest_sessions 
         SET current_page = $1,
             last_activity = NOW(),
             page_views = $2,
             is_bounce = $3,
             referrer = COALESCE($4, referrer)
         WHERE id = $5
         RETURNING *`,
        [currentPage || session.current_page, newPageViews, newPageViews === 1, referrer, session.id]
      );
      return result.rows[0];
    }

    const result = await this.db.query(
      `INSERT INTO guest_sessions 
       (session_id, device_fingerprint, ip_address, user_agent, referrer, landing_page, current_page, country_code, city)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [sessionId, deviceFingerprint, ipAddress, userAgent, referrer, landingPage || '/', currentPage || '/', countryCode, city]
    );
    return result.rows[0];
  }

  async getAllSessions(params: {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ sessions: GuestSession[]; total: number }> {
    const { page, limit, search, status, startDate, endDate, sortBy, sortOrder } = params;
    const offset = (page - 1) * limit;

    const conditions: string[] = [
      "user_agent IS DISTINCT FROM 'API-Gateway-Health-Check'",
      "landing_page IS DISTINCT FROM '/health'",
      "current_page IS DISTINCT FROM '/health'",
      "status != 'converted'",
    ];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      conditions.push(`(
        COALESCE(ip_address::text, '') ILIKE $${paramIndex} OR 
        session_id ILIKE $${paramIndex} OR 
        user_agent ILIKE $${paramIndex} OR
        landing_page ILIKE $${paramIndex} OR
        current_page ILIKE $${paramIndex}
      )`);
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    }

    if (startDate) {
      conditions.push(`first_visit >= $${paramIndex}`);
      queryParams.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      conditions.push(`first_visit <= $${paramIndex}`);
      queryParams.push(endDate);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*) as count FROM guest_sessions ${whereClause}`;
    const countResult = await this.db.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].count, 10);

    const sortDir = sortOrder === 'asc' ? 'ASC' : 'DESC';
    const sortColumnMap: Record<string, string> = {
      session_id: 'session_id',
      ip_address: 'ip_address',
      country_code: 'country_code',
      device: `CASE
        WHEN user_agent IS NULL OR user_agent = '' THEN 0
        WHEN user_agent ILIKE '%Mobile%' THEN 1
        WHEN user_agent ILIKE '%Tablet%' THEN 2
        ELSE 3
      END`,
      browser: `CASE
        WHEN user_agent IS NULL OR user_agent = '' THEN 0
        WHEN user_agent ILIKE '%Chrome%' AND user_agent NOT ILIKE '%Edg%' THEN 1
        WHEN user_agent ILIKE '%Firefox%' THEN 2
        WHEN user_agent ILIKE '%Safari%' AND user_agent NOT ILIKE '%Chrome%' THEN 3
        WHEN user_agent ILIKE '%Edg%' THEN 4
        WHEN user_agent ILIKE '%Opera%' OR user_agent ILIKE '%OPR%' THEN 5
        ELSE 6
      END`,
      page_views: 'page_views',
      status: 'status',
      first_visit: 'first_visit',
      last_activity: 'last_activity',
      landing_page: 'landing_page',
    };
    const orderByColumn = sortBy && sortColumnMap[sortBy] ? sortColumnMap[sortBy] : 'first_visit';
    const orderByClause = `ORDER BY ${orderByColumn} ${sortDir}, first_visit DESC`;

    const dataQuery = `
      SELECT * FROM guest_sessions
      ${whereClause}
      ${orderByClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    queryParams.push(limit, offset);
    const dataResult = await this.db.query(dataQuery, queryParams);

    return { sessions: dataResult.rows, total };
  }

  async markAsConverted(sessionId: string, userId: string): Promise<void> {
    await this.db.query(
      `UPDATE guest_sessions 
       SET status = 'converted', converted_user_id = $1, converted_at = NOW()
       WHERE session_id = $2`,
      [userId, sessionId]
    );
  }

  async cleanupExpired(): Promise<number> {
    const result = await this.db.query(
      `UPDATE guest_sessions 
       SET status = 'expired'
       WHERE expires_at < NOW() AND status = 'active'`
    );
    return result.rowCount || 0;
  }
}

export default GuestSessionService;