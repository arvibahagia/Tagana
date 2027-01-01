import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireApiRoles } from '@/lib/auth';

export async function GET() {
  const auth = await requireApiRoles(['ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const logs = await prisma.auditLog.findMany({
    include: {
      actor: { select: { name: true, niat: true, role: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return NextResponse.json({ logs });
}
