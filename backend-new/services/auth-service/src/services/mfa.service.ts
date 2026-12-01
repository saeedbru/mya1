import { Pool } from 'pg';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';
import crypto from 'crypto';

interface MFASecret {
  base32: string;
  otpauth_url?: string;
}

class MFAService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  async generateSecret(userId: string): Promise<MFASecret> {
    const secret = speakeasy.generateSecret({
      name: 'A1 Platform',
      issuer: 'A1 Platform',
      length: 32
    });

    // Store temporary secret (not enabled yet)
    await this.db.query(
      `UPDATE users 
       SET two_factor_secret = $1
       WHERE id = $2`,
      [secret.base32, userId]
    );

    return secret;
  }

  async generateQRCode(secret: MFASecret): Promise<string> {
    if (!secret.otpauth_url) {
      throw new Error('MFA_OTPURL_MISSING');
    }

    try {
      return await QRCode.toDataURL(secret.otpauth_url);
    } catch (error) {
      throw new Error('Failed to generate QR code');
    }
  }

  async verifyToken(userId: string, token: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT two_factor_secret FROM users WHERE id = $1`,
      [userId]
    );

    if (!result.rows[0]?.two_factor_secret) {
      return false;
    }

    return speakeasy.totp.verify({
      secret: result.rows[0].two_factor_secret,
      encoding: 'base32',
      token: token,
      window: 2 // Allow 2 time steps before/after for clock drift
    });
  }

  async verifyMFA(userId: string, token: string): Promise<boolean> {
    return this.verifyToken(userId, token);
  }

  async enableMFA(userId: string, token: string): Promise<void> {
    const isValid = await this.verifyToken(userId, token);
    if (!isValid) {
      throw new Error('INVALID_TOKEN');
    }

    await this.db.query(
      `UPDATE users 
       SET two_factor_enabled = true
       WHERE id = $1`,
      [userId]
    );
  }

  async disableMFA(userId: string, token: string): Promise<void> {
    const isValid = await this.verifyToken(userId, token);
    if (!isValid) {
      throw new Error('INVALID_TOKEN');
    }

    await this.db.query(
      `UPDATE users 
       SET two_factor_enabled = false, two_factor_secret = NULL
       WHERE id = $1`,
      [userId]
    );
  }

  async isMFAEnabled(userId: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT two_factor_enabled FROM users WHERE id = $1`,
      [userId]
    );

    return result.rows[0]?.two_factor_enabled || false;
  }

  async hasSecret(userId: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT two_factor_secret FROM users WHERE id = $1`,
      [userId]
    );

    return !!result.rows[0]?.two_factor_secret;
  }

  async clearSecret(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE users 
       SET two_factor_secret = NULL, two_factor_enabled = false
       WHERE id = $1`,
      [userId]
    );
  }

  async getBackupCodes(userId: string): Promise<string[]> {
    // Generate 10 backup codes
    const backupCodes: string[] = [];
    for (let i = 0; i < 10; i++) {
      backupCodes.push(speakeasy.generateSecret({ length: 20 }).base32);
    }

    // Hash and store backup codes
    const hashedCodes = backupCodes.map(code => ({
      code_hash: crypto.createHash('sha256').update(code).digest('hex'),
      used: false
    }));

    await this.db.query(
      `UPDATE users 
       SET backup_codes = $1
       WHERE id = $2`,
      [JSON.stringify(hashedCodes), userId]
    );

    return backupCodes;
  }

  async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    const result = await this.db.query(
      `SELECT backup_codes FROM users WHERE id = $1`,
      [userId]
    );

    if (!result.rows[0]?.backup_codes) {
      return false;
    }

    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    const backupCodes = JSON.parse(result.rows[0].backup_codes);

    const backupCode = backupCodes.find((bc: any) => bc.code_hash === codeHash && !bc.used);

    if (!backupCode) {
      return false;
    }

    // Mark as used
    backupCode.used = true;
    await this.db.query(
      `UPDATE users 
       SET backup_codes = $1
       WHERE id = $2`,
      [JSON.stringify(backupCodes), userId]
    );

    return true;
  }

  async getRemainingBackupCodes(userId: string): Promise<number> {
    const result = await this.db.query(
      `SELECT backup_codes FROM users WHERE id = $1`,
      [userId]
    );

    if (!result.rows[0]?.backup_codes) {
      return 0;
    }

    const backupCodes = JSON.parse(result.rows[0].backup_codes);
    return backupCodes.filter((bc: any) => !bc.used).length;
  }
}

export default MFAService;
