import { PrismaClient, UserRole, ReportCategory, SeverityLevel, VerificationStatus, PayoutSourceType, PayoutStatus, LedgerType, LogisticsCategory, MovementType, AttendanceType, ActivityType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Memulai seed database TAGANA Kota Bandung...');

  const passwordHash = await bcrypt.hash('TaganaBDG2027!', 10);

  // 1. Seed 5 akun demo role + 1 anggota tambahan agar peta & laporan hidup
  const usersData = [
    {
      niat: '3273.01.0001',
      name: 'Raden Hendra Kusumah',
      email: 'admin.utama@tagana-bandung.internal',
      role: UserRole.ADMIN_UTAMA,
      phone: '081220001001',
      kecamatan: 'Sumur Bandung',
      specialization: 'Komandan Operasi & Manajemen Posko',
    },
    {
      niat: '3273.02.0002',
      name: 'Siti Rahmawati',
      email: 'bendahara@tagana-bandung.internal',
      role: UserRole.ADMIN_BENDAHARA,
      phone: '081220001002',
      kecamatan: 'Coblong',
      specialization: 'Administrasi Keuangan & Personel',
    },
    {
      niat: '3273.03.0003',
      name: 'Dedi Supriyadi',
      email: 'logistik@tagana-bandung.internal',
      role: UserRole.ADMIN_LOGISTIK,
      phone: '081220001003',
      kecamatan: 'Batununggal',
      specialization: 'Manajemen Gudang & Bantuan Sosial',
    },
    {
      niat: '3273.04.0004',
      name: 'Nadia Putri Lestari',
      email: 'laporan@tagana-bandung.internal',
      role: UserRole.ADMIN_LAPORAN,
      phone: '081220001004',
      kecamatan: 'Lengkong',
      specialization: 'Pusdalops & Verifikasi Pelaporan',
    },
    {
      niat: '3273.05.0101',
      name: 'Agung Pratama',
      email: 'anggota@tagana-bandung.internal',
      role: UserRole.ANGGOTA,
      phone: '081220002101',
      kecamatan: 'Gedebage',
      specialization: 'Assessment & Evakuasi Air',
    },
    {
      niat: '3273.05.0102',
      name: 'Rizky Maulana',
      email: 'rizky.maulana@tagana-bandung.internal',
      role: UserRole.ANGGOTA,
      phone: '081220002102',
      kecamatan: 'Cicendo',
      specialization: 'Dapur Umum Lapangan (DUL)',
    },
    {
      niat: '3273.05.0103',
      name: 'Fajar Nugraha',
      email: 'fajar.nugraha@tagana-bandung.internal',
      role: UserRole.ANGGOTA,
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
      create: {
        ...u,
        passwordHash,
        isActive: true,
      },
    });
    users[u.email] = upserted;
  }

  // 2. Seed Geofence Mako TAGANA Kota Bandung (Dinas Sosial Kota Bandung - Jl. Sindang Sirna / Jl. Babakan Karet area)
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

  // 3. Seed Sample Attendances
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  const existingAttCount = await prisma.attendance.count();
  let att1Id = '';
  let att2Id = '';
  if (existingAttCount === 0) {
    const att1 = await prisma.attendance.create({
      data: {
        userId: users['anggota@tagana-bandung.internal'].id,
        geofenceId: makoZone.id,
        type: AttendanceType.CHECK_IN,
        activityType: ActivityType.PIKET,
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
        verificationStatus: VerificationStatus.VERIFIED,
      },
    });
    att1Id = att1.id;

    const att2 = await prisma.attendance.create({
      data: {
        userId: users['rizky.maulana@tagana-bandung.internal'].id,
        geofenceId: makoZone.id,
        type: AttendanceType.CHECK_IN,
        activityType: ActivityType.PIKET,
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
        verificationStatus: VerificationStatus.VERIFIED,
      },
    });
    att2Id = att2.id;

    await prisma.attendance.create({
      data: {
        userId: users['fajar.nugraha@tagana-bandung.internal'].id,
        geofenceId: null,
        type: AttendanceType.ASSESSMENT_DARURAT,
        activityType: ActivityType.ASSESSMENT,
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
        verificationStatus: VerificationStatus.PENDING,
      },
    });
  }

  // 4. Seed Sample Reports across Kota Bandung (coordinates valid in Bandung)
  const sampleReports = [
    {
      reportCode: 'TGN-ASS-2027-001',
      userEmail: 'anggota@tagana-bandung.internal',
      category: ReportCategory.ASSESSMENT,
      title: 'Genangan Banjir Luapan Sungai Cinambo — Gedebage',
      description:
        'Terjadi genangan air setinggi 40–65 cm pasca hujan intensitas tinggi selama 3 jam. Akses jalan menuju perumahan warga terhambat sementara. Tim melakukan kaji cepat dan pemetaan lansia/balita rentan.',
      severity: SeverityLevel.TINGGI,
      kecamatan: 'Gedebage',
      kelurahan: 'Rancabolang',
      latitude: -6.9498,
      longitude: 107.6942,
      metadataJson: {
        disasterType: 'Banjir',
        affectedKK: 42,
        affectedPeople: 158,
        infrastructureDamage: 'Drainase utama tersumbat sedimen, 1 jembatan penyeberangan terendam.',
        urgentNeeds: 'Air mineral, makanan siap saji, selimut, terpal, dan perahu karet.',
        recommendation: 'Aktivasi Posko Lapangan sementara dan distribusi paket pangan tahap 1.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: daysAgo(1),
    },
    {
      reportCode: 'TGN-ASS-2027-002',
      userEmail: 'fajar.nugraha@tagana-bandung.internal',
      category: ReportCategory.ASSESSMENT,
      title: 'Longsor Tebing Penahan Tanah — Ciumbuleuit Cidadap',
      description:
        'Tebing penahan tanah sepanjang 12 meter mengalami pergeseran material akibat saturasi air hujan. Tidak ada korban jiwa; 3 rumah dalam radius rawan telah diimbau mengungsi sementara.',
      severity: SeverityLevel.KRITIS,
      kecamatan: 'Cidadap',
      kelurahan: 'Ciumbuleuit',
      latitude: -6.8662,
      longitude: 107.6036,
      metadataJson: {
        disasterType: 'Tanah Longsor',
        affectedKK: 6,
        affectedPeople: 24,
        infrastructureDamage: 'TPT retak berat, menutup sebagian bahu jalan lingkungan.',
        urgentNeeds: 'Terpal penutup tebing, karung pasir, family kit, dan lampu sorot lapangan.',
        recommendation: 'Koordinasi dengan DSDABM & aparat kewilayahan untuk penanganan darurat.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: hoursAgo(6),
    },
    {
      reportCode: 'TGN-ASS-2027-003',
      userEmail: 'rizky.maulana@tagana-bandung.internal',
      category: ReportCategory.ASSESSMENT,
      title: 'Angin Kencang & Pohon Tumbang — Cicendo',
      description:
        'Pohon pelindung jalan tumbang menimpa kanopi kios dan mengganggu arus lalu lintas jalur protokol. Personel bersama tim gabungan melakukan pemotongan dan pembersihan material.',
      severity: SeverityLevel.SEDANG,
      kecamatan: 'Cicendo',
      kelurahan: 'Pasirkaliki',
      latitude: -6.9061,
      longitude: 107.5966,
      metadataJson: {
        disasterType: 'Angin Kencang / Pohon Tumbang',
        affectedKK: 2,
        affectedPeople: 7,
        infrastructureDamage: '1 kanopi kios rusak ringan, jaringan kabel terganggu.',
        urgentNeeds: 'Gergaji mesin (chainsaw), terpal, dan logistik konsumsi regu.',
        recommendation: 'Pemantauan lanjutan pohon tua rawan tumbang di sekitar lokasi.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.PENDING,
      reportedAt: hoursAgo(3),
    },
    {
      reportCode: 'TGN-KEG-2027-001',
      userEmail: 'rizky.maulana@tagana-bandung.internal',
      category: ReportCategory.KEGIATAN,
      title: 'Simulasi Dapur Umum Lapangan (DUL) Zona Bandung Timur',
      description:
        'Pelatihan teknis penyiapan 500 porsi makanan siap saji dalam waktu 2 jam beserta pengujian higienitas bahan baku dan alur distribusi pengungsian.',
      severity: null,
      kecamatan: 'Antapani',
      kelurahan: 'Antapani Tengah',
      latitude: -6.9128,
      longitude: 107.6611,
      metadataJson: {
        activityName: 'Simulasi Dapur Umum Lapangan',
        organizer: 'Dinas Sosial Kota Bandung & Forum TAGANA',
        summary: 'Diikuti 38 personel gabungan perwakilan kecamatan Bandung Timur.',
        result: 'SOP distribusi pangan darurat teruji dengan waktu respon sesuai target.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: daysAgo(2),
    },
    {
      reportCode: 'TGN-KEG-2027-002',
      userEmail: 'anggota@tagana-bandung.internal',
      category: ReportCategory.KEGIATAN,
      title: 'Apel Siaga & Pengecekan Armada Rescue',
      description:
        'Pemeriksaan rutin peralatan evakuasi air, tenda serbaguna, genset, serta kesiapan armada truk logistik di halaman Mako TAGANA Kota Bandung.',
      severity: null,
      kecamatan: 'Sumur Bandung',
      kelurahan: 'Babakan Ciamis',
      latitude: -6.9147,
      longitude: 107.6119,
      metadataJson: {
        activityName: 'Apel Siaga Kesiapsiagaan',
        organizer: 'Komando TAGANA Kota Bandung',
        summary: 'Seluruh unit perahu karet, tenda pleton, dan genset dinyatakan siap pakai.',
        result: '1 unit selang pompa air dicatat untuk pengadaan pengganti.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: daysAgo(4),
    },
    {
      reportCode: 'TGN-PKT-2027-001',
      userEmail: 'anggota@tagana-bandung.internal',
      category: ReportCategory.PIKET,
      title: 'Laporan Piket Shift Pagi — Mako Utama',
      description:
        'Situasi wilayah Kota Bandung terpantau kondusif berawan. Perangkat komunikasi HT dan saluran radio Pusdalops berfungsi normal.',
      severity: null,
      kecamatan: 'Sumur Bandung',
      kelurahan: 'Braga',
      latitude: -6.9179,
      longitude: 107.6188,
      metadataJson: {
        shift: 'PAGI (07.00–15.00 WIB)',
        postLocation: 'Mako TAGANA Kota Bandung',
        weather: 'Berawan, suhu 24°C',
        partners: 'Rizky Maulana, Dedi Supriyadi',
        handoverNotes: 'Arsip logistik masuk semalam telah direkap oleh piket malam.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: hoursAgo(4),
    },
    {
      reportCode: 'TGN-PKT-2027-002',
      userEmail: 'fajar.nugraha@tagana-bandung.internal',
      category: ReportCategory.PIKET,
      title: 'Laporan Piket Posko Wilayah Utara — Coblong',
      description:
        'Monitoring debit air Sungai Cikapundung bagian hulu terpantau normal. Tidak ada laporan masuk kejadian menonjol di zona utara.',
      severity: null,
      kecamatan: 'Coblong',
      kelurahan: 'Dago',
      latitude: -6.8858,
      longitude: 107.6131,
      metadataJson: {
        shift: 'SIANG (15.00–23.00 WIB)',
        postLocation: 'Posko Siaga Wilayah Utara (Coblong)',
        weather: 'Hujan ringan lokal',
        partners: 'Agung Pratama',
        handoverNotes: 'Tinggi muka air terpantau stabil pada batas aman.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.VERIFIED,
      reportedAt: daysAgo(1),
    },
    {
      reportCode: 'TGN-ASS-2027-004',
      userEmail: 'anggota@tagana-bandung.internal',
      category: ReportCategory.ASSESSMENT,
      title: 'Kaji Cepat Kebakaran Dapur Warga — Kiaracondong',
      description:
        'Kebakaran akibat kebocoran selang tabung gas berhasil dipadamkan warga bersama Diskar PB. 1 unit dapur rumah mengalami kerusakan sedang.',
      severity: SeverityLevel.SEDANG,
      kecamatan: 'Kiaracondong',
      kelurahan: 'Babakan Sari',
      latitude: -6.9249,
      longitude: 107.6468,
      metadataJson: {
        disasterType: 'Kebakaran Permukiman',
        affectedKK: 1,
        affectedPeople: 5,
        infrastructureDamage: 'Area dapur 3x4 meter rusak sedang.',
        urgentNeeds: 'Paket sandang, peralatan masak dasar, dan paket pangan darurat.',
        recommendation: 'Pengiriman bantuan buffer stock dari Gudang Mako.',
      },
      photosJson: [],
      verificationStatus: VerificationStatus.REVISION,
      reportedAt: daysAgo(3),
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
        photosJson: r.photosJson,
        verificationStatus: r.verificationStatus,
        verifiedById:
          r.verificationStatus === VerificationStatus.VERIFIED
            ? users['laporan@tagana-bandung.internal'].id
            : null,
        verifiedAt: r.verificationStatus === VerificationStatus.VERIFIED ? now : null,
        reportedAt: r.reportedAt,
      },
    });
    reportRecords[r.reportCode] = { id: rec.id, userId: rec.userId };
  }

  // 5. Seed Finance Ledger (Saldo Kas Awal & Pengeluaran)
  const ledgerSeeds = [
    {
      txCode: 'KAS-IN-2027-001',
      type: LedgerType.INCOME,
      category: 'Hibah Operasional Dinas Sosial',
      amount: 15000000,
      description: 'Alokasi dana operasional kesiapsiagaan & uang pengerahan Triwulan I 2027.',
      txDate: daysAgo(10),
    },
    {
      txCode: 'KAS-OUT-2027-001',
      type: LedgerType.EXPENSE,
      category: 'Uang Pengerahan Personel',
      amount: 150000,
      description: 'Pencairan uang pengerahan Assessment Banjir Gedebage — Agung Pratama (TGN-ASS-2027-001).',
      txDate: daysAgo(1),
    },
    {
      txCode: 'KAS-OUT-2027-002',
      type: LedgerType.EXPENSE,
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
      create: {
        ...l,
        recordedById: users['bendahara@tagana-bandung.internal'].id,
      },
    });
  }

  // 6. Seed Deployment Payouts (Anti double-claim unique constraint)
  const payoutSeeds: Array<{
    userId: string;
    sourceType: PayoutSourceType;
    sourceId: string;
    activityType: ActivityType;
    status: PayoutStatus;
    notes: string;
  }> = [
    {
      userId: reportRecords['TGN-ASS-2027-001'].userId,
      sourceType: PayoutSourceType.REPORT,
      sourceId: reportRecords['TGN-ASS-2027-001'].id,
      activityType: ActivityType.ASSESSMENT,
      status: PayoutStatus.PAID,
      notes: 'Dibayar via transfer bendahara.',
    },
    {
      userId: reportRecords['TGN-ASS-2027-002'].userId,
      sourceType: PayoutSourceType.REPORT,
      sourceId: reportRecords['TGN-ASS-2027-002'].id,
      activityType: ActivityType.ASSESSMENT,
      status: PayoutStatus.APPROVED,
      notes: 'Menunggu pencairan tahap mingguan.',
    },
    {
      userId: reportRecords['TGN-KEG-2027-001'].userId,
      sourceType: PayoutSourceType.REPORT,
      sourceId: reportRecords['TGN-KEG-2027-001'].id,
      activityType: ActivityType.KEGIATAN,
      status: PayoutStatus.PENDING,
      notes: 'Otomatis diajukan dari laporan terverifikasi.',
    },
  ];

  if (att1Id) {
    payoutSeeds.push({
      userId: users['anggota@tagana-bandung.internal'].id,
      sourceType: PayoutSourceType.ATTENDANCE,
      sourceId: att1Id,
      activityType: ActivityType.PIKET,
      status: PayoutStatus.PENDING,
      notes: 'Pengajuan otomatis dari absensi piket Mako.',
    });
  }
  if (att2Id) {
    payoutSeeds.push({
      userId: users['rizky.maulana@tagana-bandung.internal'].id,
      sourceType: PayoutSourceType.ATTENDANCE,
      sourceId: att2Id,
      activityType: ActivityType.PIKET,
      status: PayoutStatus.APPROVED,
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
        userId: p.userId,
        sourceType: p.sourceType,
        sourceId: p.sourceId,
        activityType: p.activityType,
        amount: 150000,
        status: p.status,
        notes: p.notes,
        approvedById:
          p.status !== PayoutStatus.PENDING ? users['bendahara@tagana-bandung.internal'].id : null,
        approvedAt: p.status !== PayoutStatus.PENDING ? now : null,
        paidById: p.status === PayoutStatus.PAID ? users['bendahara@tagana-bandung.internal'].id : null,
        paidAt: p.status === PayoutStatus.PAID ? now : null,
      },
    });
  }

  // 7. Seed Logistics Items & Immutable Stock Movements
  const logisticsSeeds = [
    {
      sku: 'LOG-PNG-001',
      name: 'Beras Medium Buffer Stock',
      category: LogisticsCategory.PANGAN,
      unit: 'Karung (25 Kg)',
      currentStock: 42,
      minStock: 15,
      nearestExpiryDate: new Date('2027-08-30'),
      location: 'Rak Pangan A1',
    },
    {
      sku: 'LOG-PNG-002',
      name: 'Makanan Siap Saji (Lauk Pauk)',
      category: LogisticsCategory.PANGAN,
      unit: 'Paket',
      currentStock: 8,
      minStock: 25,
      nearestExpiryDate: new Date('2027-02-10'),
      location: 'Rak Pangan A2',
    },
    {
      sku: 'LOG-PNG-003',
      name: 'Air Mineral Dus (24x600ml)',
      category: LogisticsCategory.PANGAN,
      unit: 'Dus',
      currentStock: 65,
      minStock: 20,
      nearestExpiryDate: new Date('2027-12-01'),
      location: 'Pallet Pangan B1',
    },
    {
      sku: 'LOG-SHL-001',
      name: 'Terpal Plastik Ukuran 4x6 Meter',
      category: LogisticsCategory.SHELTER,
      unit: 'Lembar',
      currentStock: 18,
      minStock: 10,
      nearestExpiryDate: null,
      location: 'Rak Shelter C1',
    },
    {
      sku: 'LOG-SHL-002',
      name: 'Tenda Keluarga (Family Tent)',
      category: LogisticsCategory.SHELTER,
      unit: 'Unit',
      currentStock: 4,
      minStock: 5,
      nearestExpiryDate: null,
      location: 'Area Tenda C2',
    },
    {
      sku: 'LOG-FK-001',
      name: 'Family Kit Standar Kemensos',
      category: LogisticsCategory.FAMILY_KIT,
      unit: 'Paket',
      currentStock: 30,
      minStock: 12,
      nearestExpiryDate: new Date('2028-03-15'),
      location: 'Rak Kit D1',
    },
    {
      sku: 'LOG-SND-001',
      name: 'Selimut Woll Tanggap Darurat',
      category: LogisticsCategory.SANDANG,
      unit: 'Lembar',
      currentStock: 55,
      minStock: 20,
      nearestExpiryDate: null,
      location: 'Rak Sandang E1',
    },
    {
      sku: 'LOG-RSC-001',
      name: 'Pelampung Rescue (Life Jacket)',
      category: LogisticsCategory.ALAT_RESCUE,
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

  const existingMovements = await prisma.logisticsMovement.count();
  if (existingMovements === 0) {
    await prisma.logisticsMovement.createMany({
      data: [
        {
          itemId: createdItems['LOG-PNG-001'],
          movementType: MovementType.IN,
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
          movementType: MovementType.OUT,
          quantity: 8,
          stockBefore: 50,
          stockAfter: 42,
          relatedReportId: reportRecords['TGN-ASS-2027-001'].id,
          sourceOrDestination: 'Posko Banjir Rancabolang, Gedebage',
          recipientName: 'Agung Pratama (Koordinator Lapangan)',
          documentNo: 'BAST-OUT/2027/01/001',
          notes: 'Distribusi darurat tahap 1 sesuai kaji cepat TGN-ASS-2027-001.',
          createdById: users['logistik@tagana-bandung.internal'].id,
          createdAt: daysAgo(1),
        },
        {
          itemId: createdItems['LOG-SHL-001'],
          movementType: MovementType.OUT,
          quantity: 4,
          stockBefore: 22,
          stockAfter: 18,
          relatedReportId: reportRecords['TGN-ASS-2027-002'].id,
          sourceOrDestination: 'Lokasi Longsor Ciumbuleuit, Cidadap',
          recipientName: 'Fajar Nugraha',
          documentNo: 'BAST-OUT/2027/01/002',
          notes: 'Penutupan sementara tebing tanah agar tidak jenuh air hujan.',
          createdById: users['logistik@tagana-bandung.internal'].id,
          createdAt: hoursAgo(5),
        },
      ],
    });
  }

  // 8. Seed Audit Log
  const existingAudits = await prisma.auditLog.count();
  if (existingAudits === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: users['admin.utama@tagana-bandung.internal'].id,
        action: 'SYSTEM_SEED_INITIALIZED',
        entityType: 'SYSTEM',
        entityId: 'TAGANA-BDG-INIT',
        detailsJson: {
          message: 'Inisialisasi awal basis data internal TAGANA Kota Bandung selesai.',
          timezone: 'Asia/Jakarta',
        },
      },
    });
  }

  console.log('Seed selesai dengan sukses!');
}

main()
  .catch((e) => {
    console.error('Error saat seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
