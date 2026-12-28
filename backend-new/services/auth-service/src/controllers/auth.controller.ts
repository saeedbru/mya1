import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwtService from '../services/jwt.service';
import SessionService from '../services/session.service';
import GuestSessionService from '../services/guest-session.service';
import MFAService from '../services/mfa.service';
import passwordService from '../services/password.service';
import { sendEmail } from '../services/email.service';
import { sendSms, getSmsConfig, reloadSmsConfig } from '../services/sms.service';
import { generateNumericCode, hashCode, ttlFromNow, isExpired } from '../services/otp.service';
import { getDatabase } from '@shared/database/connection';
import inboxService, { isIranianPhone, isSmsEnabledForUser } from '@shared/services/inbox.service';
import AuditLogService from '../services/audit-log.service';
import { getRedis } from '@shared/database/redis.connection';
import { LoginCredentials } from '../types/auth.types';
import { i18nService } from '@shared/i18n/i18n.service';
import { translateRoleLabel } from '@shared/services/inbox-template.service';
import { getRequestLocale } from '@shared/middleware/locale.middleware';
import { normalizePhone, isPhoneLike } from '../utils/phone.utils';
import { getUserDisplayName } from '@shared/services/masking.service';
import { UserVisibilityService } from '@shared/services/user-visibility.service';

const LOOKS_LIKE_KEY = /^[a-zA-Z0-9_.]+$/;

const maybeTranslate = (value: string | undefined, locale: string, targetLocale?: string): string | undefined => {
  if (!value) return value;
  if (LOOKS_LIKE_KEY.test(value) && value.includes('.')) {
    return i18nService.t(value, (targetLocale || locale) as any);
  }
  return value;
};

const resolveNewUserLocale = (
  explicit: string | undefined,
  phone: string | null | undefined,
  email: string | null | undefined,
  browserDetected?: string | null
): 'fa' | 'en' => {
  if (isIranianPhone(phone)) return 'fa';
  if (explicit === 'fa' || explicit === 'en') return explicit;
  const hasIranianEmail = Boolean(email && email.split('@')[1]?.toLowerCase().endsWith('.ir'));
  if (hasIranianEmail || browserDetected === 'fa') return 'fa';
  return 'en';
};

class AuthController {
  private sessionService: SessionService;
  private guestSessionService: GuestSessionService;
  private mfaService: MFAService;
  private userVisibilityService: UserVisibilityService;
  private auditLogService: AuditLogService;

  constructor() {
    const db = getDatabase();
    this.sessionService = new SessionService(db);
    this.guestSessionService = new GuestSessionService(db);
    this.mfaService = new MFAService(db);
    this.userVisibilityService = new UserVisibilityService();
    this.auditLogService = new AuditLogService(db);
  }

  private getCookie(req: Request, name: string): string | undefined {
    const cookie = req.headers.cookie;
    if (!cookie) return undefined;
    const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : undefined;
  }

  private async markGuestSessionConverted(req: Request, userId: string): Promise<void> {
    const sessionId = this.getCookie(req, 'guest_session_id');
    if (!sessionId) return;
    try {
      await this.guestSessionService.markAsConverted(sessionId, userId);
    } catch (error) {
      console.error('[Auth] Failed to mark guest session as converted:', error);
    }
  }

  private static DEFAULT_PRIVACY = {
    profileVisibility: 'public',
    showEmail: true,
    showPhone: true,
    showLocation: false,
    allowMessages: 'everyone',
    showOnlineStatus: true,
  };

  private async enrichUserWithPrivacy(user: any): Promise<any> {
    if (!user) return user;

    const db = getDatabase();
    const settingsResult = await db.query(
      "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
      [user.id]
    );

    let privacy = { ...AuthController.DEFAULT_PRIVACY };

    if (settingsResult.rows.length > 0 && settingsResult.rows[0].value?.privacy) {
      privacy = { ...privacy, ...settingsResult.rows[0].value.privacy };
    } else {
      const privacyResult = await db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'privacy_settings' LIMIT 1",
        [user.id]
      );
      if (privacyResult.rows.length > 0 && privacyResult.rows[0].value) {
        privacy = { ...privacy, ...privacyResult.rows[0].value };
      }
    }

