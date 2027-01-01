import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { UserRole } from '@prisma/client';
import { prisma } from './db';

export const SESSION_COOKIE_NAME = 'tagana_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 12; // 12 jam shift operasional

export interface SessionPayload {
  userId: string;
  niat: string;
  email: string;
  name: string;
  role: UserRole;
  kecamatan: string;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    'dev-only-tagana-bandung-internal-secret-key-min-32-chars';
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
      role: payload.role as UserRole,
      kecamatan: typeof payload.kecamatan === 'string' ? payload.kecamatan : 'Kota Bandung',
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Verifikasi autentikasi & RBAC untuk Route Handler / API.
 * Mengembalikan { session } atau NextResponse 401/403.
 */
export async function requireApiRoles(allowedRoles?: UserRole[]): Promise<
  | { session: SessionPayload; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' },
        { status: 401 }
      ),
    };
  }

  // Re-verify active user status against DB to revoke disabled/deleted accounts immediately
  const activeUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, role: true, isActive: true, deletedAt: true },
  });

  if (!activeUser || !activeUser.isActive || activeUser.deletedAt) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Akun Anda tidak aktif atau telah dinonaktifkan oleh pengurus.' },
        { status: 403 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(activeUser.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Akses ditolak. Peran akun Anda tidak memiliki wewenang untuk modul ini.' },
        { status: 403 }
      ),
    };
  }

  return {
    session: {
      ...session,
      role: activeUser.role,
    },
  };
}

// Rate limiting sederhana di memori per IP/identitas untuk halaman login
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_ATTEMPTS = 6;
const WINDOW_MS = 15 * 60 * 1000; // 15 menit

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count += 1;
  loginAttempts.set(key, entry);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}

export async function recordAuditLog(params: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        detailsJson: params.details ? (params.details as object) : undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error('Gagal mencatat audit log:', err);
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}
