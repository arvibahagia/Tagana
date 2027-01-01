import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';
import { evaluateGeofence } from '../../lib/geofence';
import { STANDARD_DEPLOYMENT_ALLOWANCE } from '../../lib/format';

const attendanceSchema = z.object({
  type: z.enum(['CHECK_IN', 'CHECK_OUT', 'ASSESSMENT_DARURAT']),
  activityType: z.enum(['PIKET', 'ASSESSMENT', 'KEGIATAN']).default('PIKET'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(5000).optional().nullable(),
  faceScore: z.number().min(0).max(1),
  livenessPassed: z.boolean(),
  antispoofScore: z.number().min(0).max(1),
  engineUsed: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const attendanceRoutes = new Hono();

attendanceRoutes.get('/', async (c) => {
  const auth = await requireRoles(c);
  if (auth.error) return auth.error;

  const mineOnly = c.req.query('mine') === '1' || auth.session.role === 'ANGGOTA';
  const sql = `
    SELECT a.*, u.name AS u_name, u.niat AS u_niat, u.kecamatan AS u_kec, g.name AS g_name, g.radius_meters AS g_rad
    FROM attendances a
    JOIN users u ON u.id = a.user_id
    LEFT JOIN geofence_zones g ON g.id = a.geofence_id
    ${mineOnly ? 'WHERE a.user_id = ?' : ''}
    ORDER BY a.check_in_at DESC
    LIMIT 100
  `;
  const rows = (mineOnly ? db.prepare(sql).all(auth.session.userId) : db.prepare(sql).all()) as Array<Record<string, unknown>>;

  return c.json({
    attendances: rows.map((r) => ({
      id: r.id,
      type: r.type,
      activityType: r.activity_type,
      checkInAt: r.check_in_at,
      latitude: r.latitude,
      longitude: r.longitude,
      distanceMeters: r.distance_meters,
      faceScore: r.face_score,
      livenessPassed: Boolean(r.liveness_passed),
      antispoofScore: r.antispoof_score,
      engineUsed: r.engine_used,
      notes: r.notes,
      verificationStatus: r.verification_status,
      user: { name: r.u_name, niat: r.u_niat, kecamatan: r.u_kec },
      geofence: r.g_name ? { name: r.g_name, radiusMeters: r.g_rad } : null,
    })),
  });
});

attendanceRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data absensi tidak valid.' }, 400);

  const data = parsed.data;
  if (!data.livenessPassed) return c.json({ error: 'Verifikasi active liveness belum terpenuhi.' }, 400);

  const zones = db.prepare('SELECT id, name, latitude, longitude, radius_meters FROM geofence_zones WHERE is_active = 1').all() as Array<{
    id: string; name: string; latitude: number; longitude: number; radius_meters: number;
  }>;

  let nearestZone: (typeof zones)[number] | null = null;
  let nearestDistance = 0;
  let withinAny = false;

  if (zones.length > 0) {
    let minDistance = Infinity;
    for (const z of zones) {
      const check = evaluateGeofence(
        { latitude: data.latitude, longitude: data.longitude },
        { name: z.name, latitude: z.latitude, longitude: z.longitude, radiusMeters: z.radius_meters }
      );
      if (check.distanceMeters < minDistance) {
        minDistance = check.distanceMeters;
        nearestZone = z;
      }
      if (check.isWithinRadius) {
        withinAny = true;
        nearestZone = z;
        minDistance = check.distanceMeters;
        break;
      }
    }
    nearestDistance = minDistance === Infinity ? 0 : minDistance;
  }

  const isEmergency = data.type === 'ASSESSMENT_DARURAT';
  if (zones.length > 0 && !withinAny && !isEmergency) {
    return c.json({ error: `Anda berada di luar radius geofence aktif (${Math.round(nearestDistance)} m). Gunakan mode Assessment Darurat jika bertugas di lapangan.` }, 400);
  }

  const id = genId('att');
  const ts = nowIso();
  const actType = isEmergency ? 'ASSESSMENT' : data.activityType;
  const verStatus = isEmergency ? 'PENDING' : 'VERIFIED';

  db.prepare(`
    INSERT INTO attendances (id, user_id, geofence_id, type, activity_type, check_in_at, latitude, longitude, distance_meters, accuracy_meters, face_score, liveness_passed, antispoof_score, engine_used, notes, verification_status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, auth.session.userId, withinAny ? nearestZone?.id ?? null : null, data.type, actType, ts,
    data.latitude, data.longitude, nearestDistance, data.accuracyMeters ?? null, data.faceScore,
    data.livenessPassed ? 1 : 0, data.antispoofScore, data.engineUsed, data.notes || null, verStatus, ts
  );

  if (data.type === 'CHECK_IN') {
    db.prepare(`
      INSERT OR IGNORE INTO deployment_payouts (id, user_id, source_type, source_id, activity_type, amount, status, notes, created_at, updated_at)
      VALUES (?, ?, 'ATTENDANCE', ?, ?, ?, 'PENDING', ?, ?, ?)
    `).run(genId('pay'), auth.session.userId, id, actType, STANDARD_DEPLOYMENT_ALLOWANCE, `Pengajuan otomatis dari absensi ${actType}.`, ts, ts);
  }

  recordAuditLog({ actorId: auth.session.userId, action: 'ATTENDANCE_RECORDED', entityType: 'ATTENDANCE', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ attendance: { id, type: data.type, distanceMeters: nearestDistance, verificationStatus: verStatus } }, 201);
});
