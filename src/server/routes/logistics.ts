import { Hono } from 'hono';
import { z } from 'zod';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { db, genId, nowIso } from '../db';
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
  PANGAN: 'PNG', SANDANG: 'SND', SHELTER: 'SHL', FAMILY_KIT: 'FK', ALAT_RESCUE: 'RSC',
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

logisticsRoutes.get('/items', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;

  const rows = db.prepare('SELECT * FROM logistics_items ORDER BY category ASC, name ASC').all() as Array<Record<string, unknown>>;
  return c.json({
    items: rows.map((i) => ({
      id: i.id,
      sku: i.sku,
      name: i.name,
      category: i.category,
      unit: i.unit,
      currentStock: i.current_stock,
      minStock: i.min_stock,
      nearestExpiryDate: i.nearest_expiry_date,
      location: i.location,
    })),
  });
});

logisticsRoutes.post('/items', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const body = await c.req.json().catch(() => null);
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data barang tidak valid.' }, 400);

  const d = parsed.data;
  const sku = d.sku && d.sku.length >= 2 ? d.sku.toUpperCase() : `LOG-${CATEGORY_CODE[d.category]}-${String(Date.now()).slice(-4)}`;
  if (db.prepare('SELECT id FROM logistics_items WHERE sku = ?').get(sku)) {
    return c.json({ error: `SKU ${sku} sudah terdaftar.` }, 409);
  }

  const id = genId('itm');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO logistics_items (id, sku, name, category, unit, current_stock, min_stock, nearest_expiry_date, location, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, sku, d.name, d.category, d.unit, d.currentStock, d.minStock, d.nearestExpiryDate || null, d.location || 'Gudang Utama Mako', ts, ts);

  recordAuditLog({ actorId: auth.session.userId, action: 'LOGISTICS_ITEM_CREATED', entityType: 'LOGISTICS_ITEM', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ item: { id, sku, ...d } }, 201);
});

logisticsRoutes.get('/movements', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;

  const rows = db
    .prepare(
      `SELECT m.*, i.sku, i.name AS i_name, i.unit, i.category, r.report_code, u.name AS u_name
       FROM logistics_movements m
       JOIN logistics_items i ON i.id = m.item_id
       LEFT JOIN reports r ON r.id = m.related_report_id
       LEFT JOIN users u ON u.id = m.created_by_id
       ORDER BY m.created_at DESC
       LIMIT 250`
    )
    .all() as Array<Record<string, unknown>>;

  return c.json({
    movements: rows.map((m) => ({
      id: m.id,
      movementType: m.movement_type,
      quantity: m.quantity,
      stockBefore: m.stock_before,
      stockAfter: m.stock_after,
      sourceOrDestination: m.source_or_destination,
      recipientName: m.recipient_name,
      documentNo: m.document_no,
      notes: m.notes,
      createdAt: m.created_at,
      item: { sku: m.sku, name: m.i_name, unit: m.unit, category: m.category },
      relatedReport: m.report_code ? { reportCode: m.report_code } : null,
      createdBy: m.u_name ? { name: m.u_name } : null,
    })),
  });
});

