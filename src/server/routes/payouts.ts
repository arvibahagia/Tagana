import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';

const updatePayoutSchema = z.object({
  status: z.enum(['APPROVED', 'PAID']),
  notes: z.string().trim().max(500).optional().nullable(),
  proofUrl: z.string().trim().max(500).optional().nullable(),
});

export const payoutRoutes = new Hono();

payoutRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA', 'ANGGOTA']);
  if (auth.error) return auth.error;

  const status = c.req.query('status')?.trim();
  const mineOnly = auth.session.role === 'ANGGOTA' || c.req.query('mine') === '1';

  const clauses: string[] = ['1=1'];
  const params: string[] = [];
  if (mineOnly) { clauses.push('p.user_id = ?'); params.push(auth.session.userId); }
  if (status === 'PENDING' || status === 'APPROVED' || status === 'PAID') { clauses.push('p.status = ?'); params.push(status); }

  const rows = db
    .prepare(
      `SELECT p.*, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec
       FROM deployment_payouts p
       JOIN users u ON u.id = p.user_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY p.created_at DESC
       LIMIT 200`
    )
    .all(...params) as Array<Record<string, unknown>>;

  return c.json({
    payouts: rows.map((p) => ({
      id: p.id,
      sourceType: p.source_type,
      activityType: p.activity_type,
      amount: p.amount,
      status: p.status,
      proofUrl: p.proof_url,
      notes: p.notes,
      createdAt: p.created_at,
      paidAt: p.paid_at,
      recipient: { name: p.u_name, niat: p.u_niat, kecamatan: p.u_kec },
    })),
  });
});

payoutRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updatePayoutSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Perubahan status pencairan tidak valid.' }, 400);

  const existing = db
    .prepare('SELECT p.*, u.name AS u_name, u.niat AS u_niat FROM deployment_payouts p JOIN users u ON u.id = p.user_id WHERE p.id = ?')
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) return c.json({ error: 'Data uang pengerahan tidak ditemukan.' }, 404);
  if (parsed.data.status === 'APPROVED' && existing.status !== 'PENDING') {
    return c.json({ error: 'Hanya pengajuan PENDING yang dapat disetujui.' }, 400);
  }
  if (parsed.data.status === 'PAID' && existing.status !== 'APPROVED') {
    return c.json({ error: 'Pengajuan harus berstatus APPROVED sebelum dicairkan.' }, 400);
  }

  const ts = nowIso();
  db.exec('BEGIN');
  try {
    if (parsed.data.status === 'APPROVED') {
      db.prepare('UPDATE deployment_payouts SET status = ?, notes = ?, approved_by_id = ?, approved_at = ?, updated_at = ? WHERE id = ?').run(
        'APPROVED', parsed.data.notes ?? (existing.notes as string | null), auth.session.userId, ts, ts, id
      );
    } else {
      db.prepare('UPDATE deployment_payouts SET status = ?, notes = ?, proof_url = ?, paid_by_id = ?, paid_at = ?, updated_at = ? WHERE id = ?').run(
        'PAID', parsed.data.notes ?? (existing.notes as string | null), parsed.data.proofUrl ?? (existing.proof_url as string | null), auth.session.userId, ts, ts, id
      );
      db.prepare(`
        INSERT INTO finance_ledger (id, tx_code, type, category, amount, description, proof_url, payout_id, recorded_by_id, tx_date, created_at)
        VALUES (?, ?, 'EXPENSE', 'Uang Pengerahan Personel', ?, ?, ?, ?, ?, ?, ?)
      `).run(
        genId('ldg'),
        `KAS-OUT-${Date.now().toString().slice(-8)}`,
        Number(existing.amount),
        `Pencairan uang pengerahan ${existing.activity_type} — ${existing.u_name} (${existing.u_niat}).`,
        parsed.data.proofUrl || null,
        id,
        auth.session.userId,
        ts,
        ts
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  recordAuditLog({ actorId: auth.session.userId, action: `PAYOUT_${parsed.data.status}`, entityType: 'DEPLOYMENT_PAYOUT', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ ok: true });
});
