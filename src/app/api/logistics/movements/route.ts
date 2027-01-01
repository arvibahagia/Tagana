import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MovementType } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const movementSchema = z.object({
  itemId: z.string().min(1),
  movementType: z.nativeEnum(MovementType),
  quantity: z.number().int().positive('Jumlah harus lebih dari 0.'),
  relatedReportId: z.string().optional().nullable(),
  sourceOrDestination: z.string().trim().min(2).max(200),
  recipientName: z.string().trim().max(160).optional().nullable(),
  documentNo: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function GET() {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const movements = await prisma.logisticsMovement.findMany({
    include: {
      item: { select: { sku: true, name: true, unit: true, category: true } },
      relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
      createdBy: { select: { name: true, niat: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 250,
  });

  return NextResponse.json({ movements });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = movementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data transaksi mutasi stok tidak valid.' }, { status: 400 });
  }

  const data = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.logisticsItem.findUnique({ where: { id: data.itemId } });
      if (!item) {
        throw new Error('ITEM_NOT_FOUND');
      }

      const stockBefore = item.currentStock;
      let stockAfter = stockBefore;

      if (data.movementType === MovementType.IN) {
        stockAfter = stockBefore + data.quantity;
      } else if (data.movementType === MovementType.OUT) {
        if (stockBefore - data.quantity < 0) {
          throw new Error(`INSUFFICIENT_STOCK:${stockBefore}:${item.unit}`);
        }
        stockAfter = stockBefore - data.quantity;
      } else {
        stockAfter = data.quantity;
      }

      const updatedItem = await tx.logisticsItem.update({
        where: { id: item.id },
        data: { currentStock: stockAfter },
      });

      const docNo =
        data.documentNo && data.documentNo.length > 0
          ? data.documentNo
          : `BAST-${data.movementType}/${new Date().getFullYear()}/${String(Date.now()).slice(-5)}`;

      const movement = await tx.logisticsMovement.create({
        data: {
          itemId: item.id,
          movementType: data.movementType,
          quantity: data.quantity,
          stockBefore,
          stockAfter,
          relatedReportId: data.relatedReportId || null,
          sourceOrDestination: data.sourceOrDestination,
          recipientName: data.recipientName || null,
          documentNo: docNo,
          notes: data.notes || null,
          createdById: auth.session.userId,
        },
        include: {
          item: { select: { sku: true, name: true, unit: true, category: true } },
          relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
          createdBy: { select: { name: true, niat: true } },
        },
      });

      return { movement, updatedItem };
    });

    await recordAuditLog({
      actorId: auth.session.userId,
      action: `LOGISTICS_MOVEMENT_${data.movementType}`,
      entityType: 'LOGISTICS_MOVEMENT',
      entityId: result.movement.id,
      details: {
        sku: result.updatedItem.sku,
        qty: data.quantity,
        stockAfter: result.updatedItem.currentStock,
        documentNo: result.movement.documentNo,
      },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ITEM_NOT_FOUND') {
      return NextResponse.json({ error: 'Barang logistik tidak ditemukan.' }, { status: 404 });
    }
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      const [, avail, unit] = msg.split(':');
      return NextResponse.json(
        { error: `Stok tidak mencukupi. Sisa stok tersedia hanya ${avail} ${unit}.` },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: 'Gagal mencatat mutasi stok.' }, { status: 500 });
  }
}
