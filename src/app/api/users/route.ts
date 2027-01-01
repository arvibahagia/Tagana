import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, hashPassword, recordAuditLog, requireApiRoles } from '@/lib/auth';

const createUserSchema = z.object({
  niat: z.string().trim().min(4),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  password: z.string().min(6),
  role: z.nativeEnum(UserRole).default(UserRole.ANGGOTA),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2),
  specialization: z.string().trim().optional().nullable(),
});

export async function GET(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim();
  const kecamatan = searchParams.get('kecamatan')?.trim();
  const status = searchParams.get('status')?.trim();

  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(kecamatan ? { kecamatan } : {}),
      ...(status === 'ACTIVE' ? { isActive: true } : status === 'INACTIVE' ? { isActive: false } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { niat: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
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
      createdAt: true,
      faceProfile: {
        select: { id: true, engineVersion: true, updatedAt: true },
      },
    },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Data anggota tidak valid.', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { password, ...rest } = parsed.data;
  const existing = await prisma.user.findFirst({
    where: { OR: [{ niat: rest.niat }, { email: rest.email }] },
  });
  if (existing) {
    return NextResponse.json(
      { error: 'NIAT atau Email sudah terdaftar pada sistem.' },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(password);
  const created = await prisma.user.create({
    data: {
      ...rest,
      phone: rest.phone || null,
      specialization: rest.specialization || null,
      passwordHash,
      isActive: true,
    },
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
      createdAt: true,
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'USER_CREATED',
    entityType: 'USER',
    entityId: created.id,
    details: { niat: created.niat, role: created.role },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ user: created }, { status: 201 });
}
