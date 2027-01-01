import { NextResponse } from 'next/server';
import { unlink } from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { LogisticsRequestStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'permohonan-logistik');

const reviewSchema = z.object({
  status: z.nativeEnum(LogisticsRequestStatus),
  adminNote: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Status pembaruan tidak valid.' }, { status: 400 });
  }

  const existing = await prisma.logisticsRequest.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Surat permohonan tidak ditemukan.' }, { status: 404 });
  }

  const updated = await prisma.logisticsRequest.update({
    where: { id: params.id },
    data: {
      status: parsed.data.status,
      adminNote: parsed.data.adminNote ?? existing.adminNote,
      reviewedById: auth.session.userId,
      reviewedAt: new Date(),
    },
    include: {
      submitter: { select: { name: true, niat: true } },
      reviewer: { select: { name: true, niat: true } },
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: `LOGISTICS_REQUEST_${parsed.data.status}`,
    entityType: 'LOGISTICS_REQUEST',
    entityId: updated.id,
    details: { requestCode: updated.requestCode, status: updated.status },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ request: updated });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const existing = await prisma.logisticsRequest.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Surat permohonan tidak ditemukan.' }, { status: 404 });
  }

  if (auth.session.role === 'ANGGOTA') {
    if (existing.userId !== auth.session.userId) {
      return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
    }
    if (existing.status !== 'SUBMITTED') {
      return NextResponse.json(
        { error: 'Surat yang sudah diproses admin tidak dapat dihapus.' },
        { status: 400 }
      );
    }
  }

  await prisma.logisticsRequest.delete({ where: { id: params.id } });

  try {
    await unlink(path.join(UPLOAD_DIR, path.basename(existing.storedFileName)));
  } catch {
    // Abaikan jika file fisik sudah tidak ada
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_REQUEST_DELETED',
    entityType: 'LOGISTICS_REQUEST',
    entityId: params.id,
    details: { requestCode: existing.requestCode },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
