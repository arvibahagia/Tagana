import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityType, PayoutSourceType, VerificationStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';
import { STANDARD_DEPLOYMENT_ALLOWANCE } from '@/lib/format';

const verifySchema = z.object({
  verificationStatus: z.nativeEnum(VerificationStatus),
  verificationNote: z.string().trim().max(500).optional().nullable(),
});

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles();
  if (auth.errorResponse) return auth.errorResponse;

  const report = await prisma.report.findUnique({
    where: { id: params.id },
    include: {
      author: { select: { id: true, name: true, niat: true, phone: true, kecamatan: true, specialization: true } },
      verifier: { select: { name: true, niat: true } },
    },
  });

  if (!report) {
    return NextResponse.json({ error: 'Laporan tidak ditemukan.' }, { status: 404 });
  }

  // Anti-IDOR: anggota hanya boleh melihat laporan miliknya sendiri
  if (auth.session.role === 'ANGGOTA' && report.userId !== auth.session.userId) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }

  return NextResponse.json({ report });
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LAPORAN']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Status verifikasi tidak valid.' }, { status: 400 });
  }

  const existing = await prisma.report.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Laporan tidak ditemukan.' }, { status: 404 });
  }

  const updated = await prisma.report.update({
    where: { id: params.id },
    data: {
      verificationStatus: parsed.data.verificationStatus,
      verificationNote: parsed.data.verificationNote || null,
      verifiedById: auth.session.userId,
      verifiedAt: new Date(),
    },
    include: {
      author: { select: { name: true, niat: true } },
      verifier: { select: { name: true, niat: true } },
    },
  });

  // Saat laporan diverifikasi, buat pengajuan uang pengerahan Rp 150.000 otomatis (unique constraint anti-klaim ganda)
  if (parsed.data.verificationStatus === VerificationStatus.VERIFIED) {
    const activityMap: Record<string, ActivityType> = {
      ASSESSMENT: ActivityType.ASSESSMENT,
      PIKET: ActivityType.PIKET,
      KEGIATAN: ActivityType.KEGIATAN,
    };

    await prisma.deploymentPayout.upsert({
      where: {
        userId_sourceType_sourceId: {
          userId: existing.userId,
          sourceType: PayoutSourceType.REPORT,
          sourceId: existing.id,
        },
      },
      update: {},
      create: {
        userId: existing.userId,
        sourceType: PayoutSourceType.REPORT,
        sourceId: existing.id,
        activityType: activityMap[existing.category] ?? ActivityType.KEGIATAN,
        amount: STANDARD_DEPLOYMENT_ALLOWANCE,
        status: 'PENDING',
        notes: `Otomatis diajukan dari laporan terverifikasi ${existing.reportCode}.`,
      },
    });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'REPORT_VERIFIED',
    entityType: 'REPORT',
    entityId: updated.id,
    details: { reportCode: updated.reportCode, status: updated.verificationStatus },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ report: updated });
}
