import { Hono } from 'hono';
import { z } from 'zod';
import { db, genId, nowIso } from '../db';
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

  const ts = nowIso();
  const existing = db.prepare('SELECT id FROM face_profiles WHERE user_id = ?').get(auth.session.userId) as { id: string } | undefined;
  const id = existing?.id || genId('fp');

  if (existing) {
    db.prepare('UPDATE face_profiles SET embedding_vector = ?, engine_version = ?, updated_at = ? WHERE user_id = ?').run(
      JSON.stringify(parsed.data.embeddingVector),
      parsed.data.engineVersion,
      ts,
      auth.session.userId
    );
  } else {
    db.prepare('INSERT INTO face_profiles (id, user_id, embedding_vector, engine_version, updated_at) VALUES (?, ?, ?, ?, ?)').run(
      id,
      auth.session.userId,
      JSON.stringify(parsed.data.embeddingVector),
      parsed.data.engineVersion,
      ts
    );
  }

  recordAuditLog({ actorId: auth.session.userId, action: 'FACE_ENROLLED', entityType: 'FACE_PROFILE', entityId: id, ipAddress: getClientIp(c) });
  return c.json({ profile: { id, engineVersion: parsed.data.engineVersion, updatedAt: ts } }, 201);
});
