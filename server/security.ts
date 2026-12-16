import { randomBytes, createHash } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { Role } from '@prisma/client';
import { db } from './db.js';
export const token = () => randomBytes(32).toString('hex');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const publicUser = (u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  active: u.active,
  createdAt: u.createdAt,
});
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; name: string; role: Role };
      sessionId?: string;
      csrf?: string;
    }
  }
}
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const cookie = req.cookies?.mv_session;
    if (typeof cookie === 'string' && /^[a-f0-9]{64}$/.test(cookie)) {
      const s = await db.session.findUnique({
        where: { id: digest(cookie) },
        include: { user: true },
      });
      if (s && s.expiresAt > new Date() && s.user.active) {
        req.user = publicUser(s.user);
        req.sessionId = s.id;
        req.csrf = s.csrf;
      }
    }
    next();
  } catch (e) {
    next(e);
  }
}
export const requireUser = (req: Request, res: Response, next: NextFunction) =>
  req.user ? next() : res.status(401).json({ error: 'Please sign in to continue.' });
export const permit =
  (...roles: Role[]) =>
  (req: Request, res: Response, next: NextFunction) =>
    req.user && roles.includes(req.user.role)
      ? next()
      : res.status(403).json({ error: 'You do not have permission for this action.' });
export function csrf(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== process.env.APP_ORIGIN)
    return res.status(403).json({ error: 'Request origin rejected.' });
  if (req.user && req.get('x-csrf-token') !== req.csrf)
    return res.status(403).json({ error: 'Session expired. Refresh the page and try again.' });
  next();
}
export async function startSession(userId: string, res: Response) {
  const secret = token();
  const csrf = token();
  await db.session.create({
    data: { id: digest(secret), userId, csrf, expiresAt: new Date(Date.now() + 7 * 86400000) },
  });
  res.cookie('mv_session', secret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 86400000,
    path: '/',
  });
  return csrf;
}
export async function audit(userId: string | undefined, action: string, target?: string) {
  await db.auditLog.create({ data: { userId, action, target } });
}
