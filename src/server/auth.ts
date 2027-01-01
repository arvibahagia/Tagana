import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Context } from 'hono';
import { db, genId, nowIso } from './db';
import type { AppRole } from '../lib/format';

export const SESSION_COOKIE_NAME = 'tagana_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 12;

export interface SessionPayload {
  userId: string;
  niat: string;
  email: string;
  name: string;
  role: AppRole;
  kecamatan: string;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || 'dev-only-tagana-bandung-internal-secret-key-min-32-chars';
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      typeof payload.userId !== 'string' ||
      typeof payload.role !== 'string' ||
      typeof payload.niat !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      niat: payload.niat,
      email: payload.email,
      name: payload.name,
      role: payload.role as AppRole,
      kecamatan: typeof payload.kecamatan === 'string' ? payload.kecamatan : 'Kota Bandung',
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(c: Context, token: string): void {
  setCookie(c, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
}

export async function getSession(c: Context): Promise<SessionPayload | null> {
  const token = getCookie(c, SESSION_COOKIE_NAME);
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireRoles(
  c: Context,
  allowedRoles?: AppRole[]
): Promise<{ session: SessionPayload; error?: never } | { session?: never; error: Response }> {
  const session = await getSession(c);
  if (!session) {
    return {
      error: c.json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' }, 401),
    };
  }

  const activeUser = db
    .prepare('SELECT id, role, is_active, deleted_at FROM users WHERE id = ?')
    .get(session.userId) as
    | { id: string; role: string; is_active: number; deleted_at: string | null }
    | undefined;

  if (!activeUser || !activeUser.is_active || activeUser.deleted_at) {
    return {
      error: c.json({ error: 'Akun Anda tidak aktif atau telah dinonaktifkan oleh pengurus.' }, 403),
    };
  }

  const role = activeUser.role as AppRole;
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      error: c.json(
        { error: 'Akses ditolak. Peran akun Anda tidak memiliki wewenang untuk modul ini.' },
        403
      ),
    };
  }

  return { session: { ...session, role } };
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 6;
const WINDOW_MS = 15 * 60 * 1000;

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  loginAttempts.set(key, entry);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}

export function getClientIp(c: Context): string {
  const fwd = c.req.header('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return c.req.header('x-real-ip') || 'unknown';
}

export function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): void {
  try {
    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, details_json, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      genId('aud'),
      params.actorId ?? null,
      params.action,
      params.entityType,
      params.entityId,
      params.details ? JSON.stringify(params.details) : null,
      params.ipAddress ?? null,
      nowIso()
    );
  } catch (err) {
    console.error('Gagal mencatat audit log:', err);
  }
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
