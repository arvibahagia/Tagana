import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
import { getClientIp, hashPassword, recordAuditLog, requireRoles } from '../auth';

const VALID_ROLES = ['ADMIN_UTAMA', 'ADMIN_BENDAHARA', 'ADMIN_LOGISTIK', 'ADMIN_LAPORAN', 'ANGGOTA'] as const;

const createUserSchema = z.object({
  niat: z.string().trim().min(4),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  password: z.string().min(6),
  role: z.enum(VALID_ROLES).default('ANGGOTA'),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2),
  specialization: z.string().trim().optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2).optional(),
  specialization: z.string().trim().optional().nullable(),
  role: z.enum(VALID_ROLES).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
  resetFace: z.boolean().optional(),
});

export const userRoutes = new Hono();

userRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const q = c.req.query('q')?.trim();
  const kecamatan = c.req.query('kecamatan')?.trim();
  const status = c.req.query('status')?.trim();

  const clauses: string[] = ['u.deleted_at IS NULL'];
  const params: Array<string | number> = [];

  if (kecamatan) {
    clauses.push('u.kecamatan = ?');
    params.push(kecamatan);
  }
  if (status === 'ACTIVE') clauses.push('u.is_active = 1');
  if (status === 'INACTIVE') clauses.push('u.is_active = 0');
  if (q) {
    clauses.push('(u.name LIKE ? OR u.niat LIKE ? OR u.email LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT u.id, u.niat, u.name, u.email, u.role, u.phone, u.kecamatan, u.specialization, u.is_active, u.created_at,
              fp.id AS fp_id, fp.engine_version AS fp_engine, fp.updated_at AS fp_updated
       FROM users u
       LEFT JOIN face_profiles fp ON fp.user_id = u.id
       WHERE ${clauses.join(' AND ')}
       ORDER BY u.role ASC, u.name ASC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  return c.json({
    users: rows.map((r) => ({
      id: r.id,
      niat: r.niat,
      name: r.name,
      email: r.email,
      role: r.role,
      phone: r.phone,
      kecamatan: r.kecamatan,
      specialization: r.specialization,
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
      faceProfile: r.fp_id ? { id: r.fp_id, engineVersion: r.fp_engine, updatedAt: r.fp_updated } : null,
    })),
  });
});

userRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data anggota tidak valid.' }, 400);

  const d = parsed.data;
  const dup = db.prepare('SELECT id FROM users WHERE niat = ? OR email = ?').get(d.niat, d.email);
  if (dup) return c.json({ error: 'NIAT atau Email sudah terdaftar pada sistem.' }, 409);

  const id = genId('usr');
  const ts = nowIso();
  const passwordHash = await hashPassword(d.password);
  db.prepare(`
    INSERT INTO users (id, niat, name, email, password_hash, role, phone, kecamatan, specialization, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, d.niat, d.name, d.email, passwordHash, d.role, d.phone || null, d.kecamatan, d.specialization || null, ts, ts);

  recordAuditLog({ actorId: auth.session.userId, action: 'USER_CREATED', entityType: 'USER', entityId: id, details: { niat: d.niat, role: d.role }, ipAddress: getClientIp(c) });

  return c.json({ user: { id, niat: d.niat, name: d.name, email: d.email, role: d.role, phone: d.phone || null, kecamatan: d.kecamatan, isActive: true } }, 201);
});

userRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data pembaruan tidak valid.' }, 400);

  const target = db.prepare('SELECT id, deleted_at FROM users WHERE id = ?').get(id) as { id: string; deleted_at: string | null } | undefined;
  if (!target || target.deleted_at) return c.json({ error: 'Anggota tidak ditemukan.' }, 404);

  const d = parsed.data;
  const sets: string[] = ['updated_at = ?'];
  const params: Array<string | number | null> = [nowIso()];

  if (d.name !== undefined) { sets.push('name = ?'); params.push(d.name); }
  if (d.email !== undefined) { sets.push('email = ?'); params.push(d.email); }
  if (d.phone !== undefined) { sets.push('phone = ?'); params.push(d.phone); }
  if (d.kecamatan !== undefined) { sets.push('kecamatan = ?'); params.push(d.kecamatan); }
  if (d.specialization !== undefined) { sets.push('specialization = ?'); params.push(d.specialization); }
  if (d.role !== undefined) { sets.push('role = ?'); params.push(d.role); }
  if (d.isActive !== undefined) { sets.push('is_active = ?'); params.push(d.isActive ? 1 : 0); }
  if (d.newPassword) { sets.push('password_hash = ?'); params.push(await hashPassword(d.newPassword)); }

  params.push(id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...params);

  if (d.resetFace) {
    db.prepare('DELETE FROM face_profiles WHERE user_id = ?').run(id);
  }

  recordAuditLog({
    actorId: auth.session.userId,
    action: d.resetFace ? 'USER_FACE_RESET' : d.newPassword ? 'USER_PASSWORD_RESET' : 'USER_UPDATED',
    entityType: 'USER',
    entityId: id,
    ipAddress: getClientIp(c),
  });

  return c.json({ ok: true });
});

userRoutes.delete('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  if (id === auth.session.userId) return c.json({ error: 'Tidak dapat menghapus akun yang sedang aktif.' }, 400);

  const ts = nowIso();
  db.prepare('UPDATE users SET is_active = 0, deleted_at = ?, updated_at = ? WHERE id = ?').run(ts, ts, id);
  recordAuditLog({ actorId: auth.session.userId, action: 'USER_SOFT_DELETED', entityType: 'USER', entityId: id, ipAddress: getClientIp(c) });

  return c.json({ ok: true });
});
