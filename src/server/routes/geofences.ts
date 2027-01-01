import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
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

  const rows = db.prepare('SELECT * FROM geofence_zones ORDER BY is_active DESC, created_at DESC').all() as Array<Record<string, unknown>>;
  return c.json({
    zones: rows.map((z) => ({
      id: z.id,
      name: z.name,
      address: z.address,
      latitude: z.latitude,
      longitude: z.longitude,
      radiusMeters: z.radius_meters,
      isActive: Boolean(z.is_active),
    })),
  });
});

geofenceRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Konfigurasi geofence tidak valid.' }, 400);

  const id = genId('zone');
  const ts = nowIso();
  const d = parsed.data;
  db.prepare(`
    INSERT INTO geofence_zones (id, name, address, latitude, longitude, radius_meters, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, d.name, d.address || null, d.latitude, d.longitude, d.radiusMeters, d.isActive ? 1 : 0, ts, ts);

  recordAuditLog({ actorId: auth.session.userId, action: 'GEOFENCE_CREATED', entityType: 'GEOFENCE', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ zone: { id, ...d } }, 201);
});

geofenceRoutes.patch('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = zoneSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) return c.json({ error: 'ID dan data geofence wajib valid.' }, 400);

  const d = parsed.data;
  db.prepare(`
    UPDATE geofence_zones SET name = ?, address = ?, latitude = ?, longitude = ?, radius_meters = ?, is_active = ?, updated_at = ?
    WHERE id = ?
  `).run(d.name, d.address || null, d.latitude, d.longitude, d.radiusMeters, d.isActive ? 1 : 0, nowIso(), d.id!);

  recordAuditLog({ actorId: auth.session.userId, action: 'GEOFENCE_UPDATED', entityType: 'GEOFENCE', entityId: d.id!, ipAddress: getClientIp(c) });
  return c.json({ zone: d });
});
