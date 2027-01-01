import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LedgerType, PayoutStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const updatePayoutSchema = z.object({
  status: z.enum(['APPROVED', 'PAID']),
  notes: z.string().trim().max(500).optional().nullable(),
  proofUrl: z.string().trim().max(500).optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = updatePayoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Perubahan status pencairan tidak valid.' }, { status: 400 });
  }

  const existing = await prisma.deploymentPayout.findUnique({
    where: { id: params.id },
    include: { recipient: { select: { name: true, niat: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Data uang pengerahan tidak ditemukan.' }, { status: 404 });
  }

  // Validasi alur status linear: PENDING -> APPROVED -> PAID
  if (parsed.data.status === 'APPROVED' && existing.status !== PayoutStatus.PENDING) {
    return NextResponse.json(
      { error: 'Hanya pengajuan berstatus PENDING yang dapat disetujui.' },
      { status: 400 }
    );
  }
  if (parsed.data.status === 'PAID' && existing.status !== PayoutStatus.APPROVED) {
    return NextResponse.json(
      { error: 'Pengajuan harus berstatus APPROVED sebelum dicairkan (PAID).' },
      { status: 400 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const payout = await tx.deploymentPayout.update({
      where: { id: params.id },
      data: {
        status: parsed.data.status,
        notes: parsed.data.notes ?? existing.notes,
        proofUrl: parsed.data.proofUrl ?? existing.proofUrl,
        ...(parsed.data.status === 'APPROVED'
          ? { approvedById: auth.session.userId, approvedAt: new Date() }
          : { paidById: auth.session.userId, paidAt: new Date() }),
      },
      include: {
        recipient: { select: { name: true, niat: true } },
      },
    });

    // Otomatis catat pengeluaran di Buku Kas saat status berubah menjadi PAID
    if (parsed.data.status === 'PAID') {
      const txCode = `KAS-OUT-${Date.now().toString().slice(-8)}`;
      await tx.financeLedger.create({
        data: {
          txCode,
          type: LedgerType.EXPENSE,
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
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ payout: updated });
}
