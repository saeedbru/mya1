import { randomBytes, createHash, pbkdf2Sync } from 'crypto';

interface HashResult {
  hash: string;
  salt: string;
}

class PasswordService {
  private readonly saltLength = 64;
  private readonly keyLength = 32;
  private readonly iterations = 100000;

  hashPassword(password: string): HashResult {
    const salt = randomBytes(this.saltLength).toString('hex');
    const hash = pbkdf2Sync(
      password,
      salt,
      this.iterations,
      this.keyLength,
      'sha256'
    ).toString('hex');

    return {
      hash,
      salt
    };
  }

  verifyPassword(password: string, hash: string, salt: string): boolean {
    const hashToVerify = pbkdf2Sync(
      password,
      salt,
      this.iterations,
      this.keyLength,
      'sha256'
    ).toString('hex');

    return hash === hashToVerify;
  }

  validatePasswordStrength(password: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  generateResetToken(): string {
    return randomBytes(32).toString('hex');
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

export default new PasswordService();
