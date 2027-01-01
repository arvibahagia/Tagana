import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import {
  checkLoginRateLimit,
  getClientIp,
  recordAuditLog,
  resetLoginRateLimit,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth';
import { ROLE_HOME_PATHS } from '@/lib/format';

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'NIAT atau Email wajib diisi.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

const GENERIC_AUTH_ERROR =
  'NIAT/Email atau kata sandi tidak sesuai, atau akun tidak aktif.';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Masukkan NIAT atau Email beserta kata sandi Anda.' },
      { status: 400 }
    );
  }

  const { identifier, password } = parsed.data;
  const rateKey = `${ip}:${identifier.toLowerCase()}`;
  const limit = checkLoginRateLimit(rateKey);

  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login. Silakan tunggu ${Math.ceil(
          limit.retryAfterSec / 60
        )} menit sebelum mencoba lagi.`,
      },
      { status: 429 }
    );
  }

  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { email: { equals: identifier, mode: 'insensitive' } },
        { niat: { equals: identifier, mode: 'insensitive' } },
      ],
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
  }

  const validPassword = await verifyPassword(password, user.passwordHash);
  if (!validPassword) {
    return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
  }

  resetLoginRateLimit(rateKey);

  const token = await signSessionToken({
    userId: user.id,
    niat: user.niat,
    email: user.email,
    name: user.name,
    role: user.role,
    kecamatan: user.kecamatan,
  });

  await recordAuditLog({
    actorId: user.id,
    action: 'USER_LOGIN',
    entityType: 'USER',
    entityId: user.id,
    details: { role: user.role, via: identifier.includes('@') ? 'EMAIL' : 'NIAT' },
    ipAddress: ip,
  });

  const response = NextResponse.json({
    user: {
      id: user.id,
      niat: user.niat,
      name: user.name,
      email: user.email,
      role: user.role,
      kecamatan: user.kecamatan,
    },
    redirectTo: ROLE_HOME_PATHS[user.role],
  });

  setSessionCookie(response, token);
  return response;
}
