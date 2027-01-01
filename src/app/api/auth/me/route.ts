import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireApiRoles } from '@/lib/auth';

export async function GET() {
  const auth = await requireApiRoles();
  if (auth.errorResponse) return auth.errorResponse;

  const user = await prisma.user.findUnique({
    where: { id: auth.session.userId },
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
      faceProfile: {
        select: {
          id: true,
          engineVersion: true,
          embeddingVector: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ user });
}
