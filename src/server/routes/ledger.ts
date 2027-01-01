import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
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

  const entries = await prisma.financeLedger.findMany({
    include: { recordedBy: { select: { name: true, niat: true } } },
    orderBy: [{ txDate: 'desc' }, { createdAt: 'desc' }],
    take: 250,
  });

  const totalIncome = entries.filter((e) => e.type === 'INCOME').reduce((s, e) => s + e.amount, 0);
  const totalExpense = entries.filter((e) => e.type === 'EXPENSE').reduce((s, e) => s + e.amount, 0);

  return c.json({
    entries,
    summary: { totalIncome, totalExpense, balance: totalIncome - totalExpense },
  });
});

ledgerRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = ledgerSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data transaksi kas tidak valid.' }, 400);

  const txCode = `KAS-${parsed.data.type === 'INCOME' ? 'IN' : 'OUT'}-${Date.now().toString().slice(-8)}`;
  const created = await prisma.financeLedger.create({
    data: {
      txCode,
      type: parsed.data.type,
      category: parsed.data.category,
      amount: parsed.data.amount,
      description: parsed.data.description,
      proofUrl: parsed.data.proofUrl || null,
      recordedById: auth.session.userId,
      txDate: parsed.data.txDate ? new Date(parsed.data.txDate) : new Date(),
    },
    include: { recordedBy: { select: { name: true, niat: true } } },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LEDGER_ENTRY_CREATED',
    entityType: 'FINANCE_LEDGER',
    entityId: created.id,
    details: { txCode: created.txCode, type: created.type, amount: created.amount },
    ipAddress: getClientIp(c),
  });

  return c.json({ entry: created }, 201);
});
