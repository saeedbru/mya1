import * as jwt from 'jsonwebtoken';
import crypto from 'crypto';

interface JWTPayload {
  userId: string;
  email?: string;
  username?: string;
  role: string;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
  jti?: string;
}

interface TokenResponse {
  token: string;
  tokenId: string;
}

class JWTService {
  private accessTokenExpiry: string = '15m';
  private refreshTokenExpiry: string = '7d';
  private issuer: string = 'a1-platform';

  constructor() {
    this.validateSecret();
  }

  private getSecret(): string {
    const secret = process.env.JWT_SECRET || 'fallback-secret-key-for-local-dev-do-not-use-in-prod-12345';
    if (!process.env.JWT_SECRET) {
      console.warn('JWT_SECRET not configured, using local fallback secret');
    }
    return secret;
  }

  private validateSecret(): void {
    const secret = this.getSecret();
    if (secret.length < 32) {
      console.warn('JWT_SECRET should be at least 32 characters for security');
    }
  }

  generateAccessToken(payload: Omit<JWTPayload, 'type' | 'iat' | 'exp'>): string {
    const tokenId = crypto.randomBytes(16).toString('hex');

    return jwt.sign(
      {
        ...payload,
        type: 'access',
        iat: Math.floor(Date.now() / 1000),
        jti: tokenId
      } as jwt.JwtPayload,
      this.getSecret() as jwt.Secret,
      {
        expiresIn: this.accessTokenExpiry,
        issuer: this.issuer,
        audience: 'a1-api'
      } as jwt.SignOptions
    );
  }

  generateRefreshToken(payload: Omit<JWTPayload, 'type' | 'iat' | 'exp' | 'jti'>): TokenResponse {
    const tokenId = crypto.randomBytes(32).toString('hex');
    
    return {
      token: jwt.sign(
        {
          ...payload,
          type: 'refresh',
          jti: tokenId,
          iat: Math.floor(Date.now() / 1000)
        } as jwt.JwtPayload,
        this.getSecret() as jwt.Secret,
        {
          expiresIn: this.refreshTokenExpiry,
          issuer: this.issuer,
          audience: 'a1-auth'
        } as jwt.SignOptions
      ),
      tokenId
    };
  }

  verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.getSecret(), {
        issuer: this.issuer,
        audience: ['a1-api', 'a1-auth']
      }) as JWTPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('TOKEN_EXPIRED');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('INVALID_TOKEN');
      }
      throw error;
    }
  }

  decodeToken(token: string): JWTPayload | null {
    try {
      return jwt.decode(token) as JWTPayload;
    } catch (error) {
      return null;
    }
  }

  getTokenExpiration(token: string): Date | null {
    const decoded = this.decodeToken(token);
    if (!decoded || !decoded.exp) return null;
    return new Date(decoded.exp * 1000);
  }

  isTokenExpired(token: string): boolean {
    const expiration = this.getTokenExpiration(token);
    if (!expiration) return true;
    return expiration < new Date();
  }

  generateTokenPair(payload: Omit<JWTPayload, 'type' | 'iat' | 'exp' | 'jti'>): {
    accessToken: string;
    refreshToken: string;
    refreshTokenId: string;
  } {
    const accessToken = this.generateAccessToken(payload);
    const { token: refreshToken, tokenId: refreshTokenId } = this.generateRefreshToken(payload);

    return {
      accessToken,
      refreshToken,
      refreshTokenId
    };
  }
}

export default new JWTService();
