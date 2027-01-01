import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';

const ledgerSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().trim().min(2).max(120),
  amount: z.number().int().positive().max(1_000_000_000),
  description: z.string().trim().min(4).max(500),
  proofUrl: z.string().trim().max(500).optional().nullable(),
  txDate: z.string().optional(),
});

export const ledgerRoutes = new Hono();

ledgerRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const rows = db
    .prepare('SELECT * FROM finance_ledger ORDER BY tx_date DESC, created_at DESC LIMIT 250')
    .all() as Array<Record<string, unknown>>;

  const entries = rows.map((r) => ({
    id: r.id,
    txCode: r.tx_code,
    type: r.type as 'INCOME' | 'EXPENSE',
    category: r.category,
    amount: Number(r.amount),
    description: r.description,
    proofUrl: r.proof_url,
    txDate: r.tx_date,
  }));

  const totalIncome = entries.filter((e) => e.type === 'INCOME').reduce((s, e) => s + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === 'EXPENSE').reduce((s, e) => s + e.amount, 0);

  return c.json({ entries, summary: { totalIncome, totalExpense, balance: totalIncome - totalExpense } });
});

ledgerRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = ledgerSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data transaksi kas tidak valid.' }, 400);

  const id = genId('ldg');
  const ts = nowIso();
  const txCode = `KAS-${parsed.data.type === 'INCOME' ? 'IN' : 'OUT'}-${Date.now().toString().slice(-8)}`;

  db.prepare(`
    INSERT INTO finance_ledger (id, tx_code, type, category, amount, description, proof_url, recorded_by_id, tx_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, txCode, parsed.data.type, parsed.data.category, parsed.data.amount, parsed.data.description, parsed.data.proofUrl || null, auth.session.userId, parsed.data.txDate || ts, ts);

  recordAuditLog({ actorId: auth.session.userId, action: 'LEDGER_ENTRY_CREATED', entityType: 'FINANCE_LEDGER', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ entry: { id, txCode, ...parsed.data, txDate: parsed.data.txDate || ts } }, 201);
});
