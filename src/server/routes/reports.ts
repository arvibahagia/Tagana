import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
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

function mapReport(r: Record<string, unknown>) {
  return {
    id: r.id,
    reportCode: r.report_code,
    userId: r.user_id,
    category: r.category,
    title: r.title,
    description: r.description,
    severity: r.severity,
    kecamatan: r.kecamatan,
    kelurahan: r.kelurahan,
    latitude: r.latitude,
    longitude: r.longitude,
    metadataJson: safeJsonParse<Record<string, unknown> | null>(r.metadata_json as string | null, null),
    photosJson: safeJsonParse<string[]>(r.photos_json as string | null, []),
    verificationStatus: r.verification_status,
    verificationNote: r.verification_note,
    reportedAt: r.reported_at,
    author: { id: r.u_id, name: r.u_name, niat: r.u_niat, kecamatan: r.u_kec },
    verifier: r.v_name ? { name: r.v_name, niat: r.v_niat } : null,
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

  const clauses: string[] = ['1=1'];
  const params: Array<string> = [];

  if (mineOnly) { clauses.push('r.user_id = ?'); params.push(auth.session.userId); }
  if (category) { clauses.push('r.category = ?'); params.push(category); }
  if (status) { clauses.push('r.verification_status = ?'); params.push(status); }
  if (kecamatan) { clauses.push('r.kecamatan = ?'); params.push(kecamatan); }
  if (from) { clauses.push('r.reported_at >= ?'); params.push(`${from}T00:00:00.000Z`); }
  if (to) { clauses.push('r.reported_at <= ?'); params.push(`${to}T23:59:59.999Z`); }
  if (q) {
    const like = `%${q}%`;
    clauses.push('(r.title LIKE ? OR r.report_code LIKE ? OR r.kelurahan LIKE ? OR u.name LIKE ?)');
    params.push(like, like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT r.*, u.id AS u_id, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, v.name AS v_name, v.niat AS v_niat
       FROM reports r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN users v ON v.id = r.verified_by_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY r.reported_at DESC
       LIMIT 250`
    )
    .all(...params) as Array<Record<string, unknown>>;

  return c.json({ reports: rows.map(mapReport) });
});

reportRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data laporan tidak lengkap atau tidak valid.' }, 400);

  const d = parsed.data;
  const id = genId('rep');
  const ts = nowIso();
  const prefix = d.category === 'ASSESSMENT' ? 'TGN-ASS' : d.category === 'PIKET' ? 'TGN-PKT' : 'TGN-KEG';
  const reportCode = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

  db.prepare(`
    INSERT INTO reports (id, report_code, user_id, category, title, description, severity, kecamatan, kelurahan, latitude, longitude, metadata_json, photos_json, verification_status, reported_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?)
  `).run(
    id, reportCode, auth.session.userId, d.category, d.title, d.description,
    d.category === 'ASSESSMENT' ? d.severity ?? 'SEDANG' : null,
    d.kecamatan, d.kelurahan, d.latitude, d.longitude,
    d.metadataJson ? JSON.stringify(d.metadataJson) : null,
    JSON.stringify(d.photosJson), ts, ts, ts
  );

  recordAuditLog({ actorId: auth.session.userId, action: 'REPORT_SUBMITTED', entityType: 'REPORT', entityId: id, details: { reportCode, category: d.category }, ipAddress: getClientIp(c) });

  const row = db
    .prepare('SELECT r.*, u.id AS u_id, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, NULL AS v_name, NULL AS v_niat FROM reports r JOIN users u ON u.id = r.user_id WHERE r.id = ?')
    .get(id) as Record<string, unknown>;

  return c.json({ report: mapReport(row) }, 201);
});

reportRoutes.get('/:id', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const row = db
    .prepare('SELECT r.*, u.id AS u_id, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, v.name AS v_name, v.niat AS v_niat FROM reports r JOIN users u ON u.id = r.user_id LEFT JOIN users v ON v.id = r.verified_by_id WHERE r.id = ?')
    .get(c.req.param('id')) as Record<string, unknown> | undefined;

  if (!row) return c.json({ error: 'Laporan tidak ditemukan.' }, 404);
  if (auth.session.role === 'ANGGOTA' && row.user_id !== auth.session.userId) {
    return c.json({ error: 'Akses ditolak.' }, 403);
  }
  return c.json({ report: mapReport(row) });
});

reportRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_LAPORAN']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Status verifikasi tidak valid.' }, 400);

  const existing = db.prepare('SELECT id, user_id, category, report_code FROM reports WHERE id = ?').get(id) as
    | { id: string; user_id: string; category: string; report_code: string }
    | undefined;
  if (!existing) return c.json({ error: 'Laporan tidak ditemukan.' }, 404);

  const ts = nowIso();
  db.prepare(`
    UPDATE reports SET verification_status = ?, verification_note = ?, verified_by_id = ?, verified_at = ?, updated_at = ?
    WHERE id = ?
  `).run(parsed.data.verificationStatus, parsed.data.verificationNote || null, auth.session.userId, ts, ts, id);

  if (parsed.data.verificationStatus === 'VERIFIED') {
    db.prepare(`
      INSERT OR IGNORE INTO deployment_payouts (id, user_id, source_type, source_id, activity_type, amount, status, notes, created_at, updated_at)
      VALUES (?, ?, 'REPORT', ?, ?, ?, 'PENDING', ?, ?, ?)
    `).run(genId('pay'), existing.user_id, existing.id, existing.category, STANDARD_DEPLOYMENT_ALLOWANCE, `Otomatis diajukan dari laporan terverifikasi ${existing.report_code}.`, ts, ts);
  }

  recordAuditLog({ actorId: auth.session.userId, action: 'REPORT_VERIFIED', entityType: 'REPORT', entityId: id, details: { status: parsed.data.verificationStatus }, ipAddress: getClientIp(c) });

  const row = db
    .prepare('SELECT r.*, u.id AS u_id, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, v.name AS v_name, v.niat AS v_niat FROM reports r JOIN users u ON u.id = r.user_id LEFT JOIN users v ON v.id = r.verified_by_id WHERE r.id = ?')
    .get(id) as Record<string, unknown>;

  return c.json({ report: mapReport(row) });
});
