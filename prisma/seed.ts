import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Memulai seed database SQLite TAGANA Kota Bandung...');

  const passwordHash = await bcrypt.hash('TaganaBDG2027!', 10);

  const usersData = [
    {
      niat: '3273.01.0001',
      name: 'Raden Hendra Kusumah',
      email: 'admin.utama@tagana-bandung.internal',
      role: 'ADMIN_UTAMA',
      phone: '081220001001',
      kecamatan: 'Sumur Bandung',
      specialization: 'Komandan Operasi & Manajemen Posko',
    },
    {
      niat: '3273.02.0002',
      name: 'Siti Rahmawati',
      email: 'bendahara@tagana-bandung.internal',
      role: 'ADMIN_BENDAHARA',
      phone: '081220001002',
      kecamatan: 'Coblong',
      specialization: 'Administrasi Keuangan & Personel',
    },
    {
      niat: '3273.03.0003',
      name: 'Dedi Supriyadi',
      email: 'logistik@tagana-bandung.internal',
      role: 'ADMIN_LOGISTIK',
      phone: '081220001003',
      kecamatan: 'Batununggal',
      specialization: 'Manajemen Gudang & Bantuan Sosial',
    },
    {
      niat: '3273.04.0004',
      name: 'Nadia Putri Lestari',
      email: 'laporan@tagana-bandung.internal',
      role: 'ADMIN_LAPORAN',
      phone: '081220001004',
      kecamatan: 'Lengkong',
      specialization: 'Pusdalops & Verifikasi Pelaporan',
    },
    {
      niat: '3273.05.0101',
      name: 'Agung Pratama',
      email: 'anggota@tagana-bandung.internal',
      role: 'ANGGOTA',
      phone: '081220002101',
      kecamatan: 'Gedebage',
      specialization: 'Assessment & Evakuasi Air',
    },
    {
      niat: '3273.05.0102',
      name: 'Rizky Maulana',
      email: 'rizky.maulana@tagana-bandung.internal',
      role: 'ANGGOTA',
      phone: '081220002102',
      kecamatan: 'Cicendo',
      specialization: 'Dapur Umum Lapangan (DUL)',
    },
    {
      niat: '3273.05.0103',
      name: 'Fajar Nugraha',
      email: 'fajar.nugraha@tagana-bandung.internal',
      role: 'ANGGOTA',
      phone: '081220002103',
      kecamatan: 'Cidadap',
      specialization: 'Penanganan Longsor & Vertical Rescue',
    },
  ];

  const users: Record<string, { id: string; niat: string; name: string }> = {};
  for (const u of usersData) {
    const upserted = await prisma.user.upsert({
      where: { niat: u.niat },
      update: {},
      create: { ...u, passwordHash, isActive: true },
    });
    users[u.email] = upserted;
  }

  const existingZone = await prisma.geofenceZone.findFirst({
    where: { name: 'Mako TAGANA Dinas Sosial Kota Bandung' },
  });
  const makoZone =
    existingZone ??
    (await prisma.geofenceZone.create({
      data: {
        name: 'Mako TAGANA Dinas Sosial Kota Bandung',
        address: 'Jl. Sindang Sirna No. 40, Gegerkalong, Kec. Sukasari, Kota Bandung',
        latitude: -6.9175,
        longitude: 107.6191,
        radiusMeters: 200,
        isActive: true,
      },
    }));

  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  let att1Id = '';
  let att2Id = '';
  if ((await prisma.attendance.count()) === 0) {
    const att1 = await prisma.attendance.create({
      data: {
        userId: users['anggota@tagana-bandung.internal'].id,
        geofenceId: makoZone.id,
        type: 'CHECK_IN',
        activityType: 'PIKET',
        checkInAt: hoursAgo(4),
        latitude: -6.9173,
        longitude: 107.6193,
        distanceMeters: 31.4,
        accuracyMeters: 8.5,
        faceScore: 0.78,
        livenessPassed: true,
        antispoofScore: 0.91,
        engineUsed: 'Fallback: Human (seeded)',
        notes: 'Piket Siaga Pagi Mako TAGANA Kota Bandung.',
        verificationStatus: 'VERIFIED',
      },
    });
    att1Id = att1.id;

    const att2 = await prisma.attendance.create({
      data: {
        userId: users['rizky.maulana@tagana-bandung.internal'].id,
        geofenceId: makoZone.id,
        type: 'CHECK_IN',
        activityType: 'PIKET',
        checkInAt: hoursAgo(5),
        latitude: -6.9176,
        longitude: 107.6189,
        distanceMeters: 24.8,
        accuracyMeters: 10.2,
        faceScore: 0.81,
        livenessPassed: true,
        antispoofScore: 0.94,
        engineUsed: 'ONNX ArcFace + MiniFASNetV2 (seeded)',
        notes: 'Serah terima shift malam ke shift pagi.',
        verificationStatus: 'VERIFIED',
      },
    });
    att2Id = att2.id;

    await prisma.attendance.create({
      data: {
        userId: users['fajar.nugraha@tagana-bandung.internal'].id,
        geofenceId: null,
        type: 'ASSESSMENT_DARURAT',
        activityType: 'ASSESSMENT',
        checkInAt: hoursAgo(2),
        latitude: -6.8662,
        longitude: 107.6036,
        distanceMeters: 5940.2,
        accuracyMeters: 14.0,
        faceScore: 0.74,
        livenessPassed: true,
        antispoofScore: 0.88,
        engineUsed: 'Fallback: Human (seeded)',
        notes: 'Assessment darurat titik longsor tebing Cidadap.',
        verificationStatus: 'PENDING',
      },
    });
  }

  const sampleReports = [
    {
      reportCode: 'TGN-ASS-2027-001',
      userEmail: 'anggota@tagana-bandung.internal',
      category: 'ASSESSMENT',
      title: 'Genangan Banjir Luapan Sungai Cinambo — Gedebage',
      description:
        'Terjadi genangan air setinggi 40–65 cm pasca hujan intensitas tinggi selama 3 jam. Akses jalan menuju perumahan warga terhambat sementara. Tim melakukan kaji cepat dan pemetaan lansia/balita rentan.',
      severity: 'TINGGI',
      kecamatan: 'Gedebage',
      kelurahan: 'Rancabolang',
      latitude: -6.9498,
      longitude: 107.6942,
      metadataJson: JSON.stringify({
        disasterType: 'Banjir',
        affectedKK: 42,
        affectedPeople: 158,
        urgentNeeds: 'Air mineral, makanan siap saji, selimut, terpal, dan perahu karet.',
      }),
      verificationStatus: 'VERIFIED',
      reportedAt: daysAgo(1),
    },
    {
      reportCode: 'TGN-ASS-2027-002',
      userEmail: 'fajar.nugraha@tagana-bandung.internal',
      category: 'ASSESSMENT',
      title: 'Longsor Tebing Penahan Tanah — Ciumbuleuit Cidadap',
      description:
        'Tebing penahan tanah sepanjang 12 meter mengalami pergeseran material akibat saturasi air hujan. Tidak ada korban jiwa; 3 rumah dalam radius rawan telah diimbau mengungsi sementara.',
      severity: 'KRITIS',
      kecamatan: 'Cidadap',
      kelurahan: 'Ciumbuleuit',
      latitude: -6.8662,
      longitude: 107.6036,
      metadataJson: JSON.stringify({
        disasterType: 'Tanah Longsor',
        affectedKK: 6,
        affectedPeople: 24,
        urgentNeeds: 'Terpal penutup tebing, karung pasir, family kit, dan lampu sorot lapangan.',
      }),
      verificationStatus: 'VERIFIED',
      reportedAt: hoursAgo(6),
    },
    {
      reportCode: 'TGN-ASS-2027-003',
      userEmail: 'rizky.maulana@tagana-bandung.internal',
      category: 'ASSESSMENT',
      title: 'Angin Kencang & Pohon Tumbang — Cicendo',
      description:
        'Pohon pelindung jalan tumbang menimpa kanopi kios dan mengganggu arus lalu lintas jalur protokol. Personel bersama tim gabungan melakukan pemotongan dan pembersihan material.',
      severity: 'SEDANG',
      kecamatan: 'Cicendo',
      kelurahan: 'Pasirkaliki',
      latitude: -6.9061,
      longitude: 107.5966,
      metadataJson: JSON.stringify({
        disasterType: 'Angin Kencang / Pohon Tumbang',
        affectedKK: 2,
        affectedPeople: 7,
      }),
      verificationStatus: 'PENDING',
      reportedAt: hoursAgo(3),
    },
    {
      reportCode: 'TGN-KEG-2027-001',
      userEmail: 'rizky.maulana@tagana-bandung.internal',
      category: 'KEGIATAN',
      title: 'Simulasi Dapur Umum Lapangan (DUL) Zona Bandung Timur',
      description:
        'Pelatihan teknis penyiapan 500 porsi makanan siap saji dalam waktu 2 jam beserta pengujian higienitas bahan baku dan alur distribusi pengungsian.',
      severity: null,
      kecamatan: 'Antapani',
      kelurahan: 'Antapani Tengah',
      latitude: -6.9128,
      longitude: 107.6611,
      metadataJson: JSON.stringify({
        organizer: 'Dinas Sosial Kota Bandung & Forum TAGANA',
      }),
      verificationStatus: 'VERIFIED',
      reportedAt: daysAgo(2),
    },
    {
      reportCode: 'TGN-KEG-2027-002',
      userEmail: 'anggota@tagana-bandung.internal',
      category: 'KEGIATAN',
      title: 'Apel Siaga & Pengecekan Armada Rescue',
      description:
        'Pemeriksaan rutin peralatan evakuasi air, tenda serbaguna, genset, serta kesiapan armada truk logistik di halaman Mako TAGANA Kota Bandung.',
      severity: null,
      kecamatan: 'Sumur Bandung',
      kelurahan: 'Babakan Ciamis',
      latitude: -6.9147,
      longitude: 107.6119,
      metadataJson: JSON.stringify({ organizer: 'Komando TAGANA Kota Bandung' }),
      verificationStatus: 'VERIFIED',
      reportedAt: daysAgo(4),
    },
    {
      reportCode: 'TGN-PKT-2027-001',
      userEmail: 'anggota@tagana-bandung.internal',
      category: 'PIKET',
      title: 'Laporan Piket Shift Pagi — Mako Utama',
      description:
        'Situasi wilayah Kota Bandung terpantau kondusif berawan. Perangkat komunikasi HT dan saluran radio Pusdalops berfungsi normal.',
      severity: null,
      kecamatan: 'Sumur Bandung',
      kelurahan: 'Braga',
      latitude: -6.9179,
      longitude: 107.6188,
      metadataJson: JSON.stringify({ shift: 'PAGI (07.00–15.00 WIB)', weather: 'Berawan' }),
      verificationStatus: 'VERIFIED',
      reportedAt: hoursAgo(4),
    },
  ];

  const reportRecords: Record<string, { id: string; userId: string }> = {};
  for (const r of sampleReports) {
    const rec = await prisma.report.upsert({
      where: { reportCode: r.reportCode },
      update: {},
      create: {
        reportCode: r.reportCode,
        userId: users[r.userEmail].id,
        category: r.category,
        title: r.title,
        description: r.description,
        severity: r.severity,
        kecamatan: r.kecamatan,
        kelurahan: r.kelurahan,
        latitude: r.latitude,
        longitude: r.longitude,
        metadataJson: r.metadataJson,
        photosJson: '[]',
        verificationStatus: r.verificationStatus,
        verifiedById:
          r.verificationStatus === 'VERIFIED' ? users['laporan@tagana-bandung.internal'].id : null,
        verifiedAt: r.verificationStatus === 'VERIFIED' ? now : null,
        reportedAt: r.reportedAt,
      },
    });
    reportRecords[r.reportCode] = { id: rec.id, userId: rec.userId };
  }

  const ledgerSeeds = [
    {
      txCode: 'KAS-IN-2027-001',
      type: 'INCOME',
      category: 'Hibah Operasional Dinas Sosial',
      amount: 15000000,
      description: 'Alokasi dana operasional kesiapsiagaan & uang pengerahan Triwulan I 2027.',
      txDate: daysAgo(10),
    },
    {
      txCode: 'KAS-OUT-2027-001',
      type: 'EXPENSE',
      category: 'Uang Pengerahan Personel',
      amount: 150000,
      description: 'Pencairan uang pengerahan Assessment Banjir Gedebage — Agung Pratama.',
      txDate: daysAgo(1),
    },
    {
      txCode: 'KAS-OUT-2027-002',
      type: 'EXPENSE',
      category: 'BBM & Armada Rescue',
      amount: 450000,
      description: 'Pengisian BBM armada truk logistik dan mobil rescue posko.',
      txDate: daysAgo(3),
    },
  ];
  for (const l of ledgerSeeds) {
    await prisma.financeLedger.upsert({
      where: { txCode: l.txCode },
      update: {},
      create: { ...l, recordedById: users['bendahara@tagana-bandung.internal'].id },
    });
  }

  const payoutSeeds = [
    {
      userId: reportRecords['TGN-ASS-2027-001'].userId,
      sourceType: 'REPORT',
      sourceId: reportRecords['TGN-ASS-2027-001'].id,
      activityType: 'ASSESSMENT',
      status: 'PAID',
      notes: 'Dibayar via transfer bendahara.',
    },
    {
      userId: reportRecords['TGN-ASS-2027-002'].userId,
      sourceType: 'REPORT',
      sourceId: reportRecords['TGN-ASS-2027-002'].id,
      activityType: 'ASSESSMENT',
      status: 'APPROVED',
      notes: 'Menunggu pencairan tahap mingguan.',
    },
    {
      userId: reportRecords['TGN-KEG-2027-001'].userId,
      sourceType: 'REPORT',
      sourceId: reportRecords['TGN-KEG-2027-001'].id,
      activityType: 'KEGIATAN',
      status: 'PENDING',
      notes: 'Otomatis diajukan dari laporan terverifikasi.',
    },
  ];
  if (att1Id) {
    payoutSeeds.push({
      userId: users['anggota@tagana-bandung.internal'].id,
      sourceType: 'ATTENDANCE',
      sourceId: att1Id,
      activityType: 'PIKET',
      status: 'PENDING',
      notes: 'Pengajuan otomatis dari absensi piket Mako.',
    });
  }
  if (att2Id) {
    payoutSeeds.push({
      userId: users['rizky.maulana@tagana-bandung.internal'].id,
      sourceType: 'ATTENDANCE',
      sourceId: att2Id,
      activityType: 'PIKET',
      status: 'APPROVED',
      notes: 'Terverifikasi hadir piket pagi.',
    });
  }
  for (const p of payoutSeeds) {
    await prisma.deploymentPayout.upsert({
      where: {
        userId_sourceType_sourceId: {
          userId: p.userId,
          sourceType: p.sourceType,
          sourceId: p.sourceId,
        },
      },
      update: {},
      create: {
        ...p,
        amount: 150000,
        approvedById: p.status !== 'PENDING' ? users['bendahara@tagana-bandung.internal'].id : null,
        approvedAt: p.status !== 'PENDING' ? now : null,
        paidById: p.status === 'PAID' ? users['bendahara@tagana-bandung.internal'].id : null,
        paidAt: p.status === 'PAID' ? now : null,
      },
    });
  }

  const logisticsSeeds = [
    {
      sku: 'LOG-PNG-001',
      name: 'Beras Medium Buffer Stock',
      category: 'PANGAN',
      unit: 'Karung (25 Kg)',
      currentStock: 42,
      minStock: 15,
      nearestExpiryDate: new Date('2027-08-30'),
      location: 'Rak Pangan A1',
    },
    {
      sku: 'LOG-PNG-002',
      name: 'Makanan Siap Saji (Lauk Pauk)',
      category: 'PANGAN',
      unit: 'Paket',
      currentStock: 8,
      minStock: 25,
      nearestExpiryDate: new Date('2027-02-10'),
      location: 'Rak Pangan A2',
    },
    {
      sku: 'LOG-PNG-003',
      name: 'Air Mineral Dus (24x600ml)',
      category: 'PANGAN',
      unit: 'Dus',
      currentStock: 65,
      minStock: 20,
      nearestExpiryDate: new Date('2027-12-01'),
      location: 'Pallet Pangan B1',
    },
    {
      sku: 'LOG-SHL-001',
      name: 'Terpal Plastik Ukuran 4x6 Meter',
      category: 'SHELTER',
      unit: 'Lembar',
      currentStock: 18,
      minStock: 10,
      nearestExpiryDate: null,
      location: 'Rak Shelter C1',
    },
    {
      sku: 'LOG-SHL-002',
      name: 'Tenda Keluarga (Family Tent)',
      category: 'SHELTER',
      unit: 'Unit',
      currentStock: 4,
      minStock: 5,
      nearestExpiryDate: null,
      location: 'Area Tenda C2',
    },
    {
      sku: 'LOG-FK-001',
      name: 'Family Kit Standar Kemensos',
      category: 'FAMILY_KIT',
      unit: 'Paket',
      currentStock: 30,
      minStock: 12,
      nearestExpiryDate: new Date('2028-03-15'),
      location: 'Rak Kit D1',
    },
    {
      sku: 'LOG-SND-001',
      name: 'Selimut Woll Tanggap Darurat',
      category: 'SANDANG',
      unit: 'Lembar',
      currentStock: 55,
      minStock: 20,
      nearestExpiryDate: null,
      location: 'Rak Sandang E1',
    },
    {
      sku: 'LOG-RSC-001',
      name: 'Pelampung Rescue (Life Jacket)',
      category: 'ALAT_RESCUE',
      unit: 'Unit',
      currentStock: 14,
      minStock: 10,
      nearestExpiryDate: null,
      location: 'Ruang Peralatan SAR',
    },
  ];
  const createdItems: Record<string, string> = {};
  for (const item of logisticsSeeds) {
    const rec = await prisma.logisticsItem.upsert({
      where: { sku: item.sku },
      update: {},
      create: item,
    });
    createdItems[item.sku] = rec.id;
  }

  if ((await prisma.logisticsMovement.count()) === 0) {
    await prisma.logisticsMovement.createMany({
      data: [
        {
          itemId: createdItems['LOG-PNG-001'],
          movementType: 'IN',
          quantity: 50,
          stockBefore: 0,
          stockAfter: 50,
          sourceOrDestination: 'Dinas Sosial Provinsi Jawa Barat',
          recipientName: 'Dedi Supriyadi',
          documentNo: 'BAST-IN/2027/01/001',
          notes: 'Droping stok cadangan awal tahun.',
          createdById: users['logistik@tagana-bandung.internal'].id,
          createdAt: daysAgo(9),
        },
        {
          itemId: createdItems['LOG-PNG-001'],
          movementType: 'OUT',
          quantity: 8,
          stockBefore: 50,
          stockAfter: 42,
          relatedReportId: reportRecords['TGN-ASS-2027-001'].id,
          sourceOrDestination: 'Posko Banjir Rancabolang, Gedebage',
          recipientName: 'Agung Pratama (Koordinator Lapangan)',
          documentNo: 'BAST-OUT/2027/01/001',
          notes: 'Distribusi darurat tahap 1.',
          createdById: users['logistik@tagana-bandung.internal'].id,
          createdAt: daysAgo(1),
        },
      ],
    });
  }

  if ((await prisma.auditLog.count()) === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: users['admin.utama@tagana-bandung.internal'].id,
        action: 'SYSTEM_SEED_INITIALIZED',
        entityType: 'SYSTEM',
        entityId: 'TAGANA-BDG-INIT',
        detailsJson: JSON.stringify({
          message: 'Inisialisasi basis data SQLite TAGANA Kota Bandung selesai.',
          timezone: 'Asia/Jakarta',
        }),
      },
    });
  }

  console.log('Seed SQLite selesai dengan sukses!');
}

main()
  .catch((e) => {
    console.error('Error saat seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
