import { Request, Response, NextFunction } from 'express';
import { getDatabase } from '@shared/database/connection';
import GuestSessionService from '../services/guest-session.service';

function getCookie(req: Request, name: string): string | undefined {
  const cookie = req.headers.cookie;
  if (!cookie) return undefined;
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default function guestSessionTracking(req: Request, res: Response, next: NextFunction) {
  if (req.headers.authorization || req.path === '/health') return next();

  const db = getDatabase();
  const service = new GuestSessionService(db);

  const existingSessionId = getCookie(req, 'guest_session_id');
  const sessionId = existingSessionId || `guest_${Date.now()}`;

  service.createOrUpdateSession({
    sessionId,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    referrer: req.headers['referer'],
    landingPage: req.path,
    currentPage: req.originalUrl,
  }).then(() => {
    if (!existingSessionId) {
      res.setHeader('Set-Cookie', `guest_session_id=${sessionId}; HttpOnly; Max-Age=${30 * 24 * 60 * 60}; SameSite=Lax; Path=/`);
    }
    next();
  }).catch(next);
}
