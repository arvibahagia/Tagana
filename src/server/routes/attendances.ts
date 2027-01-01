import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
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
  const attendances = await prisma.attendance.findMany({
    where: mineOnly ? { userId: auth.session.userId } : undefined,
    include: {
      user: { select: { name: true, niat: true, kecamatan: true } },
      geofence: { select: { name: true, radiusMeters: true } },
    },
    orderBy: { checkInAt: 'desc' },
    take: 100,
  });

  return c.json({ attendances });
});

attendanceRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Data absensi tidak valid.' }, 400);

  const data = parsed.data;
  if (!data.livenessPassed) {
    return c.json({ error: 'Verifikasi active liveness belum terpenuhi.' }, 400);
  }

  const activeZones = await prisma.geofenceZone.findMany({ where: { isActive: true } });
  let nearestZone: (typeof activeZones)[number] | null = null;
  let nearestDistance = 0;
  let withinAny = false;

  if (activeZones.length > 0) {
    let minDistance = Infinity;
    for (const zone of activeZones) {
      const check = evaluateGeofence({ latitude: data.latitude, longitude: data.longitude }, zone);
      if (check.distanceMeters < minDistance) {
        minDistance = check.distanceMeters;
        nearestZone = zone;
      }
      if (check.isWithinRadius) {
        withinAny = true;
        nearestZone = zone;
        minDistance = check.distanceMeters;
        break;
      }
    }
    nearestDistance = minDistance === Infinity ? 0 : minDistance;
  }

  const isEmergency = data.type === 'ASSESSMENT_DARURAT';
  if (activeZones.length > 0 && !withinAny && !isEmergency) {
    return c.json(
      {
        error: `Anda berada di luar radius geofence aktif (${Math.round(
          nearestDistance
        )} m dari ${nearestZone?.name}). Gunakan mode Assessment Darurat jika sedang bertugas di lokasi kejadian.`,
      },
      400
    );
  }

  const attendance = await prisma.attendance.create({
    data: {
      userId: auth.session.userId,
      geofenceId: withinAny ? nearestZone?.id : null,
      type: data.type,
      activityType: isEmergency ? 'ASSESSMENT' : data.activityType,
      latitude: data.latitude,
      longitude: data.longitude,
      distanceMeters: nearestDistance,
      accuracyMeters: data.accuracyMeters ?? null,
      faceScore: data.faceScore,
      livenessPassed: data.livenessPassed,
      antispoofScore: data.antispoofScore,
      engineUsed: data.engineUsed,
      notes: data.notes || null,
      verificationStatus: isEmergency ? 'PENDING' : 'VERIFIED',
    },
    include: { geofence: { select: { name: true, radiusMeters: true } } },
  });

  if (data.type === 'CHECK_IN') {
    await prisma.deploymentPayout.upsert({
      where: {
        userId_sourceType_sourceId: {
          userId: auth.session.userId,
          sourceType: 'ATTENDANCE',
          sourceId: attendance.id,
        },
      },
      update: {},
      create: {
        userId: auth.session.userId,
        sourceType: 'ATTENDANCE',
        sourceId: attendance.id,
        activityType: attendance.activityType,
        amount: STANDARD_DEPLOYMENT_ALLOWANCE,
        status: 'PENDING',
        notes: `Pengajuan otomatis dari absensi ${attendance.activityType}.`,
      },
    });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'ATTENDANCE_RECORDED',
    entityType: 'ATTENDANCE',
    entityId: attendance.id,
    details: { type: data.type, distanceMeters: nearestDistance, engineUsed: data.engineUsed },
    ipAddress: getClientIp(c),
  });

  return c.json({ attendance }, 201);
});
