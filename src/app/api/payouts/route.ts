import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireApiRoles } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireApiRoles(['ADMIN_UTAMA', 'ADMIN_BENDAHARA', 'ANGGOTA']);
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status')?.trim();
  const mineOnly = auth.session.role === 'ANGGOTA' || searchParams.get('mine') === '1';

  const payouts = await prisma.deploymentPayout.findMany({
    where: {
      ...(mineOnly ? { userId: auth.session.userId } : {}),
      ...(status === 'PENDING' || status === 'APPROVED' || status === 'PAID'
        ? { status }
        : {}),
    },
    include: {
      recipient: { select: { name: true, niat: true, kecamatan: true } },
      approver: { select: { name: true } },
      payer: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return NextResponse.json({ payouts });
}
