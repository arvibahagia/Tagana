import { Hono } from 'hono';
import { z } from 'zod';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'permohonan-logistik');
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
]);

const VALID_CATS = ['PANGAN', 'SANDANG', 'SHELTER', 'FAMILY_KIT', 'ALAT_RESCUE'] as const;
const CATEGORY_CODE: Record<string, string> = {
  PANGAN: 'PNG',
  SANDANG: 'SND',
  SHELTER: 'SHL',
  FAMILY_KIT: 'FK',
  ALAT_RESCUE: 'RSC',
};

const itemSchema = z.object({
  sku: z.string().trim().min(2).max(50).optional(),
  name: z.string().trim().min(2).max(160),
  category: z.enum(VALID_CATS),
  unit: z.string().trim().min(1).max(60),
  currentStock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(10),
  nearestExpiryDate: z.string().optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
});

const movementSchema = z.object({
  itemId: z.string().min(1),
  movementType: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.number().int().positive(),
  relatedReportId: z.string().optional().nullable(),
  sourceOrDestination: z.string().trim().min(2).max(200),
  recipientName: z.string().trim().max(160).optional().nullable(),
  documentNo: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

const reviewRequestSchema = z.object({
  status: z.enum(['SUBMITTED', 'REVIEWED', 'APPROVED', 'FULFILLED', 'REJECTED']),
  adminNote: z.string().trim().max(500).optional().nullable(),
});

export const logisticsRoutes = new Hono();

// --- Items ---
logisticsRoutes.get('/items', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const items = await prisma.logisticsItem.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
  return c.json({ items });
});

logisticsRoutes.post('/items', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const body = await c.req.json().catch(() => null);
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data barang logistik tidak valid.' }, 400);

  const sku =
    parsed.data.sku && parsed.data.sku.length >= 2
      ? parsed.data.sku.toUpperCase()
      : `LOG-${CATEGORY_CODE[parsed.data.category]}-${String(Date.now()).slice(-4)}`;

  const existing = await prisma.logisticsItem.findUnique({ where: { sku } });
  if (existing) return c.json({ error: `SKU ${sku} sudah terdaftar.` }, 409);

  const created = await prisma.logisticsItem.create({
    data: {
      sku,
      name: parsed.data.name,
      category: parsed.data.category,
      unit: parsed.data.unit,
      currentStock: parsed.data.currentStock,
      minStock: parsed.data.minStock,
      nearestExpiryDate: parsed.data.nearestExpiryDate ? new Date(parsed.data.nearestExpiryDate) : null,
      location: parsed.data.location || 'Gudang Utama Mako',
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_ITEM_CREATED',
    entityType: 'LOGISTICS_ITEM',
    entityId: created.id,
    details: { sku: created.sku, name: created.name },
    ipAddress: getClientIp(c),
  });

  return c.json({ item: created }, 201);
});

logisticsRoutes.delete('/items/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  await prisma.logisticsItem.delete({ where: { id } }).catch(() => null);
  return c.json({ ok: true });
});

// --- Movements ---
logisticsRoutes.get('/movements', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const movements = await prisma.logisticsMovement.findMany({
    include: {
      item: { select: { sku: true, name: true, unit: true, category: true } },
      relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
      createdBy: { select: { name: true, niat: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 250,
  });
  return c.json({ movements });
});

logisticsRoutes.post('/movements', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const body = await c.req.json().catch(() => null);
  const parsed = movementSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data mutasi stok tidak valid.' }, 400);

  const data = parsed.data;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.logisticsItem.findUnique({ where: { id: data.itemId } });
      if (!item) throw new Error('ITEM_NOT_FOUND');

      const stockBefore = item.currentStock;
      let stockAfter = stockBefore;
      if (data.movementType === 'IN') stockAfter = stockBefore + data.quantity;
      else if (data.movementType === 'OUT') {
        if (stockBefore - data.quantity < 0) throw new Error(`INSUFFICIENT:${stockBefore}:${item.unit}`);
        stockAfter = stockBefore - data.quantity;
      } else {
        stockAfter = data.quantity;
      }

      const updatedItem = await tx.logisticsItem.update({
        where: { id: item.id },
        data: { currentStock: stockAfter },
      });

      const docNo =
        data.documentNo && data.documentNo.length > 0
          ? data.documentNo
          : `BAST-${data.movementType}/${new Date().getFullYear()}/${String(Date.now()).slice(-5)}`;

      const movement = await tx.logisticsMovement.create({
        data: {
          itemId: item.id,
          movementType: data.movementType,
          quantity: data.quantity,
          stockBefore,
          stockAfter,
          relatedReportId: data.relatedReportId || null,
          sourceOrDestination: data.sourceOrDestination,
          recipientName: data.recipientName || null,
          documentNo: docNo,
          notes: data.notes || null,
          createdById: auth.session.userId,
        },
        include: {
          item: { select: { sku: true, name: true, unit: true, category: true } },
          relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
          createdBy: { select: { name: true, niat: true } },
        },
      });
      return { movement, updatedItem };
    });

    await recordAuditLog({
      actorId: auth.session.userId,
      action: `LOGISTICS_MOVEMENT_${data.movementType}`,
      entityType: 'LOGISTICS_MOVEMENT',
      entityId: result.movement.id,
      details: { sku: result.updatedItem.sku, qty: data.quantity },
      ipAddress: getClientIp(c),
    });

    return c.json(result, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ITEM_NOT_FOUND') return c.json({ error: 'Barang logistik tidak ditemukan.' }, 404);
    if (msg.startsWith('INSUFFICIENT:')) {
      const [, avail, unit] = msg.split(':');
      return c.json({ error: `Stok tidak mencukupi. Tersedia hanya ${avail} ${unit}.` }, 400);
    }
    return c.json({ error: 'Gagal mencatat mutasi stok.' }, 500);
  }
});

