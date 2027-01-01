import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LedgerType } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const ledgerSchema = z.object({
  type: z.nativeEnum(LedgerType),
  category: z.string().trim().min(2).max(120),
  amount: z.number().int().positive().max(1_000_000_000),
  description: z.string().trim().min(4).max(500),
  proofUrl: z.string().trim().max(500).optional().nullable(),
  txDate: z.string().optional(),
});

export async function GET() {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const entries = await prisma.financeLedger.findMany({
    include: {
      recordedBy: { select: { name: true, niat: true } },
    },
    orderBy: [{ txDate: 'desc' }, { createdAt: 'desc' }],
    take: 250,
  });

  const totalIncome = entries
    .filter((e) => e.type === 'INCOME')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = entries
    .filter((e) => e.type === 'EXPENSE')
    .reduce((sum, e) => sum + e.amount, 0);

  return NextResponse.json({
    entries,
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = ledgerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data transaksi kas tidak valid.' }, { status: 400 });
  }

  const txCode = `KAS-${parsed.data.type === 'INCOME' ? 'IN' : 'OUT'}-${Date.now()
    .toString()
    .slice(-8)}`;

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
    include: {
      recordedBy: { select: { name: true, niat: true } },
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LEDGER_ENTRY_CREATED',
    entityType: 'FINANCE_LEDGER',
    entityId: created.id,
    details: { txCode: created.txCode, type: created.type, amount: created.amount },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ entry: created }, { status: 201 });
}
