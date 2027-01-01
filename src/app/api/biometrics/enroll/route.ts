import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const enrollSchema = z.object({
  embeddingVector: z.array(z.number().finite()).min(32).max(1024),
  engineVersion: z.string().trim().min(2).max(120),
});

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Vektor biometrik wajah tidak valid.' },
      { status: 400 }
    );
  }

  const profile = await prisma.faceProfile.upsert({
    where: { userId: auth.session.userId },
    update: {
      embeddingVector: parsed.data.embeddingVector,
      engineVersion: parsed.data.engineVersion,
    },
    create: {
      userId: auth.session.userId,
      embeddingVector: parsed.data.embeddingVector,
      engineVersion: parsed.data.engineVersion,
    },
    select: { id: true, engineVersion: true, updatedAt: true },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'FACE_ENROLLED',
    entityType: 'FACE_PROFILE',
    entityId: profile.id,
    details: { engineVersion: profile.engineVersion, dimensions: parsed.data.embeddingVector.length },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ profile }, { status: 201 });
}
