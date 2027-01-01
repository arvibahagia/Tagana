import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import path from 'path';
import { prisma } from '@/lib/db';
import { requireApiRoles } from '@/lib/auth';

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'permohonan-logistik');

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const record = await prisma.logisticsRequest.findUnique({
    where: { id: params.id },
  });

  if (!record) {
    return NextResponse.json({ error: 'Berkas surat tidak ditemukan.' }, { status: 404 });
  }

  // Anti-IDOR: anggota hanya boleh mengunduh surat miliknya sendiri
  if (auth.session.role === 'ANGGOTA' && record.userId !== auth.session.userId) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403 });
  }

  const safeStoredName = path.basename(record.storedFileName);
  const fullPath = path.join(UPLOAD_DIR, safeStoredName);

  try {
    const fileBuffer = await readFile(fullPath);
    const safeDownloadName = record.fileName.replace(/["\r\n]/g, '_');

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': record.fileMime || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${safeDownloadName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ error: 'File fisik surat tidak tersedia di server.' }, { status: 404 });
  }
}
