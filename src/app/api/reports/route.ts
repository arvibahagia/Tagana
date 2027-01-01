import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ReportCategory, SeverityLevel, VerificationStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const reportSchema = z.object({
  category: z.nativeEnum(ReportCategory),
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(4000),
  severity: z.nativeEnum(SeverityLevel).optional().nullable(),
  kecamatan: z.string().trim().min(2),
  kelurahan: z.string().trim().min(2),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  metadataJson: z.record(z.string(), z.unknown()).optional().nullable(),
  photosJson: z.array(z.string()).max(6).optional().default([]),
});

export async function GET(request: Request) {
  const auth = await requireApiRoles();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category') as ReportCategory | null;
  const status = searchParams.get('status') as VerificationStatus | null;
  const kecamatan = searchParams.get('kecamatan')?.trim();
  const q = searchParams.get('q')?.trim();
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const mineOnly = searchParams.get('mine') === '1' || auth.session.role === 'ANGGOTA';

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00+07:00`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59+07:00`);

  const reports = await prisma.report.findMany({
    where: {
      ...(mineOnly ? { userId: auth.session.userId } : {}),
      ...(category && Object.values(ReportCategory).includes(category) ? { category } : {}),
      ...(status && Object.values(VerificationStatus).includes(status)
        ? { verificationStatus: status }
        : {}),
      ...(kecamatan ? { kecamatan } : {}),
      ...(from || to ? { reportedAt: dateFilter } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { reportCode: { contains: q, mode: 'insensitive' } },
              { kelurahan: { contains: q, mode: 'insensitive' } },
              { author: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    },
    include: {
      author: { select: { id: true, name: true, niat: true, kecamatan: true } },
      verifier: { select: { name: true, niat: true } },
    },
    orderBy: { reportedAt: 'desc' },
    take: 250,
  });

  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Data laporan tidak lengkap atau tidak valid.', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const prefix =
    data.category === 'ASSESSMENT'
      ? 'TGN-ASS'
      : data.category === 'PIKET'
      ? 'TGN-PKT'
      : 'TGN-KEG';
  const year = new Date().getFullYear();
  const suffix = String(Date.now()).slice(-5);
  const reportCode = `${prefix}-${year}-${suffix}`;

  const created = await prisma.report.create({
    data: {
      reportCode,
      userId: auth.session.userId,
      category: data.category,
      title: data.title,
      description: data.description,
      severity: data.category === 'ASSESSMENT' ? data.severity ?? SeverityLevel.SEDANG : null,
      kecamatan: data.kecamatan,
      kelurahan: data.kelurahan,
      latitude: data.latitude,
      longitude: data.longitude,
      metadataJson: data.metadataJson ? (data.metadataJson as object) : undefined,
      photosJson: data.photosJson,
      verificationStatus: VerificationStatus.PENDING,
    },
    include: {
      author: { select: { name: true, niat: true } },
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'REPORT_SUBMITTED',
    entityType: 'REPORT',
    entityId: created.id,
    details: { reportCode: created.reportCode, category: created.category, kecamatan: created.kecamatan },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ report: created }, { status: 201 });
}
