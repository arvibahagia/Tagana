import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../db';
import { getClientIp, hashPassword, recordAuditLog, requireRoles } from '../auth';

const VALID_ROLES = ['ADMIN_UTAMA', 'ADMIN_BENDAHARA', 'ADMIN_LOGISTIK', 'ADMIN_LAPORAN', 'ANGGOTA'] as const;

const createUserSchema = z.object({
  niat: z.string().trim().min(4),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  password: z.string().min(6),
  role: z.enum(VALID_ROLES).default('ANGGOTA'),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2),
  specialization: z.string().trim().optional().nullable(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().optional().nullable(),
  kecamatan: z.string().trim().min(2).optional(),
  specialization: z.string().trim().optional().nullable(),
  role: z.enum(VALID_ROLES).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
  resetFace: z.boolean().optional(),
});

export const userRoutes = new Hono();

userRoutes.get('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const q = c.req.query('q')?.trim();
  const kecamatan = c.req.query('kecamatan')?.trim();
  const status = c.req.query('status')?.trim();

  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      ...(kecamatan ? { kecamatan } : {}),
      ...(status === 'ACTIVE' ? { isActive: true } : status === 'INACTIVE' ? { isActive: false } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { niat: { contains: q } },
              { email: { contains: q } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      niat: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      kecamatan: true,
      specialization: true,
      isActive: true,
      createdAt: true,
      faceProfile: { select: { id: true, engineVersion: true, updatedAt: true } },
    },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });

  return c.json({ users });
});

userRoutes.post('/', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const body = await c.req.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Data anggota tidak valid.' }, 400);
  }

  const { password, ...rest } = parsed.data;
  const existing = await prisma.user.findFirst({
    where: { OR: [{ niat: rest.niat }, { email: rest.email }] },
  });
  if (existing) {
    return c.json({ error: 'NIAT atau Email sudah terdaftar pada sistem.' }, 409);
  }

  const passwordHash = await hashPassword(password);
  const created = await prisma.user.create({
    data: {
      ...rest,
      phone: rest.phone || null,
      specialization: rest.specialization || null,
      passwordHash,
      isActive: true,
    },
    select: {
      id: true,
      niat: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      kecamatan: true,
      specialization: true,
      isActive: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'USER_CREATED',
    entityType: 'USER',
    entityId: created.id,
    details: { niat: created.niat, role: created.role },
    ipAddress: getClientIp(c),
  });

  return c.json({ user: created }, 201);
});

userRoutes.patch('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Data pembaruan tidak valid.' }, 400);
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.deletedAt) {
    return c.json({ error: 'Anggota tidak ditemukan.' }, 404);
  }

  const { newPassword, resetFace, ...fields } = parsed.data;
  const updateData: Record<string, unknown> = { ...fields };
  if (newPassword) updateData.passwordHash = await hashPassword(newPassword);

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    select: {
      id: true,
      niat: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      kecamatan: true,
      specialization: true,
      isActive: true,
    },
  });

  if (resetFace) {
    await prisma.faceProfile.deleteMany({ where: { userId: id } });
  }

  await recordAuditLog({
    actorId: auth.session.userId,
    action: resetFace ? 'USER_FACE_RESET' : newPassword ? 'USER_PASSWORD_RESET' : 'USER_UPDATED',
    entityType: 'USER',
    entityId: id,
    details: { fields: Object.keys(fields), resetFace: Boolean(resetFace) },
    ipAddress: getClientIp(c),
  });

  return c.json({ user: updated });
});

userRoutes.delete('/:id', async (c) => {
  const auth = await requireRoles(c, ['ADMIN_UTAMA', 'ADMIN_BENDAHARA']);
  if (auth.error) return auth.error;

  const id = c.req.param('id');
  if (id === auth.session.userId) {
    return c.json({ error: 'Tidak dapat menghapus akun yang sedang aktif digunakan.' }, 400);
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.deletedAt) {
    return c.json({ error: 'Anggota tidak ditemukan.' }, 404);
  }

  await prisma.user.update({ where: { id }, data: { isActive: false, deletedAt: new Date() } });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'USER_SOFT_DELETED',
    entityType: 'USER',
    entityId: id,
    details: { niat: target.niat },
    ipAddress: getClientIp(c),
  });

  return c.json({ ok: true });
});
