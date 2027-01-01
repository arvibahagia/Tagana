import { Hono } from 'hono';
import { prisma } from '../db';
import { requireRoles, safeJsonParse } from '../auth';

export const auditRoutes = new Hono();

auditRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const logs = await prisma.auditLog.findMany({
    include: { actor: { select: { name: true, niat: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return c.json({
    logs: logs.map((l) => ({
      ...l,
      detailsJson: safeJsonParse<Record<string, unknown> | null>(l.detailsJson, null),
    })),
  });
});
