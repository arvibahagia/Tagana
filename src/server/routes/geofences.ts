import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';

const zoneSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(3),
  address: z.string().trim().optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(20).max(5000),
  isActive: z.boolean().default(true),
});

export const geofenceRoutes = new Hono();

geofenceRoutes.get('/', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const zones = await prisma.geofenceZone.findMany({
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });
  return c.json({ zones });
});

geofenceRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Konfigurasi geofence tidak valid.' }, 400);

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
    ipAddress: getClientIp(c),
  });

  return c.json({ zone: created }, 201);
});

geofenceRoutes.patch('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return c.json({ error: 'ID dan data geofence wajib valid.' }, 400);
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
    details: { name: updated.name, radiusMeters: updated.radiusMeters },
    ipAddress: getClientIp(c),
  });

  return c.json({ zone: updated });
});
