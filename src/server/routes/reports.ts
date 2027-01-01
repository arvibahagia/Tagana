import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
import { getClientIp, recordAuditLog, requireRoles, safeJsonParse } from '../auth';
import { STANDARD_DEPLOYMENT_ALLOWANCE } from '../../lib/format';

const reportSchema = z.object({
  category: z.enum(['KEGIATAN', 'ASSESSMENT', 'PIKET']),
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(4000),
  severity: z.enum(['RENDAH', 'SEDANG', 'TINGGI', 'KRITIS']).optional().nullable(),
  kecamatan: z.string().trim().min(2),
  kelurahan: z.string().trim().min(2),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  metadataJson: z.record(z.string(), z.unknown()).optional().nullable(),
  photosJson: z.array(z.string()).max(6).optional().default([]),
});

const verifySchema = z.object({
  verificationStatus: z.enum(['PENDING', 'VERIFIED', 'REVISION']),
  verificationNote: z.string().trim().max(500).optional().nullable(),
});

function formatReport<T extends { metadataJson: string | null; photosJson: string }>(r: T) {
  return {
    ...r,
    metadataJson: safeJsonParse<Record<string, unknown> | null>(r.metadataJson, null),
    photosJson: safeJsonParse<string[]>(r.photosJson, []),
  };
}

export const reportRoutes = new Hono();

reportRoutes.get('/', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const category = c.req.query('category');
  const status = c.req.query('status');
  const kecamatan = c.req.query('kecamatan')?.trim();
  const q = c.req.query('q')?.trim();
  const from = c.req.query('from');
  const to = c.req.query('to');
  const mineOnly = c.req.query('mine') === '1' || auth.session.role === 'ANGGOTA';

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (from) dateFilter.gte = new Date(`${from}T00:00:00+07:00`);
  if (to) dateFilter.lte = new Date(`${to}T23:59:59+07:00`);

  const rows = await prisma.report.findMany({
    where: {
      ...(mineOnly ? { userId: auth.session.userId } : {}),
      ...(category ? { category } : {}),
      ...(status ? { verificationStatus: status } : {}),
      ...(kecamatan ? { kecamatan } : {}),
      ...(from || to ? { reportedAt: dateFilter } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { reportCode: { contains: q } },
              { kelurahan: { contains: q } },
              { author: { name: { contains: q } } },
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

  return c.json({ reports: rows.map(formatReport) });
});

reportRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Data laporan tidak lengkap atau tidak valid.' }, 400);
  }

  const data = parsed.data;
  const prefix =
    data.category === 'ASSESSMENT' ? 'TGN-ASS' : data.category === 'PIKET' ? 'TGN-PKT' : 'TGN-KEG';
  const reportCode = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

  const created = await prisma.report.create({
    data: {
      reportCode,
      userId: auth.session.userId,
      category: data.category,
      title: data.title,
      description: data.description,
      severity: data.category === 'ASSESSMENT' ? data.severity ?? 'SEDANG' : null,
      kecamatan: data.kecamatan,
      kelurahan: data.kelurahan,
      latitude: data.latitude,
      longitude: data.longitude,
      metadataJson: data.metadataJson ? JSON.stringify(data.metadataJson) : null,
      photosJson: JSON.stringify(data.photosJson),
      verificationStatus: 'PENDING',
    },
    include: { author: { select: { name: true, niat: true } } },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'REPORT_SUBMITTED',
    entityType: 'REPORT',
    entityId: created.id,
    details: { reportCode: created.reportCode, category: created.category },
    ipAddress: getClientIp(c),
  });

  return c.json({ report: formatReport(created) }, 201);
});

reportRoutes.get('/:id', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const report = await prisma.report.findUnique({
    where: { id: c.req.param('id') },
    include: {
      author: { select: { id: true, name: true, niat: true, phone: true, kecamatan: true, specialization: true } },
      verifier: { select: { name: true, niat: true } },
    },
  });

  if (!report) return c.json({ error: 'Laporan tidak ditemukan.' }, 404);
  if (auth.session.role === 'ANGGOTA' && report.userId !== auth.session.userId) {
    return c.json({ error: 'Akses ditolak.' }, 403);
  }

  return c.json({ report: formatReport(report) });
});

reportRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LAPORAN']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Status verifikasi tidak valid.' }, 400);

  const existing = await prisma.report.findUnique({ where: { id } });
  if (!existing) return c.json({ error: 'Laporan tidak ditemukan.' }, 404);

  const updated = await prisma.report.update({
    where: { id },
    data: {
      verificationStatus: parsed.data.verificationStatus,
      verificationNote: parsed.data.verificationNote || null,
      verifiedById: auth.session.userId,
      verifiedAt: new Date(),
    },
    include: {
      author: { select: { id: true, name: true, niat: true, kecamatan: true } },
      verifier: { select: { name: true, niat: true } },
    },
  });

  if (parsed.data.verificationStatus === 'VERIFIED') {
    await prisma.deploymentPayout.upsert({
      where: {
        userId_sourceType_sourceId: {
          userId: existing.userId,
          sourceType: 'REPORT',
          sourceId: existing.id,
        },
      },
      update: {},
      create: {
        userId: existing.userId,
        sourceType: 'REPORT',
        sourceId: existing.id,
        activityType: existing.category,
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
    ipAddress: getClientIp(c),
  });

  return c.json({ report: formatReport(updated) });
});