// --- Requests (Surat Permohonan Logistik Kelurahan) ---
logisticsRoutes.get('/requests', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;
  const requests = await prisma.logisticsRequest.findMany({
    where: auth.session.role === 'ANGGOTA' ? { userId: auth.session.userId } : undefined,
    include: {
      submitter: { select: { id: true, name: true, niat: true, kecamatan: true } },
      reviewer: { select: { name: true, niat: true } },
      relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return c.json({ requests });
});

logisticsRoutes.post('/requests', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'Format upload tidak valid.' }, 400);

  const kecamatan = String(formData.get('kecamatan') ?? '').trim();
  const kelurahan = String(formData.get('kelurahan') ?? '').trim();
  const letterNumber = String(formData.get('letterNumber') ?? '').trim() || null;
  const letterDateRaw = String(formData.get('letterDate') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim() || null;
  const relatedReportId = String(formData.get('relatedReportId') ?? '').trim() || null;
  const fileEntry = formData.get('file');

  if (!kecamatan || !kelurahan || title.length < 4) {
    return c.json({ error: 'Kecamatan, kelurahan, dan perihal surat wajib diisi.' }, 400);
  }
  if (!(fileEntry instanceof File)) {
    return c.json({ error: 'File surat permohonan wajib diunggah (PDF, JPG, PNG).' }, 400);
  }
  const ext = ALLOWED_MIME_TYPES.get(fileEntry.type.toLowerCase());
  if (!ext) return c.json({ error: 'Format file harus PDF, JPG, JPEG, atau PNG.' }, 400);
  if (fileEntry.size <= 0 || fileEntry.size > MAX_FILE_SIZE_BYTES) {
    return c.json({ error: 'Ukuran file maksimal 5 MB.' }, 400);
  }

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedFileName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, storedFileName), buffer);

  const requestCode = `SRT-LOG-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  const letterDate = letterDateRaw ? new Date(`${letterDateRaw}T00:00:00+07:00`) : null;

  const created = await prisma.logisticsRequest.create({
    data: {
      requestCode,
      userId: auth.session.userId,
      kecamatan,
      kelurahan,
      letterNumber,
      letterDate: letterDate && !Number.isNaN(letterDate.getTime()) ? letterDate : null,
      title,
      description,
      relatedReportId,
      fileName: path.basename(fileEntry.name).slice(0, 180),
      storedFileName,
      fileMime: fileEntry.type.toLowerCase(),
      fileSize: fileEntry.size,
      status: 'SUBMITTED',
    },
    include: { submitter: { select: { id: true, name: true, niat: true, kecamatan: true } } },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_REQUEST_UPLOADED',
    entityType: 'LOGISTICS_REQUEST',
    entityId: created.id,
    details: { requestCode, kelurahan, kecamatan },
    ipAddress: getClientIp(c),
  });

  return c.json({ request: created }, 201);
});

logisticsRoutes.patch('/requests/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = reviewRequestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Status tidak valid.' }, 400);

  const existing = await prisma.logisticsRequest.findUnique({ where: { id } });
  if (!existing) return c.json({ error: 'Surat tidak ditemukan.' }, 404);

  const updated = await prisma.logisticsRequest.update({
    where: { id },
    data: {
      status: parsed.data.status,
      adminNote: parsed.data.adminNote ?? existing.adminNote,
      reviewedById: auth.session.userId,
      reviewedAt: new Date(),
    },
  });

  return c.json({ request: updated });
});

logisticsRoutes.delete('/requests/:id', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  const existing = await prisma.logisticsRequest.findUnique({ where: { id } });
  if (!existing) return c.json({ error: 'Surat tidak ditemukan.' }, 404);

  if (auth.session.role === 'ANGGOTA') {
    if (existing.userId !== auth.session.userId) return c.json({ error: 'Akses ditolak.' }, 403);
    if (existing.status !== 'SUBMITTED') {
      return c.json({ error: 'Surat yang sudah diproses tidak dapat dihapus.' }, 400);
    }
  }

  await prisma.logisticsRequest.delete({ where: { id } });
  await unlink(path.join(UPLOAD_DIR, path.basename(existing.storedFileName))).catch(() => null);
  return c.json({ ok: true });
});

logisticsRoutes.get('/requests/:id/file', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  const record = await prisma.logisticsRequest.findUnique({ where: { id } });
  if (!record) return c.json({ error: 'Berkas surat tidak ditemukan.' }, 404);
  if (auth.session.role === 'ANGGOTA' && record.userId !== auth.session.userId) {
    return c.json({ error: 'Akses ditolak.' }, 403);
  }

  try {
    const fileBuffer = await readFile(path.join(UPLOAD_DIR, path.basename(record.storedFileName)));
    const safeName = record.fileName.replace(/["\r\n]/g, '_');
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': record.fileMime || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return c.json({ error: 'File fisik tidak tersedia di server.' }, 404);
  }
});
