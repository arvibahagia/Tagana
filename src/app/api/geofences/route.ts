import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const zoneSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(3),
  address: z.string().trim().optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(20).max(5000),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const auth = await requireApiRoles();
  if (auth.errorResponse) return auth.errorResponse;

  const zones = await prisma.geofenceZone.findMany({
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ zones });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Konfigurasi geofence tidak valid.' }, { status: 400 });
  }

  const created = await prisma.geofenceZone.create({
    data: {
      name: parsed.data.name,
      address: parsed.data.address || null,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      radiusMeters: parsed.data.radiusMeters,
      isActive: parsed.data.isActive,
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'GEOFENCE_CREATED',
    entityType: 'GEOFENCE',
    entityId: created.id,
    details: { name: created.name, radiusMeters: created.radiusMeters },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ zone: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: 'ID dan data geofence wajib valid.' }, { status: 400 });
  }

  const updated = await prisma.geofenceZone.update({
    where: { id: parsed.data.id },
    data: {
      name: parsed.data.name,
      address: parsed.data.address || null,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      radiusMeters: parsed.data.radiusMeters,
      isActive: parsed.data.isActive,
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'GEOFENCE_UPDATED',
    entityType: 'GEOFENCE',
    entityId: updated.id,
    details: { name: updated.name, radiusMeters: updated.radiusMeters, isActive: updated.isActive },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ zone: updated });
}
