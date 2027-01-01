import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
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
    return c.json(
      {
        error: `Terlalu banyak percobaan login. Silakan tunggu ${Math.ceil(
          limit.retryAfterSec / 60
        )} menit sebelum mencoba lagi.`,
      },
      429
    );
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [{ email: identifier }, { niat: identifier }],
    },
  });

  if (!user || !user.isActive) {
    return c.json({ error: GENERIC_ERROR }, 401);
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return c.json({ error: GENERIC_ERROR }, 401);
  }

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

  await recordAuditLog({
    actorId: user.id,
    action: 'USER_LOGIN',
    entityType: 'USER',
    entityId: user.id,
    details: { role, via: identifier.includes('@') ? 'EMAIL' : 'NIAT' },
    ipAddress: ip,
  });

  return c.json({
    user: {
      id: user.id,
      niat: user.niat,
      name: user.name,
      email: user.email,
      role,
      kecamatan: user.kecamatan,
    },
    redirectTo: ROLE_HOME_PATHS[role] || '/dashboard',
  });
});

authRoutes.post('/logout', async (c) => {
  const session = await getSession(c);
  if (session) {
    await recordAuditLog({
      actorId: session.userId,
      action: 'USER_LOGOUT',
      entityType: 'USER',
      entityId: session.userId,
      ipAddress: getClientIp(c),
    });
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const user = await prisma.user.findUnique({
    where: { id: auth.session.userId },
    select: {
      id: true,
      niat: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      kecamatan: true,
      specialization: true,
      isActive: true,
      faceProfile: {
        select: { id: true, engineVersion: true, embeddingVector: true, updatedAt: true },
      },
    },
  });

  if (!user) return c.json({ error: 'Pengguna tidak ditemukan.' }, 404);

  return c.json({
    user: {
      ...user,
      faceProfile: user.faceProfile
        ? {
            ...user.faceProfile,
            embeddingVector: safeJsonParse<number[]>(user.faceProfile.embeddingVector, []),
          }
        : null,
    },
  });
});
