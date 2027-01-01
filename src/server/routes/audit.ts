import { Hono } from 'hono';
import { db } from '../db';
import { requireRoles, safeJsonParse } from '../auth';

export const auditRoutes = new Hono();

auditRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA']);
  if (auth.error) return auth.error;

  const rows = db
    .prepare(
      `SELECT a.*, u.name AS u_name, u.niat AS u_niat, u.role AS u_role
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT 200`
    )
    .all() as Array<Record<string, unknown>>;

  return c.json({
    logs: rows.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entity_type,
      entityId: l.entity_id,
      ipAddress: l.ip_address,
      createdAt: l.created_at,
      detailsJson: safeJsonParse<Record<string, unknown> | null>(l.details_json as string | null, null),
      actor: l.u_name ? { name: l.u_name, niat: l.u_niat, role: l.u_role } : null,
    })),
  });
});
