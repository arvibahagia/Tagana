import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
import { getClientIp, recordAuditLog, requireRoles } from '../auth';

const enrollSchema = z.object({
  embeddingVector: z.array(z.number().finite()).min(32).max(1024),
  engineVersion: z.string().trim().min(2).max(120),
});

export const biometricRoutes = new Hono();

biometricRoutes.post('/enroll', async (c) => {
  const auth = await requireRoles(c, ['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = enrollSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: 'Vektor biometrik wajah tidak valid.' }, 400);

  const profile = await prisma.faceProfile.upsert({
    where: { userId: auth.session.userId },
    update: {
      embeddingVector: JSON.stringify(parsed.data.embeddingVector),
      engineVersion: parsed.data.engineVersion,
    },
    create: {
      userId: auth.session.userId,
      embeddingVector: JSON.stringify(parsed.data.embeddingVector),
      engineVersion: parsed.data.engineVersion,
    },
    select: { id: true, engineVersion: true, updatedAt: true },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'FACE_ENROLLED',
    entityType: 'FACE_PROFILE',
    entityId: profile.id,
    details: { engineVersion: profile.engineVersion },
    ipAddress: getClientIp(c),
  });

  return c.json({ profile }, 201);
});
