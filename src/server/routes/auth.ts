import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import {
  checkLoginRateLimit,
  clearSessionCookie,
  getClientIp,
  getSession,
  recordAuditLog,
  requireRoles,
  resetLoginRateLimit,
  safeJsonParse,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../auth';
import { ROLE_HOME_PATHS, type AppRole } from '../../lib/format';

const loginSchema = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(1),
});

const GENERIC_ERROR = 'NIAT/Email atau kata sandi tidak sesuai, atau akun tidak aktif.';

export const authRoutes = new Hono();

authRoutes.post('/login', async (c) => {
  const ip = getClientIp(c);
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Masukkan NIAT atau Email beserta kata sandi Anda.' }, 400);
  }

  const { identifier, password } = parsed.data;
  const rateKey = `${ip}:${identifier.toLowerCase()}`;
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    return c.json({ error: `Terlalu banyak percobaan login. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.` }, 429);
  }

  const user = db
    .prepare(
      'SELECT id, niat, name, email, password_hash, role, kecamatan, is_active FROM users WHERE deleted_at IS NULL AND (LOWER(email) = LOWER(?) OR LOWER(niat) = LOWER(?)) LIMIT 1'
    )
    .get(identifier, identifier) as
    | { id: string; niat: string; name: string; email: string; password_hash: string; role: string; kecamatan: string; is_active: number }
    | undefined;

  if (!user || !user.is_active) return c.json({ error: GENERIC_ERROR }, 401);
  if (!(await verifyPassword(password, user.password_hash))) return c.json({ error: GENERIC_ERROR }, 401);

  resetLoginRateLimit(rateKey);
  const role = user.role as AppRole;
  const token = await signSessionToken({
    userId: user.id,
    niat: user.niat,
    email: user.email,
    name: user.name,
    role,
    kecamatan: user.kecamatan,
  });

  setSessionCookie(c, token);
  recordAuditLog({
    actorId: user.id,
    action: 'USER_LOGIN',
    entityType: 'USER',
    entityId: user.id,
    details: { role, via: identifier.includes('@') ? 'EMAIL' : 'NIAT' },
    ipAddress: ip,
  });

  return c.json({
    user: { id: user.id, niat: user.niat, name: user.name, email: user.email, role, kecamatan: user.kecamatan },
    redirectTo: ROLE_HOME_PATHS[role] || '/dashboard',
  });
});

authRoutes.post('/logout', async (c) => {
  const session = await getSession(c);
  if (session) {
    recordAuditLog({ actorId: session.userId, action: 'USER_LOGOUT', entityType: 'USER', entityId: session.userId, ipAddress: getClientIp(c) });
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const user = db
    .prepare('SELECT id, niat, name, email, role, phone, kecamatan, specialization, is_active FROM users WHERE id = ?')
    .get(auth.session.userId) as
    | { id: string; niat: string; name: string; email: string; role: string; phone: string | null; kecamatan: string; specialization: string | null; is_active: number }
    | undefined;

  if (!user) return c.json({ error: 'Pengguna tidak ditemukan.' }, 404);

  const fp = db
    .prepare('SELECT id, engine_version, embedding_vector, updated_at FROM face_profiles WHERE user_id = ?')
    .get(user.id) as
    | { id: string; engine_version: string; embedding_vector: string; updated_at: string }
    | undefined;

  return c.json({
    user: {
      id: user.id,
      niat: user.niat,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      kecamatan: user.kecamatan,
      specialization: user.specialization,
      isActive: Boolean(user.is_active),
      faceProfile: fp
        ? {
            id: fp.id,
            engineVersion: fp.engine_version,
            embeddingVector: safeJsonParse<number[]>(fp.embedding_vector, []),
            updatedAt: fp.updated_at,
          }
        : null,
    },
  });
});