logisticsRoutes.post('/movements', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const body = await c.req.json().catch(() => null);
  const parsed = movementSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data mutasi stok tidak valid.' }, 400);

  const d = parsed.data;
  const item = db.prepare('SELECT * FROM logistics_items WHERE id = ?').get(d.itemId) as
    | { id: string; sku: string; current_stock: number; unit: string }
    | undefined;
  if (!item) return c.json({ error: 'Barang tidak ditemukan.' }, 404);

  const stockBefore = item.current_stock;
  let stockAfter = stockBefore;
  if (d.movementType === 'IN') stockAfter = stockBefore + d.quantity;
  else if (d.movementType === 'OUT') {
    if (stockBefore - d.quantity < 0) {
      return c.json({ error: `Stok tidak mencukupi. Tersedia hanya ${stockBefore} ${item.unit}.` }, 400);
    }
    stockAfter = stockBefore - d.quantity;
  } else {
    stockAfter = d.quantity;
  }

  const movId = genId('mov');
  const ts = nowIso();
  const docNo = d.documentNo || `BAST-${d.movementType}/${new Date().getFullYear()}/${String(Date.now()).slice(-5)}`;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE logistics_items SET current_stock = ?, updated_at = ? WHERE id = ?').run(stockAfter, ts, item.id);
    db.prepare(`
      INSERT INTO logistics_movements (id, item_id, movement_type, quantity, stock_before, stock_after, related_report_id, source_or_destination, recipient_name, document_no, notes, created_by_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(movId, item.id, d.movementType, d.quantity, stockBefore, stockAfter, d.relatedReportId || null, d.sourceOrDestination, d.recipientName || null, docNo, d.notes || null, auth.session.userId, ts);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordAuditLog({ actorId: auth.session.userId, action: `LOGISTICS_MOVEMENT_${d.movementType}`, entityType: 'LOGISTICS_MOVEMENT', entityId: movId, ipAddress: getClientIp(c) });
  return c.json({ movement: { id: movId, documentNo: docNo, stockBefore, stockAfter } }, 201);
});

// --- Surat Permohonan Logistik Kelurahan ---
logisticsRoutes.get('/requests', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const isMember = auth.session.role === 'ANGGOTA';
  const sql = `
    SELECT lr.*, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, r.report_code, r.title AS r_title
    FROM logistics_requests lr
    JOIN users u ON u.id = lr.user_id
    LEFT JOIN reports r ON r.id = lr.related_report_id
    ${isMember ? 'WHERE lr.user_id = ?' : ''}
    ORDER BY lr.created_at DESC
    LIMIT 200
  `;
  const rows = (isMember ? db.prepare(sql).all(auth.session.userId) : db.prepare(sql).all()) as Array<Record<string, unknown>>;

  return c.json({
    requests: rows.map((r) => ({
      id: r.id,
      requestCode: r.request_code,
      kecamatan: r.kecamatan,
      kelurahan: r.kelurahan,
      letterNumber: r.letter_number,
      letterDate: r.letter_date,
      title: r.title,
      description: r.description,
      fileName: r.file_name,
      fileMime: r.file_mime,
      fileSize: r.file_size,
      status: r.status,
      adminNote: r.admin_note,
      createdAt: r.created_at,
      submitter: { name: r.u_name, niat: r.u_niat, kecamatan: r.u_kec },
      relatedReport: r.report_code ? { reportCode: r.report_code, title: r.r_title } : null,
    })),
  });
});

logisticsRoutes.post('/requests', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: 'Format upload tidak valid.' }, 400);

  const kecamatan = String(formData.get('kecamatan') ?? '').trim();
  const kelurahan = String(formData.get('kelurahan') ?? '').trim();
  const letterNumber = String(formData.get('letterNumber') ?? '').trim() || null;
  const letterDate = String(formData.get('letterDate') ?? '').trim() || null;
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim() || null;
  const relatedReportId = String(formData.get('relatedReportId') ?? '').trim() || null;
  const fileEntry = formData.get('file');

  if (!kecamatan || !kelurahan || title.length < 4) {
    return c.json({ error: 'Kecamatan, kelurahan, dan perihal wajib diisi.' }, 400);
  }
  if (!(fileEntry instanceof File)) return c.json({ error: 'File surat wajib diunggah.' }, 400);
  const ext = ALLOWED_MIME_TYPES.get(fileEntry.type.toLowerCase());
  if (!ext) return c.json({ error: 'Format file harus PDF, JPG, JPEG, atau PNG.' }, 400);
  if (fileEntry.size <= 0 || fileEntry.size > MAX_FILE_SIZE_BYTES) {
    return c.json({ error: 'Ukuran file maksimal 5 MB.' }, 400);
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedFileName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, storedFileName), Buffer.from(await fileEntry.arrayBuffer()));

  const id = genId('req');
  const ts = nowIso();
  const requestCode = `SRT-LOG-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  const safeName = path.basename(fileEntry.name).slice(0, 180);

  db.prepare(`
    INSERT INTO logistics_requests (id, request_code, user_id, kecamatan, kelurahan, letter_number, letter_date, title, description, related_report_id, file_name, stored_file_name, file_mime, file_size, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, ?)
  `).run(id, requestCode, auth.session.userId, kecamatan, kelurahan, letterNumber, letterDate, title, description, relatedReportId, safeName, storedFileName, fileEntry.type.toLowerCase(), fileEntry.size, ts, ts);

  recordAuditLog({ actorId: auth.session.userId, action: 'LOGISTICS_REQUEST_UPLOADED', entityType: 'LOGISTICS_REQUEST', entityId: id, details: { requestCode, kelurahan }, ipAddress: getClientIp(c) });
  return c.json({ request: { id, requestCode, title, kelurahan, kecamatan, status: 'SUBMITTED' } }, 201);
});

logisticsRoutes.patch('/requests/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = reviewRequestSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Status tidak valid.' }, 400);

  const ts = nowIso();
  db.prepare('UPDATE logistics_requests SET status = ?, admin_note = ?, reviewed_by_id = ?, reviewed_at = ?, updated_at = ? WHERE id = ?').run(
    parsed.data.status, parsed.data.adminNote || null, auth.session.userId, ts, ts, id
  );
  return c.json({ ok: true });
});

logisticsRoutes.delete('/requests/:id', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.error) return auth.error;
  const id = c.req.param('id');
  const row = db.prepare('SELECT user_id, status, stored_file_name FROM logistics_requests WHERE id = ?').get(id) as
    | { user_id: string; status: string; stored_file_name: string }
    | undefined;
  if (!row) return c.json({ error: 'Surat tidak ditemukan.' }, 404);
  if (auth.session.role === 'ANGGOTA') {
    if (row.user_id !== auth.session.userId) return c.json({ error: 'Akses ditolak.' }, 403);
    if (row.status !== 'SUBMITTED') return c.json({ error: 'Surat yang sudah diproses tidak dapat dihapus.' }, 400);
  }
  db.prepare('DELETE FROM logistics_requests WHERE id = ?').run(id);
  await unlink(path.join(UPLOAD_DIR, path.basename(row.stored_file_name))).catch(() => null);
  return c.json({ ok: true });
});

logisticsRoutes.get('/requests/:id/file', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;
  const row = db.prepare('SELECT user_id, file_name, stored_file_name, file_mime FROM logistics_requests WHERE id = ?').get(c.req.param('id')) as
    | { user_id: string; file_name: string; stored_file_name: string; file_mime: string }
    | undefined;
  if (!row) return c.json({ error: 'Berkas tidak ditemukan.' }, 404);
  if (auth.session.role === 'ANGGOTA' && row.user_id !== auth.session.userId) {
    return c.json({ error: 'Akses ditolak.' }, 403);
  }
  try {
    const fileBuffer = await readFile(path.join(UPLOAD_DIR, path.basename(row.stored_file_name)));
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': row.file_mime || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${row.file_name.replace(/["\r\n]/g, '_')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return c.json({ error: 'File fisik tidak tersedia.' }, 404);
  }
});
