import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ActivityType, AttendanceType, PayoutSourceType, VerificationStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';
import { evaluateGeofence } from '@/lib/geofence';
import { STANDARD_DEPLOYMENT_ALLOWANCE } from '@/lib/format';

const attendanceSchema = z.object({
  type: z.nativeEnum(AttendanceType),
  activityType: z.nativeEnum(ActivityType).default(ActivityType.PIKET),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().min(0).max(5000).optional().nullable(),
  faceScore: z.number().min(0).max(1),
  livenessPassed: z.boolean(),
  antispoofScore: z.number().min(0).max(1),
  engineUsed: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function GET(request: Request) {
  const auth = await requireApiRoles();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const mineOnly = searchParams.get('mine') === '1' || auth.session.role === 'ANGGOTA';

  const attendances = await prisma.attendance.findMany({
    where: mineOnly ? { userId: auth.session.userId } : undefined,
    include: {
      user: { select: { name: true, niat: true, kecamatan: true } },
      geofence: { select: { name: true, radiusMeters: true } },
    },
    orderBy: { checkInAt: 'desc' },
    take: 100,
  });

  return NextResponse.json({ attendances });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = attendanceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Data absensi tidak valid.' }, { status: 400 });
  }

  const data = parsed.data;
  if (!data.livenessPassed) {
    return NextResponse.json(
      { error: 'Verifikasi active liveness belum terpenuhi.' },
      { status: 400 }
    );
  }

  // Evaluasi geofence aktif di server
  const activeZones = await prisma.geofenceZone.findMany({ where: { isActive: true } });
  let nearestZone: (typeof activeZones)[number] | null = null;
  let nearestDistance = 0;
  let withinAny = false;

  if (activeZones.length > 0) {
    let minDistance = Infinity;
    for (const zone of activeZones) {
      const check = evaluateGeofence(
        { latitude: data.latitude, longitude: data.longitude },
        zone
      );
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

  const isEmergency = data.type === AttendanceType.ASSESSMENT_DARURAT;

  if (activeZones.length > 0 && !withinAny && !isEmergency) {
    return NextResponse.json(
      {
        error: `Anda berada di luar radius geofence aktif (${Math.round(
          nearestDistance
        )} m dari ${nearestZone?.name}). Gunakan mode Assessment Darurat jika sedang bertugas di lokasi kejadian.`,
      },
      { status: 400 }
    );
  }

  const attendance = await prisma.attendance.create({
    data: {
      userId: auth.session.userId,
      geofenceId: withinAny ? nearestZone?.id : null,
      type: data.type,
      activityType: isEmergency ? ActivityType.ASSESSMENT : data.activityType,
      latitude: data.latitude,
      longitude: data.longitude,
      distanceMeters: nearestDistance,
      accuracyMeters: data.accuracyMeters ?? null,
      faceScore: data.faceScore,
      livenessPassed: data.livenessPassed,
      antispoofScore: data.antispoofScore,
      engineUsed: data.engineUsed,
      notes: data.notes || null,
      verificationStatus: isEmergency ? VerificationStatus.PENDING : VerificationStatus.VERIFIED,
    },
    include: {
      geofence: { select: { name: true, radiusMeters: true } },
    },
  });

  // Auto-propose uang pengerahan Rp 150.000 pada check-in terverifikasi (anti-klaim ganda)
  if (data.type === AttendanceType.CHECK_IN) {
    await prisma.deploymentPayout.upsert({
      where: {
        userId_sourceType_sourceId: {
          userId: auth.session.userId,
          sourceType: PayoutSourceType.ATTENDANCE,
          sourceId: attendance.id,
        },
      },
      update: {},
      create: {
        userId: auth.session.userId,
        sourceType: PayoutSourceType.ATTENDANCE,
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
    details: {
      type: data.type,
      distanceMeters: nearestDistance,
      engineUsed: data.engineUsed,
      withinGeofence: withinAny,
    },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ attendance }, { status: 201 });
}
