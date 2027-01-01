import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LogisticsCategory } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const updateItemSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: z.nativeEnum(LogisticsCategory).optional(),
  unit: z.string().trim().min(1).max(60).optional(),
  minStock: z.number().int().min(0).optional(),
  nearestExpiryDate: z.string().optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = updateItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data pembaruan barang tidak valid.' }, { status: 400 });
  }

  const updated = await prisma.logisticsItem.update({
    where: { id: params.id },
    data: {
      ...parsed.data,
      nearestExpiryDate:
        parsed.data.nearestExpiryDate === undefined
          ? undefined
          : parsed.data.nearestExpiryDate
          ? new Date(parsed.data.nearestExpiryDate)
          : null,
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_ITEM_UPDATED',
    entityType: 'LOGISTICS_ITEM',
    entityId: updated.id,
    details: { sku: updated.sku },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const existing = await prisma.logisticsItem.findUnique({ where: { id: params.id } });
  if (!existing) {
    return NextResponse.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
  }

  await prisma.logisticsItem.delete({ where: { id: params.id } });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_ITEM_DELETED',
    entityType: 'LOGISTICS_ITEM',
    entityId: params.id,
    details: { sku: existing.sku, name: existing.name },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}