    return { ...user, privacy };
  }

  private async hasFollowersColumn(): Promise<boolean> {
    try {
      const db = getDatabase();
      const result = await db.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'followers'`
      );
      return result.rows.length > 0;
    } catch {
      return false;
    }
  }

  private async hasFollowingColumn(): Promise<boolean> {
    try {
      const db = getDatabase();
      const result = await db.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'following'`
      );
      return result.rows.length > 0;
    } catch {
      return false;
    }
  }

  private async cleanupUserNetworkData(userId: string): Promise<void> {
    const db = getDatabase();
    await db.query('DELETE FROM follows WHERE follower_id = $1 OR following_id = $1', [userId]);
    await db.query('UPDATE users SET followers = array_remove(COALESCE(followers, \'{}\'::uuid[]), $1) WHERE $1 = ANY(COALESCE(followers, \'{}\'::uuid[]))', [userId]);
    await db.query('UPDATE users SET following = array_remove(COALESCE(following, \'{}\'::uuid[]), $1) WHERE $1 = ANY(COALESCE(following, \'{}\'::uuid[]))', [userId]);
    await db.query('UPDATE users SET followers = \'{}\'::uuid[], following = \'{}\'::uuid[], followers_count = 0, following_count = 0 WHERE id = $1', [userId]);
  }

  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body || {};
      const email = body.email ? String(body.email).trim().toLowerCase() : null;
      const usernameIsPhone = !body.phone && body.username && isPhoneLike(String(body.username));
      const phone = normalizePhone(body.phone) || (usernameIsPhone ? normalizePhone(String(body.username)) : null);
      const password = body.password;
      const type = body.type || 'individual';
      const generatedName = `user${Date.now().toString().slice(-6)}`;
      const name =
        (type === 'legal' ? body.companyName : null) ||
        body.name ||
        [body.firstName, body.lastName].filter(Boolean).join(' ').trim() ||
        phone || (email ? email.split('@')[0] : generatedName);
      const username =
        (usernameIsPhone ? phone : body.username) ||
        phone ||
        (email ? String(email.split('@')[0]).replace(/[^a-zA-Z0-9]/g, '').slice(0, 30) : generatedName) ||
        generatedName;
      const db = getDatabase();

      if (!email && !phone?.startsWith('+98')) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: i18nService.t('auth.email_or_iran_phone_required', getRequestLocale(req)) });
        return;
      }

      await db.query('DELETE FROM pending_registrations WHERE otp_expires_at < NOW()');

      const existingUser = await db.query(
        'SELECT id FROM users WHERE deleted_at IS NULL AND (LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2) OR phone = $3)',
        [email || null, username.toLowerCase(), phone || null]
      );

      if (existingUser.rows.length > 0) {
        res.status(409).json({
          error: 'USER_EXISTS',
          message: i18nService.t('auth.user_exists', getRequestLocale(req))
        });
        return;
      }

      const { hash, salt } = passwordService.hashPassword(password || Math.random().toString(36).slice(-10));
      const code = generateNumericCode(6);
      const initialCodeHash = hashCode(code, email || phone || undefined);
      const emailCode = email ? code : null;
      const smsCode = phone?.startsWith('+98') ? code : null;
      const locale = resolveNewUserLocale(body.locale, phone, email, body.detectedLocale);
      const pending = await db.query(
        'SELECT id, otp_last_sent_at FROM pending_registrations WHERE ($1::text IS NOT NULL AND LOWER(email) = LOWER($1)) OR ($2::text IS NOT NULL AND phone = $2) LIMIT 1',
        [email, phone]
      );
      if (pending.rows.length) {
        const lastSentAt = pending.rows[0].otp_last_sent_at ? new Date(pending.rows[0].otp_last_sent_at).getTime() : 0;
        const resendWaitMs = 60_000 - (Date.now() - lastSentAt);
      if (resendWaitMs > 0) {
        res.status(429).json({ error: 'OTP_RESEND_TOO_SOON', message: i18nService.t('auth.otp_resend_too_soon', getRequestLocale(req)), retryAfterSeconds: Math.ceil(resendWaitMs / 1000) });
        return;
      }
        await db.query(
          'UPDATE pending_registrations SET email = $1, phone = $2, username = $3, password_hash = $4, password_salt = $5, name = $6, type = $7, locale = $8, otp_expires_at = $9, otp_attempts = 0, otp_last_sent_at = NULL, sms_resend_count = 0, updated_at = NOW() WHERE id = $10',
          [email, phone, username, hash, salt, name, type, locale, ttlFromNow(10), pending.rows[0].id]
        );
      } else {
        await db.query(
          'INSERT INTO pending_registrations (email, phone, username, password_hash, password_salt, name, type, locale, otp_code_hash, otp_expires_at, otp_last_sent_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL)',
          [email, phone, username, hash, salt, name, type, locale, initialCodeHash, ttlFromNow(10)]
        );
      }

      // Send OTP (same logic as otpRequest with initial=true)
      const hasEmail = Boolean(email);
      const hasIranPhone = Boolean(phone?.startsWith('+98'));
      const isNonIranianPhone = Boolean(phone && !phone.startsWith('+98'));

      let sendPhone: boolean;
      let sendEmailCode: boolean;
      if (isNonIranianPhone) {
        sendPhone = false;
        sendEmailCode = hasEmail;
      } else {
        sendPhone = hasIranPhone;
        sendEmailCode = hasEmail || !hasIranPhone;
      }
      if (sendPhone && !phone?.startsWith('+98')) {
        res.status(400).json({ error: 'SMS_NOT_AVAILABLE', message: i18nService.t('auth.sms_not_available', locale) });
        return;
      }
      if (sendEmailCode && !email) {
        res.status(400).json({ error: 'EMAIL_NOT_AVAILABLE', message: i18nService.t('auth.email_not_available', locale) });
        return;
      }
      const finalEmailCode = sendEmailCode ? emailCode : null;
      const finalSmsCode = sendPhone ? smsCode : null;
      const primaryCode = finalEmailCode || finalSmsCode || code;
      const primarySalt = finalEmailCode ? (email || undefined) : (phone || email || undefined);
      const finalCodeHash = hashCode(primaryCode, primarySalt);
      const finalSmsCodeHash = finalSmsCode && phone ? hashCode(finalSmsCode, phone) : null;
      const expiresAt = ttlFromNow(10);

      await db.query(
        'UPDATE pending_registrations SET otp_code_hash = $1, sms_otp_code_hash = $2, otp_expires_at = $3, otp_attempts = 0, otp_last_sent_at = NOW(), updated_at = NOW() WHERE (email IS NOT NULL AND LOWER(email) = LOWER($4)) OR phone = $4',
        [finalCodeHash, finalSmsCodeHash, expiresAt, email || phone]
      );

      const reqLocale = locale;
      let smsDeliveryFailed = false;
      let emailDeliveryFailed = false;
      if (sendEmailCode && finalEmailCode) {
        try {
          await sendEmail(email!, reqLocale === 'fa' ? 'کد تأیید ثبت‌نام' : 'Your registration verification code', reqLocale === 'fa' ? '<p>کد تأیید ثبت‌نام شما در ایوان: <b>' + finalEmailCode + '</b></p>' : '<p>Your A1 registration verification code: <b>' + finalEmailCode + '</b></p>', reqLocale);
        } catch (error) {
          emailDeliveryFailed = true;
          console.error('[register] Verification email delivery failed:', error);
        }
      }
      if (sendPhone && finalSmsCode) {
        const loginUrl = `${process.env.FRONTEND_URL || ''}/login`;
        const smsText = reqLocale === 'fa'
          ? `کد تأیید ثبت‌نام شما در ایوان: ${finalSmsCode}\nلینک ورود: ${loginUrl}`
          : `Your A1 registration verification code: ${finalSmsCode}\nLogin: ${loginUrl}`;
        try {
          await sendSms(phone!, smsText, { appendWebsiteUrl: false, templateKey: 'auth_otp_sms', locale: reqLocale });
        } catch (error) {
          smsDeliveryFailed = true;
          console.error('[register] SMS delivery failed:', error);
        }
      }

      res.json({ ok: true, username, delivery: { email: sendEmailCode && !emailDeliveryFailed, phone: sendPhone && !smsDeliveryFailed }, smsDeliveryFailed, emailDeliveryFailed });
    } catch (error) {
      next(error);
    }
  }

  async changePendingEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, newEmail, password, locale: requestedLocale } = req.body || {};
      const db = getDatabase();
      let result = await db.query(
        "SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND status = 'pending_verification' AND deleted_at IS NULL LIMIT 1",
        [String(email || '').trim()]
      );
      let isPendingRegistration = false;
      if (!result.rows[0]) {
        result = await db.query('SELECT * FROM pending_registrations WHERE LOWER(email) = LOWER($1) LIMIT 1', [String(email || '').trim()]);
        isPendingRegistration = result.rows.length > 0;
      }
      const user = result.rows[0];
      if (!user || !this.verifyPassword(password, user)) {
        res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Could not update the email for this registration' });
        return;
      }
      const duplicate = await db.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL AND id <> $2 UNION ALL SELECT id FROM pending_registrations WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1',
        [String(newEmail).trim(), user.id]
      );
      if (duplicate.rows.length) {
        res.status(409).json({ error: 'USER_EXISTS', message: 'This email is already in use' });
        return;
      }
      const normalizedEmail = String(newEmail).trim().toLowerCase();
      const code = generateNumericCode(6);
      const codeHash = hashCode(code, normalizedEmail);
      if (isPendingRegistration) {
        await db.query(
          'UPDATE pending_registrations SET email = $1, otp_code_hash = $2, otp_expires_at = $3, otp_attempts = 0, otp_last_sent_at = NOW(), updated_at = NOW() WHERE id = $4',
          [normalizedEmail, codeHash, ttlFromNow(10), user.id]
        );
      } else {
        await db.query(
          'UPDATE users SET email = $1, email_verified = false, otp_code_hash = $2, sms_otp_code_hash = NULL, otp_expires_at = $3, otp_attempts = 0, otp_last_sent_at = NOW() WHERE id = $4',
          [normalizedEmail, codeHash, ttlFromNow(10), user.id]
        );
      }
      const locale = isIranianPhone(user.phone) ? 'fa' : requestedLocale === 'en' ? 'en' : 'fa';
      void sendEmail(normalizedEmail, locale === 'fa' ? 'کد تأیید ثبت‌نام' : 'Your registration verification code', locale === 'fa' ? '<p>کد تأیید ثبت‌نام شما در ایوان: <b>' + code + '</b></p>' : '<p>Your A1 registration verification code: <b>' + code + '</b></p>', locale)
        .catch((error) => console.error('[register] Updated email verification failed:', error));
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }

  async requestPendingEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phone: rawPhone, email: rawEmail, locale: requestedLocale } = req.body || {};
      const phone = normalizePhone(String(rawPhone || ''));
      const email = String(rawEmail || '').trim().toLowerCase();
      const db = getDatabase();
      const pendingResult = await db.query('SELECT * FROM pending_registrations WHERE phone = $1 LIMIT 1', [phone]);
      const pending = pendingResult.rows[0];
      if (!pending) {
        res.status(404).json({ error: 'PENDING_REGISTRATION_NOT_FOUND', message: 'Registration request not found or expired' });
        return;
      }
      const existing = await db.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL UNION ALL SELECT id FROM pending_registrations WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1',
        [email, pending.id]
      );
      if (existing.rows.length) {
        res.status(409).json({ error: 'USER_EXISTS', message: 'This email is already in use' });
        return;
      }
      await db.query(
        'UPDATE pending_registrations SET email = $1, otp_expires_at = $2, otp_attempts = 0, otp_last_sent_at = NOW(), updated_at = NOW() WHERE id = $3',
        [email, ttlFromNow(10), pending.id]
      );
      const locale = isIranianPhone(pending.phone) ? 'fa' : requestedLocale === 'en' ? 'en' : 'fa';
      try {
        await sendEmail(email, locale === 'fa' ? 'کد تأیید ثبت‌نام' : 'Your registration verification code', locale === 'fa' ? '<p>کد تأیید ثبت‌نام شما در ایوان است. لطفاً همان کد پیامکی دریافتی را وارد کنید.</p>' : '<p>Your A1 registration verification code. Please enter the same SMS code you received.</p>', locale);
      } catch (error) {
        console.error('[requestPendingEmail] Email delivery failed:', error);
      }
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user: userField, email, password, mfaToken }: LoginCredentials = req.body;
      // Accept legacy { user } (email/username/phone) or { email }
      const rawIdentifier = String(userField || email || '').trim();
      const identifier = isPhoneLike(rawIdentifier) ? normalizePhone(rawIdentifier) || rawIdentifier : rawIdentifier;
      const db = getDatabase();

      if (!identifier || !password) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          errors: [{ field: 'user', message: 'Email, username or phone is required' }]
        });
        return;
      }

      let user: any | null = null;

      const result = await db.query(
        `SELECT * FROM users
         WHERE status IN ('active', 'pending_verification')
           AND (
             LOWER(email) = LOWER($1)
             OR LOWER(username) = LOWER($1)
             OR phone = $1
           )
         LIMIT 1`,
        [identifier]
      );

      if (result.rows.length > 0) {
        user = result.rows[0];
      }

      if (!user) {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password'
        });
        return;
      }

      const isValidPassword = this.verifyPassword(password, user);
      if (!isValidPassword) {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password'
        });
        return;
      }

      if (user.status === 'pending_verification') {
        const locale = getRequestLocale(req);
        res.status(403).json({
          error: 'EMAIL_NOT_VERIFIED',
          message: locale === 'fa' ? 'ابتدا ایمیل خود را تأیید کنید.' : 'Please verify your email before signing in.'
        });
        return;
      }

            // Check MFA if enabled
      if (user.two_factor_enabled) {
        if (!mfaToken) {
          res.status(200).json({
            requiresMFA: true,
            message: 'MFA token required'
          });
          return;
        }

        const isValidMFA = await this.mfaService.verifyToken(user.id, mfaToken);
        if (!isValidMFA) {
          res.status(401).json({
            error: 'INVALID_MFA_TOKEN',
            message: 'Invalid MFA token'
          });
          return;
        }
      }

      // Generate tokens
      const { accessToken, refreshToken } = jwtService.generateTokenPair({
        userId: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      });

      // Create session
      const tokenHash = this.hashToken(accessToken);
      const refreshTokenHash = this.hashToken(refreshToken);

      try {
        await this.sessionService.createSession({
          userId: user.id,
          tokenHash,
          refreshTokenHash,
          userAgent: req.get('user-agent'),
          ipAddress: req.ip
        });

        await db.query(
          'UPDATE users SET last_login_at = NOW() WHERE id = $1',
          [user.id]
        );
      } catch (sessionError) {
        next(sessionError);
        return;
      }

      await this.markGuestSessionConverted(req, user.id);

      const userPayload = {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        role: user.role,
        type: user.type,
        two_factor_enabled: user.two_factor_enabled,
        email_verified: user.email_verified,
        status: user.status,
        created_at: user.created_at,
        updated_at: user.updated_at
      };

      res.json({
        user: userPayload,
        // Frontend (Login.js) expects `token`
        token: accessToken,
        access_token: accessToken,
        refresh_token: refreshToken,
        accessToken,
        refreshToken,
        expiresIn: 15 * 60,
        forcePasswordReset: !!user.force_password_reset
      });
    } catch (error) {
      next(error);
    }
  }

  async otpRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, initial } = req.body || {};
      const db = getDatabase();
      const identifier = String(user || '').trim();
      const normalizedIdentifier = isPhoneLike(identifier) ? normalizePhone(identifier) || identifier : identifier;
      const existing = await db.query(
        'SELECT * FROM users WHERE (LOWER(email) = LOWER($1) OR phone = $1 OR LOWER(username) = LOWER($1)) AND deleted_at IS NULL LIMIT 1',
        [normalizedIdentifier]
      );
      const pendingResult = existing.rows.length ? { rows: [] } : await db.query(
        'SELECT * FROM pending_registrations WHERE (email IS NOT NULL AND LOWER(email) = LOWER($1)) OR phone = $1 OR LOWER(username) = LOWER($1) LIMIT 1',
        [normalizedIdentifier]
      );
      const isPendingRegistration = pendingResult.rows.length > 0;
      const userRecord = isPendingRegistration ? pendingResult.rows[0] : existing.rows[0];
      if (!userRecord) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      const isPhoneChannel = Boolean(userRecord.phone && normalizedIdentifier === userRecord.phone);
      const lastSentAt = userRecord.otp_last_sent_at ? new Date(userRecord.otp_last_sent_at).getTime() : 0;
      const resendWaitMs = lastSentAt ? 60_000 - (Date.now() - lastSentAt) : 0;
      if (resendWaitMs > 0) {
        res.status(429).json({ error: 'OTP_RESEND_TOO_SOON', message: i18nService.t('auth.otp_resend_too_soon', getRequestLocale(req)), retryAfterSeconds: Math.ceil(resendWaitMs / 1000) });
        return;
      }
      const hasEmail = Boolean(userRecord.email);
      const hasIranPhone = Boolean(userRecord.phone?.startsWith('+98'));
      const isNonIranianPhone = Boolean(userRecord.phone && !userRecord.phone.startsWith('+98'));
      const sendBoth = Boolean(hasEmail && hasIranPhone);

      let sendPhone: boolean;
      let sendEmailCode: boolean;
      if (isNonIranianPhone) {
        // Non-Iranian phones cannot receive SMS; use email only
        sendPhone = false;
        sendEmailCode = Boolean(hasEmail);
      } else if (initial) {
        sendPhone = isPhoneChannel || sendBoth;
        sendEmailCode = !isPhoneChannel || sendBoth;
      } else {
        // Resend: when both email and phone exist, send to both channels
        sendPhone = isPhoneChannel || sendBoth;
        sendEmailCode = !isPhoneChannel || sendBoth;
      }
      if (sendPhone && !userRecord.phone?.startsWith('+98')) {
        res.status(400).json({ error: 'SMS_NOT_AVAILABLE', message: 'SMS verification is only available for Iranian numbers' });
        return;
      }
      if (sendEmailCode && !userRecord.email) {
        res.status(400).json({ error: 'EMAIL_NOT_AVAILABLE', message: 'No email address is available for verification' });
        return;
      }
      const code = generateNumericCode(6);
      const emailCode = sendEmailCode ? code : null;
      const smsCode = sendPhone ? code : null;
      const primaryCode = code;
      const primarySalt = emailCode ? userRecord.email : userRecord.phone || userRecord.email || userRecord.id;
      const codeHash = hashCode(primaryCode, primarySalt);
      const smsCodeHash = smsCode && userRecord.phone ? hashCode(smsCode, userRecord.phone) : null;
      const expiresAt = ttlFromNow(10);
      if (isPendingRegistration) {
        await db.query(
          'UPDATE pending_registrations SET otp_code_hash = $1, sms_otp_code_hash = $2, otp_expires_at = $3, otp_attempts = 0, otp_last_sent_at = NOW(), sms_resend_count = sms_resend_count + CASE WHEN $4 AND NOT $5 THEN 1 ELSE 0 END, updated_at = NOW() WHERE id = $6',
          [codeHash, smsCodeHash, expiresAt, isPhoneChannel, Boolean(initial), userRecord.id]
        );
      } else {
        await db.query(
          'UPDATE users SET otp_code_hash = $1, sms_otp_code_hash = $2, otp_expires_at = $3, otp_attempts = 0, otp_last_sent_at = NOW() WHERE id = $4',
          [codeHash, smsCodeHash, expiresAt, userRecord.id]
        );
      }
      const locale = isIranianPhone(userRecord.phone) ? 'fa' : req.body?.locale === 'en' ? 'en' : 'fa';
      let smsDeliveryFailed = false;
      let emailDeliveryFailed = false;
      if (sendEmailCode && emailCode) {
        try {
          await sendEmail(userRecord.email, locale === 'fa' ? 'کد تأیید ثبت‌نام' : 'Your registration verification code', locale === 'fa' ? '<p>کد تأیید ثبت‌نام شما در ایوان: <b>' + emailCode + '</b></p>' : '<p>Your A1 registration verification code: <b>' + emailCode + '</b></p>', locale);
        } catch (error) {
          emailDeliveryFailed = true;
          console.error('[otp] Verification email delivery failed:', error);
        }
      }
      if (sendPhone && smsCode) {
        const loginUrl = `${process.env.FRONTEND_URL || ''}/login`;
        const smsText = locale === 'fa'
          ? `کد تأیید ثبت‌نام شما در ایوان: ${smsCode}\nلینک ورود: ${loginUrl}`
          : `Your A1 registration verification code: ${smsCode}\nLogin: ${loginUrl}`;
        try {
          await sendSms(userRecord.phone, smsText, { appendWebsiteUrl: false, templateKey: 'auth_otp_sms', locale });
        } catch (error) {
          smsDeliveryFailed = true;
          console.error('[otp] SMS resend failed:', error);
        }
      }
      res.json({
        ok: true,
        delivery: { email: sendEmailCode && !emailDeliveryFailed, phone: sendPhone && !smsDeliveryFailed },
        requestEmailFallback: isPendingRegistration && isPhoneChannel && !userRecord.email && userRecord.sms_resend_count + (initial ? 0 : 1) >= 2,
        smsDeliveryFailed,
        emailDeliveryFailed
      });
    } catch (error) {
      next(error);
    }
  }

  async otpVerify(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, code } = req.body || {};
      const db = getDatabase();
      const identifier = String(user || '').trim();
      const normalizedIdentifier = isPhoneLike(identifier) ? normalizePhone(identifier) || identifier : identifier;
      const result = await db.query(
        'SELECT * FROM users WHERE (LOWER(email) = LOWER($1) OR phone = $1 OR LOWER(username) = LOWER($1)) AND deleted_at IS NULL LIMIT 1',
        [normalizedIdentifier]
      );
      const pendingResult = result.rows.length ? { rows: [] } : await db.query(
        'SELECT * FROM pending_registrations WHERE (email IS NOT NULL AND LOWER(email) = LOWER($1)) OR phone = $1 OR LOWER(username) = LOWER($1) LIMIT 1',
        [normalizedIdentifier]
      );
      const isPendingRegistration = pendingResult.rows.length > 0;
      if (result.rows.length === 0 && !isPendingRegistration) {
        res.status(400).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      const userRecord = isPendingRegistration ? pendingResult.rows[0] : result.rows[0];
      if (!userRecord.otp_code_hash || !userRecord.otp_expires_at) {
        res.status(400).json({ error: 'OTP_NOT_REQUESTED', message: 'OTP not requested' });
        return;
      }
      if (isExpired(userRecord.otp_expires_at)) {
        res.status(400).json({ error: 'OTP_EXPIRED', message: 'OTP expired' });
        return;
      }
      if ((userRecord.otp_attempts || 0) >= 5) {
        res.status(429).json({ error: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' });
        return;
      }
      const emailCodeHash = userRecord.otp_code_hash;
      const smsCodeHash = userRecord.sms_otp_code_hash;
      const emailSalt = userRecord.email || userRecord.phone || userRecord.id;
      const phoneSalt = userRecord.phone;
      const isPhoneChannel = Boolean(userRecord.phone && normalizedIdentifier === userRecord.phone);
      const enteredCode = String(code || '');
      const emailMatch = Boolean(emailCodeHash && emailCodeHash === hashCode(enteredCode, emailSalt));
      const smsMatch = Boolean(smsCodeHash && phoneSalt && smsCodeHash === hashCode(enteredCode, phoneSalt));

      const match = emailMatch || smsMatch;
      const verifiedViaPhone = emailMatch && smsMatch ? isPhoneChannel : smsMatch;
      const newAttempts = (userRecord.otp_attempts || 0) + 1;
      if (!match) {
        await db.query(
          isPendingRegistration
            ? 'UPDATE pending_registrations SET otp_attempts = $1, updated_at = NOW() WHERE id = $2'
            : 'UPDATE users SET otp_attempts = $1 WHERE id = $2',
          [newAttempts, userRecord.id]
        );
        res.status(401).json({ error: 'INVALID_CODE', message: 'Invalid code', attempts: newAttempts });
        return;
      }
      let verifiedUser = userRecord;
      if (isPendingRegistration) {
        const client = await db.connect();
        try {
          await client.query('BEGIN');
          const created = await client.query(
            `INSERT INTO users (email, username, password_hash, password_salt, name, type, role, status, phone, email_verified, phone_verified, locale)
             VALUES ($1, $2, $3, $4, $5, $6, 'user', 'active', $7, $8, $9, $10)
             RETURNING id, email, username, name, role, type, phone, locale`,
            [userRecord.email, userRecord.username, userRecord.password_hash, userRecord.password_salt, userRecord.name, userRecord.type, userRecord.phone, !verifiedViaPhone, verifiedViaPhone, resolveNewUserLocale(userRecord.locale, userRecord.phone, userRecord.email)]
          );
          verifiedUser = created.rows[0];
          if (userRecord.type === 'legal') {
            const organizationResult = await client.query(
              `INSERT INTO organizations (name, legal_name, email, phone, type) VALUES ($1, $1, $2, $3, 'company') RETURNING id`,
              [userRecord.name, userRecord.email, userRecord.phone]
            );
            const organizationId = organizationResult.rows[0].id;
            await client.query('UPDATE users SET organization_id = $1, is_legal_representative = true WHERE id = $2', [organizationId, verifiedUser.id]);
            await client.query("INSERT INTO legal_users (user_id, organization_id, role, is_primary) VALUES ($1, $2, 'representative', true)", [verifiedUser.id, organizationId]);
          }
          await client.query('DELETE FROM pending_registrations WHERE id = $1', [userRecord.id]);
          await client.query('COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {
          client.release();
        }
      } else {
        await db.query(
          `UPDATE users SET otp_code_hash = NULL, sms_otp_code_hash = NULL, otp_expires_at = NULL, otp_attempts = 0, email_verified = CASE WHEN $2 THEN email_verified ELSE true END, phone_verified = CASE WHEN $2 THEN true ELSE phone_verified END, status = 'active' WHERE id = $1`,
          [userRecord.id, verifiedViaPhone]
        );
      }
      const locale = isIranianPhone(verifiedUser.phone || userRecord.phone)
        ? 'fa'
        : verifiedUser.locale === 'en' ? 'en' : verifiedUser.locale === 'fa' ? 'fa' : getRequestLocale(req);

      // Generate tokens (same as login)
      const { accessToken, refreshToken } = jwtService.generateTokenPair({
        userId: verifiedUser.id,
        email: verifiedUser.email,
        username: verifiedUser.username,
        role: verifiedUser.role
      });

      // Create session
      const tokenHash = this.hashToken(accessToken);
      const refreshTokenHash = this.hashToken(refreshToken);
      await this.sessionService.createSession({
        userId: verifiedUser.id,
        tokenHash,
        refreshTokenHash,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip
      });

      await db.query(
        'UPDATE users SET last_login_at = NOW() WHERE id = $1',
        [verifiedUser.id]
      );

      await this.markGuestSessionConverted(req, verifiedUser.id);

      const userPayload = {
        id: verifiedUser.id,
        email: verifiedUser.email,
        username: verifiedUser.username,
        name: verifiedUser.name,
        role: verifiedUser.role,
        type: verifiedUser.type,
        two_factor_enabled: false,
        email_verified: !verifiedViaPhone,
        phone_verified: verifiedViaPhone,
        status: 'active',
        created_at: verifiedUser.created_at,
        updated_at: verifiedUser.updated_at
      };

      res.json({
        ok: true,
        user: userPayload,
        token: accessToken,
        access_token: accessToken,
        refresh_token: refreshToken,
        accessToken,
        refreshToken,
        expiresIn: 15 * 60,
        forcePasswordReset: false
      });
      if (verifiedUser.email) {
        const welcomeText = i18nService.t('welcome_email_account_created', locale as any, { email: verifiedUser.email, username: verifiedUser.username });
        void sendEmail(verifiedUser.email, locale === 'fa' ? 'به ایوان خوش آمدید' : 'Welcome to A1', '<p>' + welcomeText.replace(/\n/g, '<br>') + '</p>', locale)
          .catch((error) => console.error('[otp] Welcome email failed:', error));
      }
      if (verifiedUser.phone && (await isSmsEnabledForUser(verifiedUser.id, 'system'))) {
        const welcomeText = i18nService.t('welcome_sms_account_created', locale as 'fa' | 'en', { phone: verifiedUser.phone, username: verifiedUser.username });
        const loginUrl = `${process.env.FRONTEND_URL || ''}/login`;
        const loginLabel = locale === 'fa' ? 'لینک ورود' : 'Login';
        void sendSms(verifiedUser.phone, `${welcomeText}\n${loginLabel}: ${loginUrl}`, { templateKey: 'welcome_sms_account_created', locale: locale as 'fa' | 'en' })
          .catch((error) => console.error('[otp] Welcome SMS failed:', error));
      }
    } catch (error) {
      next(error);
    }
  }

  async refreshToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.body.refreshToken || req.body.refresh_token;

      if (!refreshToken) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Refresh token is required'
        });
        return;
      }

      // Verify refresh token
      const payload = jwtService.verifyToken(refreshToken);
      if (payload.type !== 'refresh') {
        res.status(401).json({
          error: 'INVALID_TOKEN',
          message: 'Invalid refresh token'
        });
        return;
      }

      // Check if session exists
      const refreshTokenHash = this.hashToken(refreshToken);
      const session = await this.sessionService.getSessionByRefreshTokenHash(refreshTokenHash);

      if (!session) {
        res.status(401).json({
          error: 'INVALID_SESSION',
          message: 'Session not found or expired'
        });
        return;
      }

      // Get user
      const db = getDatabase();
      const result = await db.query(
        'SELECT * FROM users WHERE id = $1 AND status = $2',
        [payload.userId, 'active']
      );

      if (result.rows.length === 0) {
        res.status(401).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      const user = result.rows[0];

      // Generate new tokens
      const { accessToken, refreshToken: newRefreshToken } = jwtService.generateTokenPair({
        userId: user.id,
        email: user.email,
        username: user.username,
        role: user.role
      });

      // Update session
      const newTokenHash = this.hashToken(accessToken);
      const newRefreshTokenHash = this.hashToken(newRefreshToken);
      
      await this.sessionService.revokeSession(session.id, 'token_refresh');
      await this.sessionService.createSession({
        userId: user.id,
        tokenHash: newTokenHash,
        refreshTokenHash: newRefreshTokenHash,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip
      });

      res.json({
        access_token: accessToken,
        refresh_token: newRefreshToken,
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn: 15 * 60
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        res.status(400).json({
          error: 'MISSING_TOKEN',
          message: 'Authorization header required'
        });
        return;
      }

      const token = authHeader.replace('Bearer ', '');
      const tokenHash = this.hashToken(token);

      // Revoke session
      const session = await this.sessionService.getSessionByTokenHash(tokenHash);
      if (session) {
        await this.sessionService.revokeSession(session.id, 'user_logout');
      }

      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated'
        });
        return;
      }

      const db = getDatabase();
      const result = await db.query(
        `SELECT * FROM users WHERE id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        res.status(404).json({
          error: 'USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      const user = result.rows[0];
      const { password_hash: _password_hash, password_salt: _password_salt, two_factor_secret: _two_factor_secret, backup_codes: _backup_codes, ...rest } = user;
      const enriched = await this.enrichUserWithPrivacy(rest);
      res.json(this.flattenUserMetadata(enriched));
    } catch (error) {
      next(error);
    }
  }

  async setupMFA(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated'
        });
        return;
      }

      const secret = await this.mfaService.generateSecret(userId);
      const qrCode = await this.mfaService.generateQRCode(secret);
      const backupCodes = await this.mfaService.getBackupCodes(userId);

      res.json({
        secret: secret.base32,
        qrCode,
        backupCodes
      });
    } catch (error) {
      next(error);
    }
  }

  async enableMFA(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { token } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated'
        });
        return;
      }

      await this.mfaService.enableMFA(userId, token);

      res.json({ message: 'MFA enabled successfully' });
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_TOKEN') {
        res.status(400).json({
          error: 'INVALID_TOKEN',
          message: 'Invalid MFA token'
        });
        return;
      }
      next(error);
    }
  }

  async disableMFA(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { token } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated'
        });
        return;
      }

      await this.mfaService.disableMFA(userId, token);

      res.json({ message: 'MFA disabled successfully' });
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_TOKEN') {
        res.status(400).json({
          error: 'INVALID_TOKEN',
          message: 'Invalid MFA token'
        });
        return;
      }
      next(error);
    }
  }

  async verifyMFA(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { token } = req.body;

      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User not authenticated'
        });
        return;
      }

      const result = await this.mfaService.verifyMFA(userId, token);
      res.json(result);
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_TOKEN') {
        res.status(400).json({
          error: 'INVALID_TOKEN',
          message: 'Invalid MFA token'
        });
        return;
      }
      next(error);
    }
  }

  private verifyPassword(password: string, user: any): boolean {
    if (user?.password_hash && user?.password_salt) {
      return passwordService.verifyPassword(password, user.password_hash, user.password_salt);
    }

    return user?.password === password;
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, phone, locale: requestedLocale }: { email?: string; phone?: string; locale?: string } = req.body || {};
      const requestedResetLocale = requestedLocale === 'en' ? 'en' : 'fa';
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const normalizedPhone = normalizePhone(phone);

      if (!normalizedEmail && !normalizedPhone) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Email or phone is required' });
        return;
      }

      const db = getDatabase();
      const result = await db.query(
        'SELECT id, email, phone FROM users WHERE (LOWER(email) = LOWER($1) OR phone = $2) AND deleted_at IS NULL LIMIT 1',
        [normalizedEmail || null, normalizedPhone]
      );

      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const tokenHash = crypto.createHash('sha256').update(otp).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      if (result.rows.length > 0) {
        await db.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [result.rows[0].id]);
        await db.query(
          'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
          [result.rows[0].id, tokenHash, expiresAt]
        );

        const user = result.rows[0];
        const resetLocale = isIranianPhone(user.phone) ? 'fa' : requestedResetLocale;
        if (user.email) {
          try {
            await sendEmail(user.email, resetLocale === 'fa' ? 'کد بازیابی رمز عبور' : 'Your password reset code', resetLocale === 'fa' ? `<p>کد بازیابی رمز عبور شما: <b>${otp}</b> (۱۵ دقیقه اعتبار)</p>` : `<p>Your password reset code: <b>${otp}</b> (valid 15 mins)</p>`, resetLocale);
          } catch (error) {
            console.error('[forgotPassword] Reset email delivery failed:', error);
          }
        }
        if (user.phone && (await isSmsEnabledForUser(user.id, 'system'))) {
          try {
            const resetUrl = `${process.env.FRONTEND_URL || ''}/reset-password`;
            const smsText = resetLocale === 'fa'
              ? `کد بازیابی رمز عبور: ${otp} (معتبر ۱۵ دقیقه)\nلینک بازیابی: ${resetUrl}`
              : `Password reset code: ${otp} (valid for 15 minutes)\nReset link: ${resetUrl}`;
            await sendSms(user.phone, smsText, { templateKey: 'password_reset_sms', locale: resetLocale });
          } catch (error) {
            console.error('[forgotPassword] Reset SMS delivery failed:', error);
          }
        }
      }

      res.json({ message: 'If an account exists, a reset OTP has been sent' });
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token, password }: { token?: string; password?: string } = req.body || {};
      if (!token || !password) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Token and password are required' });
        return;
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const db = getDatabase();
      const record = await db.query('SELECT * FROM password_reset_tokens WHERE token_hash = $1 LIMIT 1', [tokenHash]);

      if (record.rows.length === 0) {
        res.status(400).json({ error: 'INVALID_TOKEN', message: 'Invalid or expired reset token' });
        return;
      }

      const row = record.rows[0];
      if (new Date(row.expires_at) < new Date()) {
        res.status(400).json({ error: 'TOKEN_EXPIRED', message: 'Reset token has expired' });
        return;
      }

      const { hash, salt } = passwordService.hashPassword(password);
      await db.query(
        'UPDATE users SET password_hash = $1, password_salt = $2, force_password_reset = false WHERE id = $3',
        [hash, salt, row.user_id]
      );
      await db.query('DELETE FROM password_reset_tokens WHERE id = $1', [row.id]);

      res.json({ message: 'Password reset successfully' });
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { currentPassword, newPassword }: { currentPassword?: string; newPassword?: string } = req.body || {};
      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Current and new password are required' });
        return;
      }

      const db = getDatabase();
      const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
      const user = result.rows[0];
      if (!user) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }

      const isValid = this.verifyPassword(currentPassword, user);
      if (!isValid) {
        res.status(400).json({ error: 'INVALID_PASSWORD', message: 'Current password is incorrect' });
        return;
      }

      const { hash, salt } = passwordService.hashPassword(newPassword);
      await db.query(
        'UPDATE users SET password_hash = $1, password_salt = $2, force_password_reset = false WHERE id = $3',
        [hash, salt, userId]
      );

      res.json({ message: 'Password changed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async debugSearch(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Query parameter q is required' });
        return;
      }

      const db = getDatabase();
      const result = await db.query(
        `SELECT id, email, username, name, role, type, status FROM users WHERE deleted_at IS NULL AND (LOWER(email) LIKE LOWER($1) OR LOWER(username) LIKE LOWER($1) OR LOWER(name) LIKE LOWER($1)) LIMIT 50`,
        [`%${q}%`]
      );

      res.json({ data: result.rows });
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentUserId = req.user?.userId;
      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const userId = req.params.id || currentUserId;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';
      if (userId !== currentUserId && !isAdmin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You can only update your own profile' });
        return;
      }
      const updates: string[] = [];
      const params: any[] = [];
      let idx = 1;
      const body = req.body as any;
      const metadataFields: Record<string, any> = {};
      const processedFields = new Set<string>();

      if (body.firstName || body.lastName) {
        const firstName = String(body.firstName || '').trim();
        const lastName = String(body.lastName || '').trim();
        const fullName = [firstName, lastName].filter(Boolean).join(' ');
        updates.push(`name = $${idx}`);
        params.push(fullName);
        idx++;
        processedFields.add('name');
      }

      if (body.phone !== undefined) {
        updates.push(`phone = $${idx}`);
        params.push(normalizePhone(body.phone) || body.phone);
        idx++;
        processedFields.add('phone');
      }

      const directFieldMap: Record<string, string> = {
        name: 'name',
        email: 'email',
        bio: 'bio',
        address: 'address',
        socials: 'socials',
        location: 'location',
        education: 'education',
        courses: 'courses',
        certifications: 'certifications',
        licenses: 'licenses',
        hide_email: 'hide_email',
        hide_phone: 'hide_phone',
        hide_address: 'hide_address',
        hide_location: 'hide_location',
        avatar_url: 'avatar_url',
        avatar: 'avatar',
        avatar_thumb: 'avatar_thumb',
        username: 'username',
        phone: 'phone',
        legalName: 'legal_name',
        registrationNumber: 'registration_number',
        taxId: 'tax_id',
        nationalId: 'national_id',
        type: 'type',
        organizationId: 'org_id',
        isLegalRepresentative: 'is_legal_representative',
        legalRepresentativeId: 'legal_representative_id',
        displayName: 'display_name',
      };

      const jsonbFields = new Set(['socials', 'location', 'education', 'courses', 'certifications', 'licenses', 'bookmarks']);
      for (const [frontendField, dbField] of Object.entries(directFieldMap)) {
        if (processedFields.has(frontendField)) continue;
        if (dbField === 'avatar_url') {
          let avatarValue = (body as any).avatar || (body as any).avatar_url || (body as any).avatarUrl;
          if (avatarValue && !String(avatarValue).startsWith('/') && !/^https?:\/\//i.test(String(avatarValue))) {
            avatarValue = `/uploads/users/${userId}/${avatarValue}`;
          }
          if (avatarValue !== undefined) {
            updates.push(`avatar_url = $${idx}`);
            params.push(avatarValue);
            idx++;
            updates.push(`avatar = $${idx}`);
            params.push(avatarValue);
            idx++;
            processedFields.add('avatar_url');
            processedFields.add('avatar');
          }
          const avatarThumb = (body as any).avatar_thumb;
          if (avatarThumb !== undefined) {
            updates.push(`avatar_thumb = $${idx}`);
            params.push(avatarThumb);
            idx++;
            processedFields.add('avatar_thumb');
          }
        } else if (frontendField in body) {
          const value = (body as any)[frontendField];
          updates.push(`${dbField} = $${idx}`);
          params.push(jsonbFields.has(frontendField) ? JSON.stringify(value) : value);
          idx++;
        }
      }

      const extraFields = ['dateOfBirth','city','country','postalCode','gender','website','linkedIn','twitter','companyName'];
      for (const field of extraFields) {
        if (field in body && body[field] !== undefined && body[field] !== null) {
          metadataFields[field] = body[field];
        }
      }

      if (Object.keys(metadataFields).length > 0) {
        updates.push(`metadata = COALESCE(metadata, '{}'::jsonb) || $${idx}::jsonb`);
        params.push(JSON.stringify(metadataFields));
        idx++;
      }

      if (updates.length === 0) {
        res.json(this.flattenUserMetadata(await this.fetchUserById(userId)));
        return;
      }

      updates.push(`updated_at = NOW()`);
      params.push(userId);
      const db = getDatabase();
      const result = await db.query(
        `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`,
        params
      );
      const enriched = await this.enrichUserWithPrivacy(result.rows[0]);
      res.json(this.flattenUserMetadata(enriched));
    } catch (error) {
      next(error);
    }
  }

  async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.listUsers(req, res, next, false);
  }

  async getAdminUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    await this.listUsers(req, res, next, true);
  }

  private async listUsers(req: Request, res: Response, next: NextFunction, includePrivateProfiles: boolean): Promise<void> {
    try {
      const type = req.query.type as string | undefined;
      const role = req.query.role as string | undefined;
      const search = req.query.search as string | undefined;
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10) || 1);
      const size = Math.max(1, parseInt(req.query.size as string || '20', 10) || 20);

      const viewerId = (req as any).user?.userId || null;

      const conditions: string[] = ['deleted_at IS NULL'];
      const params: any[] = [];
      let idx = 1;
      if (type) { conditions.push(`type = $${idx}`); params.push(type); idx++; }
      if (role) { conditions.push(`role = $${idx}`); params.push(role); idx++; }
      if (search) {
        conditions.push(`(LOWER(email) LIKE LOWER($${idx}) OR LOWER(username) LIKE LOWER($${idx}) OR LOWER(name) LIKE LOWER($${idx}) OR LOWER(display_name) LIKE LOWER($${idx}))`);
        params.push(`%${search}%`);
        idx++;
      }

      if (!includePrivateProfiles) {
        const visibilityFilter = this.userVisibilityService.buildVisibilityFilter(viewerId, 'u', idx);
        conditions.push(visibilityFilter.condition);
        params.push(...visibilityFilter.params);
        if (visibilityFilter.params.length > 0) {
          idx++;
        }
      }

      const db = getDatabase();
      const countResult = await db.query(`SELECT COUNT(*) FROM users u WHERE ${conditions.join(' AND ')}`, params);
      const total = parseInt(countResult.rows[0].count, 10);
      const offset = (page - 1) * size;
      const profileVisibilityColumn = includePrivateProfiles ? ', u.profile_visibility' : '';
      const lastLoginColumn = includePrivateProfiles ? ', u.last_login_at' : '';
      const result = await db.query(
        `SELECT u.id, u.email, u.phone, u.username, u.name, u.display_name, u.role, u.type, u.status${profileVisibilityColumn}${lastLoginColumn}, u.avatar_url, u.bio, u.created_at, u.updated_at, u.force_password_reset,
                us.value as user_settings, ps.value as privacy_settings
         FROM users u
         LEFT JOIN settings us ON us.scope = 'user' AND us.user_id = u.id AND us.key = 'user_settings'
         LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = u.id AND ps.key = 'privacy_settings'
         WHERE ${conditions.join(' AND ')}
         ORDER BY u.created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        [...params, size, offset]
      );
      const users = result.rows.map((row: any) => {
        let privacy = { ...AuthController.DEFAULT_PRIVACY };
        if (row.user_settings?.privacy) {
          privacy = { ...privacy, ...row.user_settings.privacy };
        } else if (row.privacy_settings) {
          privacy = { ...privacy, ...row.privacy_settings };
        }
        return { ...row, privacy };
      });
      res.json({ data: users, pagination: { page, size, total, totalPages: Math.ceil(total / size) } });
    } catch (error) {
      next(error);
    }
  }

  async getPublicUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const viewerId = (req as any).user?.userId || null;
      const db = getDatabase();

      const visibilityFilter = this.userVisibilityService.buildVisibilityFilter(viewerId, 'u');

      const result = await db.query(
        `SELECT u.id, u.email, u.username, u.name, u.display_name, u.role, u.type, u.avatar_url, u.bio, u.created_at,
                us.value as user_settings, ps.value as privacy_settings
         FROM users u
         LEFT JOIN settings us ON us.scope = 'user' AND us.user_id = u.id AND us.key = 'user_settings'
         LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = u.id AND ps.key = 'privacy_settings'
         WHERE u.status = 'active' AND u.deleted_at IS NULL AND ${visibilityFilter.condition}
         ORDER BY u.created_at DESC
         LIMIT 100`,
        visibilityFilter.params
      );
      const users = result.rows.map((row: any) => {
        let privacy = { ...AuthController.DEFAULT_PRIVACY };
        if (row.user_settings?.privacy) {
          privacy = { ...privacy, ...row.user_settings.privacy };
        } else if (row.privacy_settings) {
          privacy = { ...privacy, ...row.privacy_settings };
        }
        return { ...row, privacy };
      });
      res.json({ data: users });
    } catch (error) {
      next(error);
    }
  }

  async searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const q = String(req.query.q || '').trim();
      const viewerId = (req as any).user?.userId || null;
      const db = getDatabase();

      const visibilityFilter = this.userVisibilityService.buildVisibilityFilter(viewerId, 'u', 2);

      const params = [`%${q}%`, ...visibilityFilter.params];
      const searchParamIdx = 1;

      const result = await db.query(
        `SELECT u.id, u.email, u.username, u.name, u.display_name, u.role, u.type, u.avatar_url, u.bio, u.created_at,
                us.value as user_settings, ps.value as privacy_settings
         FROM users u
         LEFT JOIN settings us ON us.scope = 'user' AND us.user_id = u.id AND us.key = 'user_settings'
         LEFT JOIN settings ps ON ps.scope = 'user' AND ps.user_id = u.id AND ps.key = 'privacy_settings'
         WHERE u.status = 'active' AND u.deleted_at IS NULL AND ${visibilityFilter.condition}
           AND (LOWER(u.email) LIKE LOWER($${searchParamIdx}) OR LOWER(u.username) LIKE LOWER($${searchParamIdx}) OR LOWER(u.name) LIKE LOWER($${searchParamIdx}) OR LOWER(u.display_name) LIKE LOWER($${searchParamIdx}))
         LIMIT 50`,
        params
      );
      const users = result.rows.map((row: any) => {
        let privacy = { ...AuthController.DEFAULT_PRIVACY };
        if (row.user_settings?.privacy) {
          privacy = { ...privacy, ...row.user_settings.privacy };
        } else if (row.privacy_settings) {
          privacy = { ...privacy, ...row.privacy_settings };
        }
        return { ...row, privacy };
      });
      res.json({ data: users });
    } catch (error) {
      next(error);
    }
  }

  async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const viewerId = req.user?.userId || null;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';
      const user = await this.fetchUserById(id);
      if (!user) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      if (!isAdmin) {
        const visibilityResult = await this.userVisibilityService.canViewUser(viewerId, user);
        if (!visibilityResult.canView) {
          res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
          return;
        }
      }
      res.json(user);
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const currentUserId = req.user?.userId;
      const isAdmin = String(req.user?.role || '').toLowerCase() === 'admin';
      if (!currentUserId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      if (currentUserId !== id && !isAdmin) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'You can only update your own profile' });
        return;
      }
      if (!isAdmin && ('role' in req.body || 'status' in req.body)) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Only admins can update user role or status' });
        return;
      }
      const updates: string[] = [];
      const params: any[] = [];
      let idx = 1;
      const allowed = ['name','username','email','phone','type','role','status','bio','address','socials','location','education','courses','certifications','licenses','hide_email','hide_phone','hide_address','hide_location','avatar_url'];
      const jsonbFields = new Set(['socials', 'location', 'education', 'courses', 'certifications', 'licenses']);
      for (const field of allowed) {
        if (field in req.body) {
          updates.push(`${field} = $${idx}`);
          params.push(jsonbFields.has(field) ? JSON.stringify((req.body as any)[field]) : (req.body as any)[field]);
          idx++;
        }
      }
      if (updates.length === 0 && !('linked_users' in req.body)) {
        res.json(await this.fetchUserById(id));
        return;
      }
      const db = getDatabase();
      if ('linked_users' in req.body) {
        const linkedUsers = (req.body as any).linked_users;
        if (!Array.isArray(linkedUsers)) {
          res.status(400).json({ error: 'VALIDATION_ERROR', message: 'linked_users must be an array' });
          return;
        }
        const sanitized = linkedUsers.map((u: any) => ({
          id: String(u.id || u.userId || ''),
           name: String(getUserDisplayName(u, '')),
          email: String(u.email || ''),
          role: String(u.role || ''),
          status: String(u.status || 'pending'),
          addedAt: u.addedAt || u.createdAt || new Date().toISOString(),
          updatedAt: u.updatedAt || new Date().toISOString()
        }));
        updates.push(`linked_users = $${idx}`);
        params.push(JSON.stringify(sanitized));
        idx++;
      }
      updates.push(`updated_at = NOW()`);
      params.push(id);
      const result = await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`, params);
      if (isAdmin && currentUserId !== id) {
        await this.auditLogService.log({
          actorUserId: currentUserId,
          action: 'admin.user.update',
          targetType: 'user',
          targetId: id,
          metadata: { fields: Object.keys(req.body || {}).filter((k) => allowed.includes(k) || k === 'linked_users') },
        });
      }
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const db = getDatabase();
      const result = await db.query('UPDATE users SET deleted_at = NOW(), status = $2 WHERE id = $1 RETURNING id', [id, 'deleted']);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      await this.cleanupUserNetworkData(id);
      await this.auditLogService.log({
        actorUserId: (req as any).user?.userId || (req as any).user?.id || null,
        action: 'admin.user.delete',
        targetType: 'user',
        targetId: id,
      });
      res.json({ message: 'User deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async createPlaceholderUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { username, email, phone, roleLabel, entityType, entityName, name }: { username?: string; email?: string; phone?: string; roleLabel?: string; entityType?: string; entityName?: string; name?: string } = req.body || {};
      
      if (!username && !email && !phone) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Username, email or phone is required' });
        return;
      }

      const db = getDatabase();
      const normalizedEmail = email ? String(email).trim().toLowerCase() : null;
      const usernameIsPhone = !phone && username && isPhoneLike(String(username));
      const normalizedPhone = normalizePhone(phone) || (usernameIsPhone ? normalizePhone(String(username)) : null);
      const baseUsername = username && !usernameIsPhone ? String(username).trim().toLowerCase() : (email ? String(email).trim().toLowerCase().split('@')[0] : (normalizedPhone || `user${Date.now().toString().slice(-6)}`));
      const normalizedUsername = username && !usernameIsPhone ? String(username).trim().toLowerCase() : null;
      const normalizedDisplayName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 100) : null;

      // Check if user already exists
      const existingUser = await db.query(
        'SELECT id, email, username, phone FROM users WHERE deleted_at IS NULL AND (LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2) OR phone = $3)',
        [normalizedEmail, baseUsername, normalizedPhone]
      );

      if (existingUser.rows.length > 0) {
        if (normalizedEmail && String(existingUser.rows[0].email || '').toLowerCase() === normalizedEmail) {
          res.status(409).json({ error: 'email_already_exists', message: 'Email already exists' });
        } else if (baseUsername && String(existingUser.rows[0].username || '').toLowerCase() === baseUsername) {
          res.status(409).json({ error: 'username_already_exists', message: 'Username already exists' });
        } else if (normalizedPhone && existingUser.rows[0].phone === normalizedPhone) {
          res.status(409).json({ error: 'phone_already_exists', message: 'Phone already exists' });
        } else {
          res.status(409).json({ error: 'USER_EXISTS', message: 'User already exists' });
        }
        return;
      }

      const actor = (req as any).user;
      const actorId = actor?.userId || (req.headers['x-user-id'] as string | undefined);
      const actorResult = await db.query(
        'SELECT display_name, name, username, email FROM users WHERE id = $1',
        [actorId]
      );

      // Create placeholder user without password
      const oneTimePassword = Math.random().toString(36).slice(-8);
       const { hash, salt } = passwordService.hashPassword(oneTimePassword);
      const result = await db.query(
`INSERT INTO users (email, username, password_hash, password_salt, name, type, role, status, phone, email_verified, force_password_reset, locale)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING id, email, username, name, role, type, status, created_at, updated_at, locale`,
        [
          normalizedEmail,
          normalizedUsername || baseUsername,
          hash,
          salt,
          usernameIsPhone
            ? normalizedPhone
            : (normalizedDisplayName || username || email?.split('@')[0] || normalizedPhone || 'Placeholder User'),
          'individual',
          'user',
          'active',
normalizedPhone,
           false,
           true,
           resolveNewUserLocale(undefined, normalizedPhone, normalizedEmail)
         ]
      );

const user = result.rows[0];
       const locale = user.locale === 'en' ? 'en' : 'fa';
       const isFa = locale === 'fa';
       const loginUrl = `${process.env.FRONTEND_URL || ''}/login`;
       const cleanLabel = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 80) : '');
       const escLabel = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
       const roleLabelText = cleanLabel(roleLabel);
       const roleFa = roleLabelText ? translateRoleLabel(roleLabelText, 'fa') : 'نقش';
       const roleEn = roleLabelText ? translateRoleLabel(roleLabelText, 'en') : 'role';
       const rawEntityType = cleanLabel(entityType);
       const entityTypeKey = ({
         project: 'project',
         'پروژه': 'project',
         activity: 'activity',
         'فعالیت': 'activity',
         resource: 'resource',
         'منبع': 'resource',
       } as Record<string, string>)[rawEntityType.toLowerCase()];
       const entityTypeFa = entityTypeKey ? i18nService.t(entityTypeKey, 'fa') : rawEntityType || 'انتیتی';
       const entityTypeEn = entityTypeKey ? i18nService.t(entityTypeKey, 'en') : rawEntityType || 'entity';
       const entityNameText = cleanLabel(entityName);
       const recipientName = cleanLabel(user.name) || normalizedUsername || baseUsername;
       const actorName = getUserDisplayName(actorResult.rows[0] || actor, i18nService.t('system', locale));
         if (normalizedPhone && (normalizedPhone.startsWith('+98') || normalizedPhone.startsWith('98'))) {
           const smsText = i18nService.t('notification.placeholder_assignment', locale, {
             recipientName,
             actorName,
             role: isFa ? roleFa : roleEn,
             entityType: isFa ? entityTypeFa : entityTypeEn,
             entityName: entityNameText,
             username: normalizedUsername || baseUsername,
             password: oneTimePassword,
             loginUrl,
           });
           void sendSms(normalizedPhone, smsText, { templateKey: 'admin_placeholder_assignment_sms', locale }).catch(console.error);
         }
       if (normalizedEmail) {
         const subject = isFa ? 'اختصاص نقش' : 'Role assignment';
          const html = isFa
            ? `<p>کاربر گرامی <b>${escLabel(recipientName)}</b>، شما توسط <b>${escLabel(actorName)}</b> به‌عنوان «${escLabel(roleFa)}» در ${escLabel(entityTypeFa)} «${escLabel(entityNameText)}» اختصاص داده شدید. نام کاربری: <b>${escLabel(normalizedUsername || baseUsername)}</b> | رمز یک‌بارمصرف: <b>${oneTimePassword}</b> (در اولین ورود باید تغییر دهید). لینک ورود: <a href="${loginUrl}">${loginUrl}</a></p>`
            : `<p>Dear <b>${escLabel(recipientName)}</b>, you have been assigned as “${escLabel(roleEn)}” in ${escLabel(entityTypeEn)} “${escLabel(entityNameText)}” by <b>${escLabel(actorName)}</b>. Username: <b>${escLabel(normalizedUsername || baseUsername)}</b> | One-time password: <b>${oneTimePassword}</b> (must change on first login). Login: <a href="${loginUrl}">${loginUrl}</a></p>`;
           void sendEmail(normalizedEmail, subject, html, isFa ? 'fa' : 'en').catch(console.error);
       }
       res.json({ user: { ...user, privacy: { ...AuthController.DEFAULT_PRIVACY } } });
    } catch (error) {
      next(error);
    }
  }

  async updateUserRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { role } = req.body as any;
      const allowed = ['user', 'admin'];
      if (!role || !allowed.includes(role)) {
        res.status(400).json({ error: 'INVALID_ROLE', message: 'Role must be user or admin' });
        return;
      }
      const db = getDatabase();
      const result = await db.query('UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email, username, name, role, type, status, created_at, updated_at', [role, id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      const enriched = await this.enrichUserWithPrivacy(result.rows[0]);
      await this.auditLogService.log({
        actorUserId: (req as any).user?.userId || (req as any).user?.id || null,
        action: 'admin.user.role.update',
        targetType: 'user',
        targetId: id,
        metadata: { role },
      });
      res.json(enriched);
    } catch (error) {
      next(error);
    }
  }

  async resetUserPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { newPassword } = req.body as any;
      if (!newPassword || String(newPassword).length < 6) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'New password must be at least 6 characters' });
        return;
      }
      const db = getDatabase();
      const result = await db.query('SELECT id FROM users WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      const { hash, salt } = passwordService.hashPassword(String(newPassword));
      await db.query(
        'UPDATE users SET password_hash = $1, password_salt = $2, password_changed_at = NOW(), force_password_reset = false WHERE id = $3',
        [hash, salt, id]
      );
      await this.auditLogService.log({
        actorUserId: (req as any).user?.userId || (req as any).user?.id || null,
        action: 'admin.user.password.reset',
        targetType: 'user',
        targetId: id,
      });
      res.json({ message: 'Password reset successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getLoginLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string || '20', 10)));
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      const sortBy = req.query.sortBy as string | undefined;
      const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : req.query.sortOrder === 'desc' ? 'desc' : undefined;

      const result = await this.sessionService.getAllSessions({
        page,
        limit,
        search,
        status,
        startDate,
        endDate,
        latestPerUser: true,
        sortBy,
        sortOrder,
      });

      res.json({
        data: result.sessions,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async revokeLoginLogSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'sessionId is required' });
        return;
      }

      const db = getDatabase();
      const result = await db.query(
        'SELECT id, user_id, revoked_at FROM sessions WHERE id = $1',
        [sessionId]
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'SESSION_NOT_FOUND', message: 'Session not found' });
        return;
      }
      if (result.rows[0].revoked_at) {
        res.json({ success: true, message: 'Session already revoked' });
        return;
      }

      await this.sessionService.revokeSession(sessionId, 'admin_revoke');

      const actorUserId = (req as any).user?.userId || (req as any).user?.id || null;
      await this.auditLogService.log({
        actorUserId,
        action: 'admin.session.revoke',
        targetType: 'session',
        targetId: sessionId,
        metadata: { targetUserId: result.rows[0].user_id, reason: 'admin_revoke' },
      });

      res.json({ success: true, message: 'Session revoked successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string || '20', 10)));
      const search = req.query.search as string | undefined;
      const action = req.query.action as string | undefined;
      const targetType = req.query.targetType as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;

      const result = await this.auditLogService.list({ page, limit, search, action, targetType, startDate, endDate });
      res.json({
        data: result.logs,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getGuestSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string || '20', 10)));
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      const sortBy = req.query.sortBy as string | undefined;
      const sortOrder = req.query.sortOrder === 'asc' ? 'asc' : req.query.sortOrder === 'desc' ? 'desc' : undefined;

      const result = await this.guestSessionService.getAllSessions({
        page,
        limit,
        search,
        status,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      });

      res.json({
        data: result.sessions,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, name, username, role, phone } = req.body || {};
      const normalizedEmail = email ? String(email).trim().toLowerCase() : null;
      const normalizedPhone = normalizePhone(phone);
      const normalizedUsername = username ? String(username).trim().toLowerCase() : (normalizedEmail ? normalizedEmail.split('@')[0] : (normalizedPhone || `user${Date.now().toString().slice(-6)}`));
      const fullName = String(name || '').trim() || normalizedEmail?.split('@')[0] || normalizedPhone || `User ${Date.now().toString().slice(-6)}`;
      const normalizedRole = ['user', 'admin'].includes(String(role || '')) ? role : 'user';

      if (!normalizedEmail && !normalizedPhone) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Email or phone number is required' });
        return;
      }

      if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid email format' });
        return;
      }

      const db = getDatabase();
      const existingUser = await db.query(
        'SELECT id FROM users WHERE deleted_at IS NULL AND (LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($2) OR phone = $3)',
        [normalizedEmail || null, normalizedUsername, normalizedPhone || null]
      );

      if (existingUser.rows.length > 0) {
        res.status(409).json({ error: 'USER_EXISTS', message: 'User with this email, phone number, or username already exists' });
        return;
      }

      const { hash, salt } = passwordService.hashPassword(password || Math.random().toString(36).slice(-10));

      const result = await db.query(
        `INSERT INTO users (email, phone, username, password_hash, password_salt, name, type, role, status, email_verified, locale)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, email, phone, username, name, role, type, status, created_at, updated_at, locale`,
        [normalizedEmail || null, normalizedPhone || null, normalizedUsername, hash, salt, fullName, 'individual', normalizedRole, 'active', true, resolveNewUserLocale(undefined, normalizedPhone, normalizedEmail)]
      );

      const newUser = result.rows[0];
      const actor = (req as any).user;
      const newUserLocale = newUser.locale === 'en' ? 'en' : 'fa';
      const loginUrl = `${process.env.FRONTEND_URL || ''}/login`;
      const actorResult = await db.query(
        'SELECT display_name, name, username, email FROM users WHERE id = $1',
        [actor?.userId]
      );
      const actorName = getUserDisplayName(actorResult.rows[0] || actor, i18nService.t('system', newUserLocale));
      const addedMessage = i18nService.t('notification.admin_user_added', newUserLocale, { actorName, loginUrl });

      if (normalizedPhone && (normalizedPhone.startsWith('+98') || normalizedPhone.startsWith('98'))) {
        await sendSms(normalizedPhone, addedMessage, { templateKey: 'admin_create_user_sms', locale: newUserLocale }).catch(console.error);
      }

      if (normalizedEmail) {
        const subject = newUserLocale === 'fa' ? 'به پلتفرم ایوان اضافه شدید' : 'You were added to A1 Platform';
        const html = `<p>${addedMessage}</p>`;
        await sendEmail(normalizedEmail, subject, html, newUserLocale).catch(console.error);
      }

      res.status(201).json(newUser);
    } catch (error) {
      next(error);
    }
  }

  async followUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id } = req.params;
      if (userId === id) {
        res.status(400).json({ error: 'INVALID_REQUEST', message: 'You cannot follow yourself' });
        return;
      }
      if (!(await this.hasFollowersColumn())) {
        next(new Error('Database schema is not up to date. Please run migrations.'));
        return;
      }
      const db = getDatabase();
      const followResult = await db.query("UPDATE users SET following = array_append(COALESCE(following, '{}'::uuid[]), $1) WHERE id = $2 AND NOT $1 = ANY(COALESCE(following, '{}'::uuid[]))", [id, userId]);
      await db.query("UPDATE users SET followers = array_append(COALESCE(followers, '{}'::uuid[]), $1) WHERE id = $2 AND NOT $1 = ANY(COALESCE(followers, '{}'::uuid[]))", [userId, id]);
      if ((followResult.rowCount ?? 0) > 0) {
        try {
          const currentUserResult = await db.query(
            'SELECT username, name, display_name, email FROM users WHERE id = $1',
            [userId]
          );
          const currentUser = currentUserResult.rows[0];
          await inboxService.createFollowNotification(
            id,
            userId,
            currentUser?.email || '',
            getUserDisplayName(currentUser, ''),
            getRequestLocale(req)
          );
        } catch (inboxError) {
          console.error('Failed to send follow inbox notification:', inboxError);
        }
      }
      res.json({ message: 'Followed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async unfollowUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id } = req.params;
      if (!(await this.hasFollowersColumn())) {
        next(new Error('Database schema is not up to date. Please run migrations.'));
        return;
      }
      const db = getDatabase();
      const unfollowResult = await db.query("UPDATE users SET following = array_remove(COALESCE(following, '{}'::uuid[]), $1) WHERE id = $2 AND $1 = ANY(COALESCE(following, '{}'::uuid[]))", [id, userId]);
      await db.query("UPDATE users SET followers = array_remove(COALESCE(followers, '{}'::uuid[]), $1) WHERE id = $2", [userId, id]);
      if ((unfollowResult.rowCount ?? 0) > 0) {
        try {
          await getRedis().publish(
            'network:follow-changed',
            JSON.stringify({ action: 'unfollow', followerId: userId, followingId: id })
          );
        } catch (publishError) {
          console.error('Failed to publish follow change event:', publishError);
        }
      }
      res.json({ message: 'Unfollowed successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getFollowers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (!(await this.hasFollowersColumn())) {
        res.json({ data: [] });
        return;
      }
      const db = getDatabase();
      const isGuest = !(req as any).user?.userId;
      const visibilityCondition = isGuest ? "AND profile_visibility = 'public'" : "";
      const result = await db.query(`SELECT id, email, username, name, role, type, avatar_url, bio FROM users WHERE id = ANY(SELECT unnest(followers) FROM users WHERE id = $1) ${visibilityCondition}`, [id]);
      res.json({ data: result.rows });
    } catch (error) {
      next(error);
    }
  }

  async getFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (!(await this.hasFollowingColumn())) {
        res.json({ data: [] });
        return;
      }
      const db = getDatabase();
      const isGuest = !(req as any).user?.userId;
      const visibilityCondition = isGuest ? "AND profile_visibility = 'public'" : "";
      const result = await db.query(`SELECT id, email, username, name, role, type, avatar_url, bio FROM users WHERE id = ANY(SELECT unnest(following) FROM users WHERE id = $1) ${visibilityCondition}`, [id]);
      res.json({ data: result.rows });
    } catch (error) {
      next(error);
    }
  }

  async addInboxMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fromUserId = (req as any).user?.userId;
      const fromEmail = (req as any).user?.email;
      const { id: toUserId } = req.params;
      const { type, message, meta, item_id, role } = req.body || {};
      const db = getDatabase();
      const locale = getRequestLocale(req);
      const translatedMessage = maybeTranslate(message, locale, locale);
      const result = await db.query(
        `INSERT INTO inbox (type, to_user_id, to_email, from_user_id, from_email, message, meta, item_id, role) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9) RETURNING *`,
        [type || 'dm', toUserId, null, fromUserId, fromEmail, translatedMessage, JSON.stringify(meta || {}), item_id || null, role || null]
      );
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }

  async updateInboxMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { id, messageId } = req.params;
      const { read_by, accepted_at, rejected_at } = req.body || {};
      if (userId !== id) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied' });
        return;
      }
      const db = getDatabase();
      const inboxResult = await db.query('SELECT * FROM inbox WHERE to_user_id = $1 AND id = $2', [id, messageId]);
      if (inboxResult.rows.length === 0) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Inbox message not found' });
        return;
      }
      void inboxResult.rows[0];

      const updates: string[] = [];
      const params: any[] = [];
      let idx = 1;
      if (read_by) { updates.push(`read_by = $${idx}`); params.push(read_by); idx++; }
      if (accepted_at) { updates.push(`accepted_at = $${idx}`); params.push(accepted_at); idx++; }
      if (rejected_at) { updates.push(`rejected_at = $${idx}`); params.push(rejected_at); idx++; }
      if (updates.length === 0) {
        res.status(400).json({ error: 'NO_UPDATES', message: 'No updatable fields provided' });
        return;
      }
      updates.push(`updated_at = NOW()`);
      params.push(id, messageId);
      const result = await db.query(`UPDATE inbox SET ${updates.join(', ')} WHERE to_user_id = $${idx} AND id = $${idx + 1} RETURNING *`, params);
      const updatedItem = result.rows[0];

      res.json(updatedItem);
    } catch (error) {
      next(error);
    }
  }

  async getMyAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const db = getDatabase();
      const results: any[] = [];

      const safeQuery = async (query: string, params: any[] = []): Promise<any[]> => {
        try {
          const result = await db.query(query, params);
          return result.rows || [];
        } catch (err) {
          console.error('Assignment query failed:', err);
          return [];
        }
      };

      const entityAssignments = await safeQuery(
        `SELECT id, entity_type, entity_id, role, category, masking, status, assigned_by_name, created_at, updated_at
         FROM entity_assignments
         WHERE user_id = $1 AND entity_type != 'post'
         ORDER BY created_at DESC`,
        [userId]
      );
      const entityAssignmentByKey = new Map<string, any>();
      for (const row of entityAssignments) {
        results.push({ ...row, source: 'entity_assignments' });
        const key = `${row.entity_type}-${row.entity_id}-${row.role}-${row.category || ''}`;
        entityAssignmentByKey.set(key, row);
      }

      const creatorProjects = await safeQuery(
        `SELECT id, projectname as name, creator_id as owner_id FROM projects WHERE creator_id = $1 AND deleted_at IS NULL`,
        [userId]
      );
      for (const row of creatorProjects) {
        results.push({
          id: `creator-project-${row.id}`,
          entity_type: 'project',
          entity_id: row.id,
          role: 'owner',
          category: null,
          masking: 'public',
          status: 'active',
          assigned_by_name: null,
          created_at: row.created_at || new Date().toISOString(),
          updated_at: row.updated_at || new Date().toISOString(),
          source: 'creator',
        });
      }

      const creatorActivities = await safeQuery(
        `SELECT id, title as name, creator_id as owner_id FROM activities WHERE creator_id = $1 AND deleted_at IS NULL`,
        [userId]
      );
      for (const row of creatorActivities) {
        results.push({
          id: `creator-activity-${row.id}`,
          entity_type: 'activity',
          entity_id: row.id,
          role: 'owner',
          category: null,
          masking: 'public',
          status: 'active',
          assigned_by_name: null,
          created_at: row.created_at || new Date().toISOString(),
          updated_at: row.updated_at || new Date().toISOString(),
          source: 'creator',
        });
      }

      const creatorResources = await safeQuery(
        `SELECT id, title as name, creator_id as owner_id FROM resources WHERE creator_id = $1 AND deleted_at IS NULL`,
        [userId]
      );
      for (const row of creatorResources) {
        results.push({
          id: `creator-resource-${row.id}`,
          entity_type: 'resource',
          entity_id: row.id,
          role: 'owner',
          category: null,
          masking: 'public',
          status: 'active',
          assigned_by_name: null,
          created_at: row.created_at || new Date().toISOString(),
          updated_at: row.updated_at || new Date().toISOString(),
          source: 'creator',
        });
      }

      const teamProjects = await safeQuery(
        `SELECT id, team FROM projects WHERE team @> $1::jsonb AND deleted_at IS NULL`,
        [JSON.stringify([{ userId }])]
      );
      for (const row of teamProjects) {
        const team = Array.isArray(row.team) ? row.team : [];
        const member = team.find((m: any) => String(m.userId) === String(userId));
        if (!member) continue;
        const assignment = member.assignment || {};
        const role = member.role || assignment.role || 'team';
        const eaKey = `project-${row.id}-${userId}-${role}`;
        const realId = entityAssignmentByKey.get(eaKey)?.id;
        results.push({
          id: realId || `team-project-${row.id}-${member.id || userId}`,
          entity_type: 'project',
          entity_id: row.id,
          role,
          category: 'team',
          masking: assignment.masking || 'private',
          status: 'pending',
          assigned_by_name: null,
          created_at: assignment.createdAt || row.created_at || new Date().toISOString(),
          updated_at: assignment.updatedAt || row.updated_at || new Date().toISOString(),
          source: 'team',
        });
      }

      const assignmentActivities = await safeQuery(
        `SELECT id, assignments FROM activities WHERE assignments @> $1::jsonb AND deleted_at IS NULL`,
        [JSON.stringify([{ targetUserId: userId }])]
      );
      for (const row of assignmentActivities) {
        const assignments = Array.isArray(row.assignments) ? row.assignments : [];
        const match = assignments.find((a: any) => String(a.targetUserId) === String(userId));
        if (!match) continue;
        const role = match.role || 'assignee';
        const eaKey = `activity-${row.id}-${userId}-${role}`;
        const realId = entityAssignmentByKey.get(eaKey)?.id;
        results.push({
          id: realId || `assignment-activity-${row.id}-${match.id}`,
          entity_type: 'activity',
          entity_id: row.id,
          role,
          category: 'assignment',
          masking: match.masking || 'private',
          status: match.status || 'pending',
          assigned_by_name: match.assignedByName || null,
          created_at: match.createdAt || row.created_at || new Date().toISOString(),
          updated_at: match.updatedAt || row.updated_at || new Date().toISOString(),
          source: 'activity_assignment',
        });
      }

      const userResources = await safeQuery(
        `SELECT id, users FROM resources WHERE users @> $1::jsonb AND deleted_at IS NULL`,
        [JSON.stringify([{ userId }])]
      );
      for (const row of userResources) {
        const users = Array.isArray(row.users) ? row.users : [];
        const match = users.find((u: any) => String(u.userId) === String(userId));
        if (!match) continue;
        const role = match.role || 'viewer';
        const eaKey = `resource-${row.id}-${userId}-${role}`;
        const realId = entityAssignmentByKey.get(eaKey)?.id;
        results.push({
          id: realId || `user-resource-${row.id}-${match.userId}`,
          entity_type: 'resource',
          entity_id: row.id,
          role,
          category: 'user',
          masking: 'public',
          status: 'active',
          assigned_by_name: match.username || null,
          created_at: match.addedAt || row.created_at || new Date().toISOString(),
          updated_at: row.updated_at || new Date().toISOString(),
          source: 'resource_user',
        });
      }

      const seen = new Set<string>();
      const unique = results.filter((item) => {
        const key = `${item.entity_type}-${item.entity_id}-${item.role}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const entityIds = Array.from(new Set(unique.map((a) => a.entity_id).filter(Boolean).map(String)));
      const entityMap = new Map<string, string>();
      if (entityIds.length) {
        const placeholders = entityIds.map((_, i) => `$${i + 1}`).join(',');
        const projects = await db.query(`SELECT id, projectname as name FROM projects WHERE id IN (${placeholders}) AND deleted_at IS NULL`, entityIds).catch(() => ({ rows: [] }));
        (projects.rows || []).forEach((r: any) => entityMap.set(String(r.id), r.name || 'Untitled Project'));
        const activities = await db.query(`SELECT id, title as name FROM activities WHERE id IN (${placeholders}) AND deleted_at IS NULL`, entityIds).catch(() => ({ rows: [] }));
        (activities.rows || []).forEach((r: any) => entityMap.set(String(r.id), r.name || 'Untitled Activity'));
        const resources = await db.query(`SELECT id, title as name FROM resources WHERE id IN (${placeholders}) AND deleted_at IS NULL`, entityIds).catch(() => ({ rows: [] }));
        (resources.rows || []).forEach((r: any) => entityMap.set(String(r.id), r.name || 'Untitled Resource'));
      }

      const enriched = unique.map((a: any) => ({
        ...a,
        entityName: entityMap.get(String(a.entity_id)) || 'Unknown content',
      }));

      res.json({ data: enriched });
    } catch (error) {
      next(error);
    }
  }

  async getInbox(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      void (req as any).user;
      const entities: any[] = [];
      try {
        const db = getDatabase();
        const projects = await db.query('SELECT id, creator_id, acl, assignments FROM projects WHERE deleted_at IS NULL').then(r => r.rows).catch(() => []);
        const activities = await db.query('SELECT id, creator_id, acl, assignments FROM activities WHERE deleted_at IS NULL').then(r => r.rows).catch(() => []);
        const resources = await db.query('SELECT id, creator_id, acl, assignments FROM resources WHERE deleted_at IS NULL').then(r => r.rows).catch(() => []);
        entities.push(...projects, ...activities, ...resources);
      } catch {
        entities.length = 0;
      }
      const enriched = await inboxService.getUserInbox(userId);
      res.json({ data: enriched });
    } catch (error) {
      next(error);
    }
  }

  async getDashboardStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const db = getDatabase();
      const [usersResult, projectsResult, postsResult, adsResult, activitiesResult, resourcesResult] = await Promise.all([
        db.query('SELECT COUNT(*) as count FROM users WHERE deleted_at IS NULL'),
        db.query('SELECT COUNT(*) as count FROM projects WHERE deleted_at IS NULL'),
        db.query('SELECT COUNT(*) as count FROM posts WHERE deleted_at IS NULL'),
        db.query("SELECT COUNT(*) as count FROM ads WHERE is_active = true"),
        db.query('SELECT COUNT(*) as count FROM activities WHERE deleted_at IS NULL'),
        db.query('SELECT COUNT(*) as count FROM resources WHERE deleted_at IS NULL'),
      ]);

      res.json({
        totalUsers: parseInt(usersResult.rows[0]?.count || '0', 10),
        totalProjects: parseInt(projectsResult.rows[0]?.count || '0', 10),
        totalPosts: parseInt(postsResult.rows[0]?.count || '0', 10),
        activeAds: parseInt(adsResult.rows[0]?.count || '0', 10),
        totalActivities: parseInt(activitiesResult.rows[0]?.count || '0', 10),
        totalResources: parseInt(resourcesResult.rows[0]?.count || '0', 10),
      });
    } catch (error) {
      next(error);
    }
  }

  private flattenUserMetadata(user: any): any {
    if (!user) return user;
    let metadata: any = null;
    if (user.metadata) {
      if (typeof user.metadata === 'string') {
        try {
          metadata = JSON.parse(user.metadata);
        } catch {
          metadata = null;
        }
      } else {
        metadata = user.metadata;
      }
    }
    if (!metadata) return user;
    const profileFields = ['firstName', 'lastName', 'companyName', 'dateOfBirth', 'city', 'country', 'postalCode', 'gender', 'website', 'linkedIn', 'twitter'];
    const flattened = { ...user };
    for (const field of profileFields) {
      if (metadata[field] !== undefined) {
        flattened[field] = metadata[field];
      }
    }
    if (!flattened.firstName && user.name) {
      const parts = String(user.name).split(' ');
      flattened.firstName = parts[0] || '';
      flattened.lastName = parts.slice(1).join(' ') || '';
    }
    if (!flattened.companyName && user.name && !flattened.firstName) {
      flattened.companyName = user.name;
    }

    const camelCaseMap: Record<string, string> = {
      legal_name: 'legalName',
      registration_number: 'registrationNumber',
      tax_id: 'taxId',
      national_id: 'nationalId',
      org_id: 'organizationId',
      is_legal_representative: 'isLegalRepresentative',
      legal_representative_id: 'legalRepresentativeId',
      display_name: 'displayName',
      avatar_thumb: 'avatarThumb',
      cover_image_url: 'coverImageUrl',
    };
    for (const [dbField, camelField] of Object.entries(camelCaseMap)) {
      if (flattened[dbField] !== undefined && flattened[camelField] === undefined) {
        flattened[camelField] = flattened[dbField];
      }
    }

    return flattened;
  }

  private async fetchUserById(id: string): Promise<any | null> {
    const db = getDatabase();
    const result = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    const user = result.rows[0] || null;
    if (!user) return null;

    const enriched = await this.enrichUserWithPrivacy(user);
    return this.flattenUserMetadata(enriched);
  }

  async getSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const sessions = await this.sessionService.getUserSessions(userId);
      res.json({ data: sessions });
    } catch (error) {
      next(error);
    }
  }

  async revokeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { sessionId } = req.params;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      await this.sessionService.revokeSession(userId, sessionId);
      res.json({ success: true, message: 'Session revoked successfully' });
    } catch (error) {
      next(error);
    }
  }

  async revokeAllSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      await this.sessionService.revokeAllSessions(userId);
      res.json({ success: true, message: 'All sessions revoked successfully' });
    } catch (error) {
      next(error);
    }
  }

  async disableAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const db = getDatabase();
      await db.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
      const result = await db.query('UPDATE users SET status = $2 WHERE id = $1 RETURNING id', [userId, 'disabled']);
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      res.json({ success: true, message: 'Account disabled successfully' });
    } catch (error) {
      next(error);
    }
  }

  async deleteAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const { password } = req.body || {};
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const db = getDatabase();
      const userResult = await db.query('SELECT password_hash, password_salt FROM users WHERE id = $1', [userId]);
      const user = userResult.rows[0];
      if (!user) {
        res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
        return;
      }
      if (password && user.password_hash) {
        const isValid = passwordService.verifyPassword(password, user.password_hash, user.password_salt);
        if (!isValid) {
          res.status(401).json({ error: 'INVALID_PASSWORD', message: 'Invalid password' });
          return;
        }
      }
      await db.query('UPDATE users SET deleted_at = NOW() WHERE id = $1', [userId]);
      await this.cleanupUserNetworkData(userId);
      res.json({ success: true, message: 'Account deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async getNotificationPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const result = await getDatabase().query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'notification_preferences' LIMIT 1",
        [userId]
      );
      if (result.rows.length === 0) {
        res.json({
          email_notifications: true,
          push_notifications: true,
          in_app_notifications: true,
          project_updates: true,
          activity_reminders: true,
          mentions: true,
          comments: true,
          system_alerts: true
        });
        return;
      }
      res.json(result.rows[0].value);
    } catch (error) {
      next(error);
    }
  }

  async updateNotificationPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const value = req.body || {};
      await getDatabase().query(
        `INSERT INTO settings (scope, user_id, key, value) VALUES ('user', $1, 'notification_preferences', $2::jsonb) ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
        [userId, JSON.stringify(value)]
      );
      res.json(value);
    } catch (error) {
      next(error);
    }
  }

  async getPrivacySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const db = getDatabase();
      const settingsResult = await db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
        [userId]
      );
      if (settingsResult.rows.length > 0 && settingsResult.rows[0].value?.privacy) {
        res.json(settingsResult.rows[0].value.privacy);
        return;
      }
      const privacyResult = await db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'privacy_settings' LIMIT 1",
        [userId]
      );
      if (privacyResult.rows.length > 0) {
        res.json(privacyResult.rows[0].value);
        return;
      }
      res.json({ ...AuthController.DEFAULT_PRIVACY });
    } catch (error) {
      next(error);
    }
  }

  async updatePrivacySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
        return;
      }
      const value = req.body || {};
      const db = getDatabase();
      await db.query(
        `INSERT INTO settings (scope, user_id, key, value) VALUES ('user', $1, 'privacy_settings', $2::jsonb) ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
        [userId, JSON.stringify(value)]
      );

      const profileVisibility = value.profileVisibility || value.profile_visibility;
      if (profileVisibility === 'public' || profileVisibility === 'private' || profileVisibility === 'contacts_only') {
        const columnVisibility = profileVisibility === 'contacts_only' ? 'friends' : profileVisibility;
        await db.query(
          'UPDATE users SET profile_visibility = $1, updated_at = NOW() WHERE id = $2',
          [columnVisibility, userId]
        );
      }

      const userSettingsResult = await db.query(
        "SELECT value FROM settings WHERE scope = 'user' AND user_id = $1 AND key = 'user_settings' LIMIT 1",
        [userId]
      );
      if (userSettingsResult.rows.length > 0) {
        const existing = userSettingsResult.rows[0].value || {};
        await db.query(
          `INSERT INTO settings (scope, user_id, key, value) VALUES ('user', $1, 'user_settings', $2::jsonb)
           ON CONFLICT (scope, user_id, key) DO UPDATE SET value = $2::jsonb, updated_at = NOW()`,
          [userId, JSON.stringify({ ...existing, privacy: { ...(existing.privacy || {}), ...value } })]
        );
      }
      res.json(value);
    } catch (error) {
      next(error);
    }
  }

  async isFollowing(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      const targetUserId = req.params.id;
      if (!userId) {
        res.json({ following: false });
        return;
      }
      if (!(await this.hasFollowersColumn())) {
        res.json({ following: false });
        return;
      }
      const db = getDatabase();
      const result = await db.query(
        'SELECT id FROM users WHERE id = $1 AND $2 = ANY(COALESCE(following, \'{}\'::uuid[]))',
        [userId, targetUserId]
      );
      res.json({ following: result.rows.length > 0 });
    } catch (error) {
      next(error);
    }
  }

  async adminSendSms(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { to, text } = req.body || {};
      if (!to || !text) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'to and text are required' });
        return;
      }
      const result = await sendSms(to, text, { templateKey: 'admin_manual_sms', locale: 'fa' });
      res.json({ success: true, ...result });
    } catch (error) {
      if (error instanceof Error && error.message.includes('API Error:')) {
        res.status(502).json({ error: 'SMS_PROVIDER_ERROR', message: error.message });
        return;
      }
      next(error);
    }
  }

  async getAdminSmsLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const db = getDatabase();
      const result = await db.query(
        'SELECT id, recipient, from_number, message, status, error, created_at FROM sms_logs ORDER BY created_at DESC LIMIT 200'
      );
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  }

  async getSmsConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      const config = await getSmsConfig();
      res.json({
        api_key: config.api_key ? '********' : '',
        from_number: config.from_number || '',
        sender_id: config.sender_id || '',
        enabled: config.enabled || false,
      });
    } catch (error) {
      next(error);
    }
  }

  async setSmsConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      if (!user || user.role !== 'admin') {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Admin access required' });
        return;
      }
      const { api_key, from_number, sender_id, pattern_code, enabled } = req.body || {};
      if (!api_key) {
        res.status(400).json({ error: 'BAD_REQUEST', message: 'api_key is required' });
        return;
      }
      const db = getDatabase();
      await db.query(
        `INSERT INTO system_settings (key, value) VALUES ('sms_config', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = $1::jsonb, updated_at = NOW()`,
        [JSON.stringify({ api_key, from_number, sender_id, pattern_code, enabled: enabled ?? true })]
      );
      await reloadSmsConfig();
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

export default new AuthController();

