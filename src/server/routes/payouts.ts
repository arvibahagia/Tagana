import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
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

  const payouts = await prisma.deploymentPayout.findMany({
    where: {
      ...(mineOnly ? { userId: auth.session.userId } : {}),
      ...(status === 'PENDING' || status === 'APPROVED' || status === 'PAID' ? { status } : {}),
    },
    include: {
      recipient: { select: { name: true, niat: true, kecamatan: true } },
      approver: { select: { name: true } },
      payer: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return c.json({ payouts });
});

payoutRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updatePayoutSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Perubahan status pencairan tidak valid.' }, 400);

  const existing = await prisma.deploymentPayout.findUnique({
    where: { id },
    include: { recipient: { select: { name: true, niat: true } } },
  });
  if (!existing) return c.json({ error: 'Data uang pengerahan tidak ditemukan.' }, 404);

  if (parsed.data.status === 'APPROVED' && existing.status !== 'PENDING') {
    return c.json({ error: 'Hanya pengajuan berstatus PENDING yang dapat disetujui.' }, 400);
  }
  if (parsed.data.status === 'PAID' && existing.status !== 'APPROVED') {
    return c.json({ error: 'Pengajuan harus berstatus APPROVED sebelum dicairkan (PAID).' }, 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const payout = await tx.deploymentPayout.update({
      where: { id },
      data: {
        status: parsed.data.status,
        notes: parsed.data.notes ?? existing.notes,
        proofUrl: parsed.data.proofUrl ?? existing.proofUrl,
        ...(parsed.data.status === 'APPROVED'
          ? { approvedById: auth.session.userId, approvedAt: new Date() }
          : { paidById: auth.session.userId, paidAt: new Date() }),
      },
      include: { recipient: { select: { name: true, niat: true } } },
    });

    if (parsed.data.status === 'PAID') {
      const txCode = `KAS-OUT-${Date.now().toString().slice(-8)}`;
      await tx.financeLedger.create({
        data: {
          txCode,
          type: 'EXPENSE',
          category: 'Uang Pengerahan Personel',
          amount: payout.amount,
          description: `Pencairan uang pengerahan ${payout.activityType} — ${existing.recipient.name} (${existing.recipient.niat}).`,
          proofUrl: parsed.data.proofUrl || null,
          payoutId: payout.id,
          recordedById: auth.session.userId,
          txDate: new Date(),
        },
      });
    }

    return payout;
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: `PAYOUT_${parsed.data.status}`,
    entityType: 'DEPLOYMENT_PAYOUT',
    entityId: updated.id,
    details: { recipient: existing.recipient.niat, amount: updated.amount },
    ipAddress: getClientIp(c),
  });

  return c.json({ payout: updated });
});
