import { NextResponse } from 'next/server';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, hashPassword, recordAuditLog, requireApiRoles } from '@/lib/auth';

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2).optional(),
  specialization: z.string().trim().optional().nullable(),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
  resetFace: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data pembaruan tidak valid.' }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: params.id } });
  if (!target || target.deletedAt) {
    return NextResponse.json({ error: 'Anggota tidak ditemukan.' }, { status: 404 });
  }

  const { newPassword, resetFace, ...fields } = parsed.data;
  const updateData: Record<string, unknown> = { ...fields };
  if (newPassword) {
    updateData.passwordHash = await hashPassword(newPassword);
  }

  const updated = await prisma.user.update({
    where: { id: params.id },
    data: updateData,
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
    },
  });

  if (resetFace) {
    await prisma.faceProfile.deleteMany({ where: { userId: params.id } });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: resetFace
      ? 'USER_FACE_RESET'
      : newPassword
      ? 'USER_PASSWORD_RESET'
      : 'USER_UPDATED',
    entityType: 'USER',
    entityId: params.id,
    details: { fields: Object.keys(fields), resetFace: Boolean(resetFace), passwordReset: Boolean(newPassword) },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ user: updated });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  if (params.id === auth.session.userId) {
    return NextResponse.json(
      { error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id: params.id } });
  if (!target || target.deletedAt) {
    return NextResponse.json({ error: 'Anggota tidak ditemukan.' }, { status: 404 });
  }

  await prisma.user.update({
    where: { id: params.id },
    data: { isActive: false, deletedAt: new Date() },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'USER_SOFT_DELETED',
    entityType: 'USER',
    entityId: params.id,
    details: { niat: target.niat },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
