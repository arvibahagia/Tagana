import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LogisticsCategory } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const itemSchema = z.object({
  sku: z.string().trim().min(2).max(50).optional(),
  name: z.string().trim().min(2).max(160),
  category: z.nativeEnum(LogisticsCategory),
  unit: z.string().trim().min(1).max(60),
  currentStock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(10),
  nearestExpiryDate: z.string().optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
});

const CATEGORY_CODE: Record<LogisticsCategory, string> = {
  PANGAN: 'PNG',
  SANDANG: 'SND',
  SHELTER: 'SHL',
  FAMILY_KIT: 'FK',
  ALAT_RESCUE: 'RSC',
};

export async function GET() {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const items = await prisma.logisticsItem.findMany({
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_LOGISTIK']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data barang logistik tidak valid.' }, { status: 400 });
  }

  const sku =
    parsed.data.sku && parsed.data.sku.length >= 2
      ? parsed.data.sku.toUpperCase()
      : `LOG-${CATEGORY_CODE[parsed.data.category]}-${String(Date.now()).slice(-4)}`;

  const existing = await prisma.logisticsItem.findUnique({ where: { sku } });
  if (existing) {
    return NextResponse.json({ error: `SKU ${sku} sudah terdaftar.` }, { status: 409 });
  }

  const created = await prisma.logisticsItem.create({
    data: {
      sku,
      name: parsed.data.name,
      category: parsed.data.category,
      unit: parsed.data.unit,
      currentStock: parsed.data.currentStock,
      minStock: parsed.data.minStock,
      nearestExpiryDate: parsed.data.nearestExpiryDate
        ? new Date(parsed.data.nearestExpiryDate)
        : null,
      location: parsed.data.location || 'Gudang Utama Mako',
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_ITEM_CREATED',
    entityType: 'LOGISTICS_ITEM',
    entityId: created.id,
    details: { sku: created.sku, name: created.name, currentStock: created.currentStock },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ item: created }, { status: 201 });
}
