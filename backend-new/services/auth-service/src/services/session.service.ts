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
}

export default SessionService;
