import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { prisma } from '@/lib/db';
import { getClientIp, recordAuditLog, requireApiRoles } from '@/lib/auth';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['application/pdf', '.pdf'],
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
]);

const UPLOAD_DIR = path.join(process.cwd(), 'storage', 'permohonan-logistik');

export async function GET() {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_LOGISTIK', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  const isMemberOnly = auth.session.role === 'ANGGOTA';

  const requests = await prisma.logisticsRequest.findMany({
    where: isMemberOnly ? { userId: auth.session.userId } : undefined,
    include: {
      submitter: { select: { id: true, name: true, niat: true, kecamatan: true } },
      reviewer: { select: { name: true, niat: true } },
      relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const auth = await requireApiRoles(['ANGGOTA', 'ADMIN_UTAMA']);
  if (auth.errorResponse) return auth.errorResponse;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Format upload form-data tidak valid.' }, { status: 400 });
  }

  const kecamatan = String(formData.get('kecamatan') ?? '').trim();
  const kelurahan = String(formData.get('kelurahan') ?? '').trim();
  const letterNumber = String(formData.get('letterNumber') ?? '').trim() || null;
  const letterDateRaw = String(formData.get('letterDate') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim() || null;
  const relatedReportId = String(formData.get('relatedReportId') ?? '').trim() || null;
  const fileEntry = formData.get('file');

  if (!kecamatan || !kelurahan || title.length < 4) {
    return NextResponse.json(
      { error: 'Kecamatan, kelurahan, dan perihal surat (min. 4 karakter) wajib diisi.' },
      { status: 400 }
    );
  }

  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: 'File surat permohonan logistik wajib diunggah (PDF, JPG, atau PNG).' },
      { status: 400 }
    );
  }

  const ext = ALLOWED_MIME_TYPES.get(fileEntry.type.toLowerCase());
  if (!ext) {
    return NextResponse.json(
      { error: 'Format file tidak didukung. Gunakan PDF, JPG, JPEG, atau PNG.' },
      { status: 400 }
    );
  }

  if (fileEntry.size <= 0 || fileEntry.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran file harus lebih dari 0 dan maksimal 5 MB.' },
      { status: 400 }
    );
  }

  if (relatedReportId) {
    const rep = await prisma.report.findUnique({
      where: { id: relatedReportId },
      select: { id: true, userId: true },
    });
    if (!rep) {
      return NextResponse.json({ error: 'Laporan referensi tidak ditemukan.' }, { status: 404 });
    }
    if (auth.session.role === 'ANGGOTA' && rep.userId !== auth.session.userId) {
      return NextResponse.json({ error: 'Tidak dapat menautkan laporan milik anggota lain.' }, { status: 403 });
    }
  }

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  await mkdir(UPLOAD_DIR, { recursive: true });
  const storedFileName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, storedFileName), buffer);

  const safeOriginalName = path.basename(fileEntry.name).slice(0, 180);
  const year = new Date().getFullYear();
  const requestCode = `SRT-LOG-${year}-${String(Date.now()).slice(-5)}`;
  const letterDate = letterDateRaw ? new Date(`${letterDateRaw}T00:00:00+07:00`) : null;

  const created = await prisma.logisticsRequest.create({
    data: {
      requestCode,
      userId: auth.session.userId,
      kecamatan,
      kelurahan,
      letterNumber,
      letterDate: letterDate && !Number.isNaN(letterDate.getTime()) ? letterDate : null,
      title,
      description,
      relatedReportId,
      fileName: safeOriginalName,
      storedFileName,
      fileMime: fileEntry.type.toLowerCase(),
      fileSize: fileEntry.size,
      status: 'SUBMITTED',
    },
    include: {
      submitter: { select: { id: true, name: true, niat: true, kecamatan: true } },
      relatedReport: { select: { reportCode: true, title: true, kecamatan: true } },
    },
  });

  await recordAuditLog({
    actorId: auth.session.userId,
    action: 'LOGISTICS_REQUEST_UPLOADED',
    entityType: 'LOGISTICS_REQUEST',
    entityId: created.id,
    details: { requestCode, kelurahan, kecamatan, fileName: safeOriginalName },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ request: created }, { status: 201 });
}
