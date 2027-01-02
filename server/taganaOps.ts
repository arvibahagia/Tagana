import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';

export const MOBILIZATION_RATE_IDR = 150_000;

export interface KasEntry {
  id: string;
  type: 'masuk' | 'keluar';
  amount: number;
  source: string;
  description: string;
  date: string;
  createdBy: string;
  createdAt: string;
}

export interface AutoExpenseItem {
  id: string;
  category: 'assessment' | 'kegiatan' | 'piket';
  title: string;
  actorName: string;
  unitTugas?: string;
  date: string;
  amount: number;
  sourceType: 'activity_report' | 'attendance';
}

export interface LogisticsItem {
  id: string;
  barcode: string;
  name: string;
  category: string;
  stock: number;
  unit: string;
  minStock: number;
  expiryDate?: string; // YYYY-MM-DD
  location?: string;
  source?: string;
  noBarcode?: boolean;
  updatedAt: string;
}

export interface LogisticsTransactionLine {
  itemId: string;
  barcode: string;
  name: string;
  qty: number;
  unit: string;
}

export interface LogisticsTransaction {
  id: string;
  type: 'masuk' | 'keluar';
  refCode: string;
  destination: string;
  recipientName?: string;
  recipientPhone?: string;
  notes: string;
  items: LogisticsTransactionLine[];
  actorName: string;
  createdAt: string;
}

export interface TaganaMemberReport {
  id: string;
  category: 'assessment' | 'kegiatan' | 'piket';
  title: string;
  location: string;
  description: string;
  date: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  actorId: string;
  actorName: string;
  createdAt: string;
}

interface TaganaReportsStore {
  reports: TaganaMemberReport[];
}

interface TaganaBendaharaStore {
  kasEntries: KasEntry[];
}

interface TaganaLogistikStore {
  items: LogisticsItem[];
  transactions: LogisticsTransaction[];
}

function getDataDir(): string {
  const dir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function defaultBendaharaStore(): TaganaBendaharaStore {
  const today = new Date().toISOString().slice(0, 10);
  return {
    kasEntries: [
      {
        id: 'kas-seed-1',
        type: 'masuk',
        amount: 15_000_000,
        source: 'Dana Operasional Dinas Sosial Kota Bandung',
        description: 'Saldo awal kas pengerahan TAGANA (Assessment, Kegiatan & Piket)',
        date: today,
        createdBy: 'Super Admin TAGANA',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

function defaultLogistikStore(): TaganaLogistikStore {
  const now = new Date();
  const addDays = (d: number) => {
    const dt = new Date(now.getTime() + d * 86400_000);
    return dt.toISOString().slice(0, 10);
  };
  const nowIso = now.toISOString();
  return {
    items: [
      {
        id: 'lgk-1',
        barcode: 'TGN-8990001',
        name: 'Beras Kemasan 5 Kg',
        category: 'Pangan',
        stock: 48,
        unit: 'Karung',
        minStock: 10,
        expiryDate: addDays(180),
        location: 'Gudang Mako Rak A1',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-2',
        barcode: 'TGN-8990002',
        name: 'Mie Instan Kardus',
        category: 'Pangan',
        stock: 24,
        unit: 'Kardus',
        minStock: 8,
        expiryDate: addDays(21),
        location: 'Gudang Mako Rak A2',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-3',
        barcode: 'TGN-8990003',
        name: 'Air Mineral Dus 600ml',
        category: 'Pangan',
        stock: 60,
        unit: 'Dus',
        minStock: 15,
        expiryDate: addDays(300),
        location: 'Gudang Mako Rak B1',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-4',
        barcode: 'TGN-8990004',
        name: 'Family Kit Bencana',
        category: 'Sandang & Hygiene',
        stock: 30,
        unit: 'Paket',
        minStock: 10,
        expiryDate: '',
        location: 'Gudang Mako Rak C1',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-5',
        barcode: 'TGN-8990005',
        name: 'Tenda Keluarga 4x6m',
        category: 'Shelter',
        stock: 8,
        unit: 'Unit',
        minStock: 3,
        expiryDate: '',
        location: 'Gudang Utama Zona D',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-6',
        barcode: 'TGN-8990006',
        name: 'Obat P3K & Antiseptik Kit',
        category: 'Medis',
        stock: 12,
        unit: 'Kotak',
        minStock: 5,
        expiryDate: addDays(14),
        location: 'Lemari Medis Mako',
        updatedAt: nowIso,
      },
      {
        id: 'lgk-7',
        barcode: 'NONQR-SERAGAM',
        name: 'Seragam Lapangan TAGANA',
        category: 'Sandang & Hygiene',
        stock: 20,
        unit: 'Set',
        minStock: 5,
        expiryDate: '',
        location: 'Lemari Perlengkapan Mako',
        noBarcode: true,
        updatedAt: nowIso,
      },
      {
        id: 'lgk-8',
        barcode: 'NONQR-TONGKAT',
        name: 'Tongkat / Peralatan SAR',
        category: 'Peralatan SAR',
        stock: 15,
        unit: 'Unit',
        minStock: 4,
        expiryDate: '',
        location: 'Gudang Utama Zona E',
        noBarcode: true,
        updatedAt: nowIso,
      },
      {
        id: 'lgk-9',
        barcode: 'NONQR-MATRAS',
        name: 'Matras Gulung',
        category: 'Shelter',
        stock: 30,
        unit: 'Unit',
        minStock: 8,
        expiryDate: '',
        location: 'Gudang Utama Zona D',
        noBarcode: true,
        updatedAt: nowIso,
      },
    ],
    transactions: [],
  };
}

function classifyCategory(text: string): 'assessment' | 'kegiatan' | 'piket' {
  const lower = text.toLowerCase();
  if (
    lower.includes('assessment') ||
    lower.includes('assesment') ||
    lower.includes('kaji cepat') ||
    lower.includes('survei') ||
    lower.includes('survey')
  ) {
    return 'assessment';
  }
  if (lower.includes('piket') || lower.includes('jaga mako') || lower.includes('siaga posko')) {
    return 'piket';
  }
  return 'kegiatan';
}

function isApprovedStatus(status: unknown): boolean {
  const s = String(status || '').trim().toLowerCase();
  return (
    s === 'disetujui' ||
    s === 'diverifikasi' ||
    s === 'verified' ||
    s === 'approved' ||
    s === 'selesai'
  );
}

function computeExpiryAlerts(items: LogisticsItem[]) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const expired: Array<LogisticsItem & { daysLeft: number }> = [];
  const expiringSoon: Array<LogisticsItem & { daysLeft: number }> = [];
  const lowStock: LogisticsItem[] = [];

  for (const item of items) {
    if (item.stock <= item.minStock) {
      lowStock.push(item);
    }
    if (item.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(item.expiryDate)) {
      const exp = new Date(`${item.expiryDate}T00:00:00`);
      const diffDays = Math.ceil((exp.getTime() - now.getTime()) / 86400_000);
      if (diffDays < 0) {
        expired.push({ ...item, daysLeft: diffDays });
      } else if (diffDays <= 30) {
        expiringSoon.push({ ...item, daysLeft: diffDays });
      }
    }
  }

  expired.sort((a, b) => a.daysLeft - b.daysLeft);
  expiringSoon.sort((a, b) => a.daysLeft - b.daysLeft);

  return { expired, expiringSoon, lowStock };
}

export function registerTaganaOpsRoutes(
  app: Express,
  opts: {
    requireAuth: (req: Request, res: Response, next: NextFunction) => void;
    getDb: () => {
      activityReports?: Array<Record<string, unknown>>;
      attendances?: Array<Record<string, unknown>>;
      patrolReports?: Array<Record<string, unknown>>;
    };
  }
) {
  const getBendaharaPath = () => path.join(getDataDir(), 'tagana-bendahara.json');
  const getLogistikPath = () => path.join(getDataDir(), 'tagana-logistik.json');
  const getReportsPath = () => path.join(getDataDir(), 'tagana-reports.json');

  const loadReports = (): TaganaReportsStore => {
    const p = getReportsPath();
    if (!fs.existsSync(p)) {
      const seed: TaganaReportsStore = { reports: [] };
      writeJsonAtomic(p, seed);
      return seed;
    }
    const parsed = readJson<TaganaReportsStore>(p, { reports: [] });
    if (!Array.isArray(parsed.reports)) parsed.reports = [];
    return parsed;
  };

  const saveReports = (store: TaganaReportsStore) => {
    writeJsonAtomic(getReportsPath(), store);
  };

  const loadBendahara = (): TaganaBendaharaStore => {
    const p = getBendaharaPath();
    if (!fs.existsSync(p)) {
      const seed = defaultBendaharaStore();
      writeJsonAtomic(p, seed);
      return seed;
    }
    const parsed = readJson<TaganaBendaharaStore>(p, defaultBendaharaStore());
    if (!Array.isArray(parsed.kasEntries)) parsed.kasEntries = [];
    return parsed;
  };

  const saveBendahara = (store: TaganaBendaharaStore) => {
    writeJsonAtomic(getBendaharaPath(), store);
  };

  const loadLogistik = (): TaganaLogistikStore => {
    const p = getLogistikPath();
    if (!fs.existsSync(p)) {
      const seed = defaultLogistikStore();
      writeJsonAtomic(p, seed);
      return seed;
    }
    const parsed = readJson<TaganaLogistikStore>(p, defaultLogistikStore());
    if (!Array.isArray(parsed.items)) parsed.items = [];
    if (!Array.isArray(parsed.transactions)) parsed.transactions = [];
    return parsed;
  };

  const saveLogistik = (store: TaganaLogistikStore) => {
    writeJsonAtomic(getLogistikPath(), store);
  };

  const getRole = (req: Request): string =>
    String((req as unknown as { currentUser?: { role?: string } }).currentUser?.role || '');

  const getActorId = (req: Request): string =>
    String((req as unknown as { currentUser?: { id?: string } }).currentUser?.id || '');

  const getActorName = (req: Request): string => {
    const u = (req as unknown as { currentUser?: { namaLengkap?: string; username?: string } }).currentUser;
    return String(u?.namaLengkap || u?.username || 'Admin TAGANA');
  };

  const canAccessBendahara = (role: string) =>
    ['super_admin', 'admin_bendahara', 'admin_laporan', 'admin_kelurahan'].includes(role);
  const canEditBendahara = (role: string) => ['super_admin', 'admin_bendahara'].includes(role);

  const canAccessLogistik = (role: string) =>
    ['super_admin', 'admin_logistik', 'cs'].includes(role);

  const canVerifyReports = (role: string) =>
    ['super_admin', 'admin_laporan', 'admin_kelurahan'].includes(role);

  // ==========================
  // LAPORAN ANGGOTA TAGANA (ASSESSMENT / KEGIATAN / PIKET)
  // ==========================
  app.get('/api/tagana-reports', opts.requireAuth, (req, res) => {
    const role = getRole(req);
    const uid = getActorId(req);
    const store = loadReports();
    const isAdmin = ['super_admin', 'admin_laporan', 'admin_bendahara', 'admin_kelurahan'].includes(role);
    const reports = isAdmin
      ? store.reports
      : store.reports.filter((r) => r.actorId === uid);
    res.json({
      reports: reports.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    });
  });

  app.post('/api/tagana-reports', opts.requireAuth, (req, res) => {
    const rawCat = String(req.body?.category || 'kegiatan').toLowerCase();
    const category: 'assessment' | 'kegiatan' | 'piket' =
      rawCat === 'assessment' || rawCat === 'assesment'
        ? 'assessment'
        : rawCat === 'piket'
          ? 'piket'
          : 'kegiatan';
    const title = String(req.body?.title || '').trim();
    const location = String(req.body?.location || '').trim();
    const description = String(req.body?.description || '').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || ''))
      ? String(req.body.date)
      : new Date().toISOString().slice(0, 10);

    if (!title || !location) {
      res.status(400).json({ error: 'Judul laporan dan lokasi/kecamatan wajib diisi.' });
      return;
    }

    const store = loadReports();
    const report: TaganaMemberReport = {
      id: `tgn-rpt-${crypto.randomUUID()}`,
      category,
      title,
      location,
      description,
      date,
      status: 'Menunggu',
      actorId: getActorId(req),
      actorName: getActorName(req),
      createdAt: new Date().toISOString(),
    };
    store.reports.unshift(report);
    saveReports(store);
    res.status(201).json({ report });
  });

  app.patch('/api/tagana-reports/:id/verify', opts.requireAuth, (req, res) => {
    if (!canVerifyReports(getRole(req))) {
      res.status(403).json({ error: 'Hanya Admin Laporan Anggota & Super Admin yang dapat memverifikasi laporan.' });
      return;
    }
    const id = String(req.params.id || '');
    const statusRaw = String(req.body?.status || '').trim();
    const status: 'Disetujui' | 'Ditolak' = statusRaw === 'Ditolak' ? 'Ditolak' : 'Disetujui';
    const reviewNote = String(req.body?.reviewNote || '').trim();

    const store = loadReports();
    const report = store.reports.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'Laporan anggota tidak ditemukan.' });
      return;
    }
    report.status = status;
    report.reviewNote = reviewNote;
    report.reviewedBy = getActorName(req);
    report.reviewedAt = new Date().toISOString();
    saveReports(store);
    res.json({ report });
  });

  app.delete('/api/tagana-reports/:id', opts.requireAuth, (req, res) => {
    const id = String(req.params.id || '');
    const role = getRole(req);
    const uid = getActorId(req);
    const store = loadReports();
    const report = store.reports.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }
    if (!canVerifyReports(role) && report.actorId !== uid) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    store.reports = store.reports.filter((r) => r.id !== id);
    saveReports(store);
    res.json({ ok: true });
  });

  // ==========================
  // BENDAHARA ENDPOINTS
  // ==========================
  app.get('/api/bendahara/summary', opts.requireAuth, (req, res) => {
    if (!canAccessBendahara(getRole(req))) {
      res.status(403).json({ error: 'Akses khusus Bendahara & Super Admin TAGANA.' });
      return;
    }
    const store = loadBendahara();
    const dbRef = opts.getDb();

    const autoExpenses: AutoExpenseItem[] = [];

    // 0. Approved TAGANA member reports (Assessment / Kegiatan / Piket) -> Rp 150.000 each
    const taganaReports = loadReports().reports;
    for (const r of taganaReports) {
      if (r.status !== 'Disetujui') continue;
      autoExpenses.push({
        id: `auto-tgn-${r.id}`,
        category: r.category,
        title: `${r.title} (${r.location})`,
        actorName: r.actorName,
        date: r.date,
        amount: MOBILIZATION_RATE_IDR,
        sourceType: 'activity_report',
      });
    }

    // 1. Legacy verified activity reports -> Assessment / Kegiatan / Piket (Rp 150.000 each)
    const activityReports = Array.isArray(dbRef.activityReports) ? dbRef.activityReports : [];
    for (const r of activityReports) {
      const status = r.status ?? r.verificationStatus ?? r.tahap;
      if (!isApprovedStatus(status)) continue;
      const title = String(r.judul || r.title || r.kegiatan || r.deskripsi || 'Laporan Kegiatan');
      const desc = String(r.deskripsi || r.description || r.kategori || r.jenis || '');
      const category = classifyCategory(`${title} ${desc}`);
      autoExpenses.push({
        id: `auto-act-${String(r.id || crypto.randomUUID())}`,
        category,
        title,
        actorName: String(r.namaAnggota || r.anggotaName || r.reportedByName || r.username || 'Anggota TAGANA'),
        unitTugas: r.unitTugas ? String(r.unitTugas) : undefined,
        date: String(r.tanggal || r.date || r.createdAt || new Date().toISOString()).slice(0, 10),
        amount: MOBILIZATION_RATE_IDR,
        sourceType: 'activity_report',
      });
    }

    // 2. Verified attendance records -> Piket (Rp 150.000 each)
    const attendances = Array.isArray(dbRef.attendances) ? dbRef.attendances : [];
    for (const a of attendances) {
      const status = a.verificationStatus ?? a.statusVerifikasi ?? a.status;
      // Count verified check-ins (explicitly approved/verified or completed clock-out)
      const isVerified =
        isApprovedStatus(status) ||
        Boolean(a.verifiedAt) ||
        Boolean(a.clockOutAt && status !== 'Ditolak');
      if (!isVerified) continue;
      autoExpenses.push({
        id: `auto-att-${String(a.id || crypto.randomUUID())}`,
        category: 'piket',
        title: `Piket Siaga (${String(a.shift || 'Harian')})`,
        actorName: String(a.namaLengkap || a.anggotaName || a.userName || a.username || 'Anggota TAGANA'),
        unitTugas: a.unitTugas ? String(a.unitTugas) : undefined,
        date: String(a.date || a.tanggal || a.clockInAt || a.createdAt || new Date().toISOString()).slice(0, 10),
        amount: MOBILIZATION_RATE_IDR,
        sourceType: 'attendance',
      });
    }

    autoExpenses.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const kasMasuk = store.kasEntries
      .filter((e) => e.type === 'masuk')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const keluarManual = store.kasEntries
      .filter((e) => e.type === 'keluar')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);

    const countAssessment = autoExpenses.filter((e) => e.category === 'assessment').length;
    const countKegiatan = autoExpenses.filter((e) => e.category === 'kegiatan').length;
    const countPiket = autoExpenses.filter((e) => e.category === 'piket').length;
    const totalAssessment = countAssessment * MOBILIZATION_RATE_IDR;
    const totalKegiatan = countKegiatan * MOBILIZATION_RATE_IDR;
    const totalPiket = countPiket * MOBILIZATION_RATE_IDR;
    const keluarOtomatis = totalAssessment + totalKegiatan + totalPiket;
    const totalKeluar = keluarOtomatis + keluarManual;
    const saldoAkhir = kasMasuk - totalKeluar;

    res.json({
      ratePerUnit: MOBILIZATION_RATE_IDR,
      kasEntries: store.kasEntries.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
      autoExpenses,
      totals: {
        kasMasuk,
        keluarOtomatis,
        keluarManual,
        totalKeluar,
        saldoAkhir,
        countAssessment,
        countKegiatan,
        countPiket,
        totalAssessment,
        totalKegiatan,
        totalPiket,
      },
    });
  });

  app.post('/api/bendahara/kas', opts.requireAuth, (req, res) => {
    if (!canEditBendahara(getRole(req))) {
      res.status(403).json({ error: 'Hanya Admin Bendahara & Super Admin yang dapat menambah kas.' });
      return;
    }
    const type = req.body?.type === 'keluar' ? 'keluar' : 'masuk';
    const amount = Number(req.body?.amount);
    const source = String(req.body?.source || '').trim();
    const description = String(req.body?.description || '').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || ''))
      ? String(req.body.date)
      : new Date().toISOString().slice(0, 10);

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal kas harus berupa angka lebih dari 0.' });
      return;
    }
    if (!source) {
      res.status(400).json({ error: 'Sumber / kategori kas wajib diisi.' });
      return;
    }

    const store = loadBendahara();
    const entry: KasEntry = {
      id: `kas-${crypto.randomUUID()}`,
      type,
      amount: Math.round(amount),
      source,
      description,
      date,
      createdBy: getActorName(req),
      createdAt: new Date().toISOString(),
    };
    store.kasEntries.unshift(entry);
    saveBendahara(store);
    res.status(201).json({ entry });
  });

  app.delete('/api/bendahara/kas/:id', opts.requireAuth, (req, res) => {
    if (!canEditBendahara(getRole(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const id = String(req.params.id || '');
    const store = loadBendahara();
    const before = store.kasEntries.length;
    store.kasEntries = store.kasEntries.filter((e) => e.id !== id);
    if (store.kasEntries.length === before) {
      res.status(404).json({ error: 'Data kas tidak ditemukan.' });
      return;
    }
    saveBendahara(store);
    res.json({ ok: true });
  });

  // ==========================
  // LOGISTIK ENDPOINTS
  // ==========================
  app.get('/api/logistik/data', opts.requireAuth, (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses khusus Admin Logistik & Super Admin TAGANA.' });
      return;
    }
    const store = loadLogistik();
    const alerts = computeExpiryAlerts(store.items);
    res.json({
      items: store.items,
      transactions: store.transactions.slice(0, 100),
      alerts,
    });
  });

  // Lookup barcode produk (cek inventaris lokal dulu, lalu Open Food Facts API untuk produk kemasan baru)
  const mapExternalCategory = (tags: string[], productName: string): string => {
    const joined = `${tags.join(' ')} ${productName}`.toLowerCase();
    if (/obat|medical|health|vitamin|antisept|p3k|apotek|farmasi|paracetamol/.test(joined)) {
      return 'Medis';
    }
    if (/soap|sabun|shampo|toothpaste|pasta gigi|hygiene|tissue|tisu|detergent|popok|diaper|pembalut/.test(joined)) {
      return 'Sandang & Hygiene';
    }
    if (/tenda|terpal|selimut|matras|shelter/.test(joined)) {
      return 'Shelter';
    }
    if (/senter|lamp|baterai|tali|sar|helm|pelampung|sepatu/.test(joined)) {
      return 'Peralatan SAR';
    }
    if (
      /food|drink|beverage|water|mineral|noodle|mie|rice|beras|milk|susu|bread|roti|biscuit|biskuit|sarden|fish|oil|minyak|sugar|gula|coffee|kopi|tea|teh|snack|makan|minum|canned|kaleng/.test(
        joined
      )
    ) {
      return 'Pangan';
    }
    return 'Pangan';
  };

  app.get('/api/logistik/lookup/:barcode', opts.requireAuth, async (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses khusus Admin Logistik & Super Admin TAGANA.' });
      return;
    }
    const rawBarcode = String(req.params.barcode || '').trim();
    const barcode = rawBarcode.toUpperCase();
    if (!barcode) {
      res.status(400).json({ error: 'Kode barcode wajib diisi.' });
      return;
    }

    // 1. Cek inventaris gudang lokal terlebih dahulu (instan)
    const store = loadLogistik();
    const localItem = store.items.find((it) => it.barcode.toUpperCase() === barcode);
    if (localItem) {
      res.json({
        found: true,
        source: 'inventory',
        barcode: localItem.barcode,
        name: localItem.name,
        category: localItem.category,
        unit: localItem.unit,
        stock: localItem.stock,
        expiryDate: localItem.expiryDate || '',
        location: localItem.location || '',
        item: localItem,
      });
      return;
    }

    // 2. Fallback ke Open Food Facts API untuk barcode retail numerik (EAN-8 / UPC / EAN-13 / GTIN-14)
    if (!/^\d{8,14}$/.test(rawBarcode)) {
      res.json({ found: false, source: 'none', barcode });
      return;
    }

    try {
      const apiUrl = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(rawBarcode)}.json?fields=product_name,product_name_id,brands,quantity,categories_tags,image_small_url`;
      const upstream = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'TAGANA-Kota-Bandung-Logistik/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(3500),
      });
      if (!upstream.ok) {
        res.json({ found: false, source: 'none', barcode });
        return;
      }
      const payload = (await upstream.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          product_name_id?: string;
          brands?: string;
          quantity?: string;
          categories_tags?: string[];
          image_small_url?: string;
        };
      };
      const prod = payload?.product;
      const rawName = String(prod?.product_name_id || prod?.product_name || '').trim();
      if (payload?.status !== 1 || !rawName) {
        res.json({ found: false, source: 'none', barcode });
        return;
      }
      const brand = String(prod?.brands || '').split(',')[0].trim();
      const qtyLabel = String(prod?.quantity || '').trim();
      const nameParts = [
        brand && !rawName.toLowerCase().includes(brand.toLowerCase()) ? brand : '',
        rawName,
        qtyLabel && !rawName.toLowerCase().includes(qtyLabel.toLowerCase()) ? qtyLabel : '',
      ].filter(Boolean);
      const displayName = nameParts.join(' ');
      const tags = Array.isArray(prod?.categories_tags) ? prod.categories_tags : [];

      res.json({
        found: true,
        source: 'openfoodfacts',
        barcode: rawBarcode,
        name: displayName,
        brand,
        category: mapExternalCategory(tags, displayName),
        unit: 'Pcs',
        imageUrl: String(prod?.image_small_url || ''),
      });
    } catch {
      res.json({ found: false, source: 'none', barcode });
    }
  });

  app.post('/api/logistik/items', opts.requireAuth, (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const noBarcode = Boolean(req.body?.noBarcode);
    const rawBarcode = String(req.body?.barcode || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const category = String(req.body?.category || 'Umum').trim();
    const stock = Number(req.body?.stock ?? 0);
    const unit = String(req.body?.unit || 'Pcs').trim();
    const minStock = Number(req.body?.minStock ?? 5);
    const expiryDate = String(req.body?.expiryDate || '').trim();
    const location = String(req.body?.location || '').trim();
    const source = String(req.body?.source || '').trim();

    if (!name) {
      res.status(400).json({ error: 'Nama barang wajib diisi.' });
      return;
    }
    const slug = name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 10) || 'ITEM';
    const barcode = rawBarcode || (noBarcode ? `NONQR-${slug}-${Date.now().toString().slice(-4)}` : '');

    if (!barcode) {
      res.status(400).json({
        error: 'Kode barcode/QR wajib diisi, atau centang "Barang tanpa barcode/QR kemasan".',
      });
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      res.status(400).json({ error: 'Stok tidak valid.' });
      return;
    }

    const store = loadLogistik();
    const existing = store.items.find(
      (it) =>
        it.barcode.toUpperCase() === barcode ||
        (noBarcode && it.noBarcode && it.name.trim().toLowerCase() === name.toLowerCase())
    );
    const nowIso = new Date().toISOString();

    if (existing) {
      existing.stock += Math.round(stock);
      existing.name = name || existing.name;
      if (category) existing.category = category;
      if (unit) existing.unit = unit;
      if (expiryDate) existing.expiryDate = expiryDate;
      if (location) existing.location = location;
      if (source) existing.source = source;
      if (noBarcode) existing.noBarcode = true;
      existing.updatedAt = nowIso;

      if (stock > 0) {
        store.transactions.unshift({
          id: `trx-${crypto.randomUUID()}`,
          type: 'masuk',
          refCode: `LGK-IN-${Date.now().toString().slice(-6)}`,
          destination: source || existing.source || 'Gudang Mako TAGANA',
          notes: 'Penambahan stok (scan/input ulang barang)',
          items: [
            {
              itemId: existing.id,
              barcode: existing.barcode,
              name: existing.name,
              qty: Math.round(stock),
              unit: existing.unit,
            },
          ],
          actorName: getActorName(req),
          createdAt: nowIso,
        });
      }
      saveLogistik(store);
      res.json({ item: existing, merged: true });
      return;
    }

    const newItem: LogisticsItem = {
      id: `lgk-${crypto.randomUUID()}`,
      barcode,
      name,
      category,
      stock: Math.round(stock),
      unit,
      minStock: Number.isFinite(minStock) && minStock >= 0 ? Math.round(minStock) : 5,
      expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(expiryDate) ? expiryDate : '',
      location,
      source,
      noBarcode: noBarcode || barcode.startsWith('NONQR-'),
      updatedAt: nowIso,
    };
    store.items.unshift(newItem);

    if (newItem.stock > 0) {
      store.transactions.unshift({
        id: `trx-${crypto.randomUUID()}`,
        type: 'masuk',
        refCode: `LGK-IN-${Date.now().toString().slice(-6)}`,
        destination: source || 'Gudang Mako TAGANA',
        notes: 'Barang baru masuk',
        items: [
          {
            itemId: newItem.id,
            barcode: newItem.barcode,
            name: newItem.name,
            qty: newItem.stock,
            unit: newItem.unit,
          },
        ],
        actorName: getActorName(req),
        createdAt: nowIso,
      });
    }
    saveLogistik(store);
    res.status(201).json({ item: newItem, merged: false });
  });

  app.put('/api/logistik/items/:id', opts.requireAuth, (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const id = String(req.params.id || '');
    const store = loadLogistik();
    const item = store.items.find((it) => it.id === id);
    if (!item) {
      res.status(404).json({ error: 'Barang tidak ditemukan.' });
      return;
    }
    if (req.body?.name !== undefined) item.name = String(req.body.name).trim() || item.name;
    if (req.body?.barcode !== undefined) item.barcode = String(req.body.barcode).trim().toUpperCase() || item.barcode;
    if (req.body?.category !== undefined) item.category = String(req.body.category).trim() || item.category;
    if (req.body?.unit !== undefined) item.unit = String(req.body.unit).trim() || item.unit;
    if (req.body?.stock !== undefined && Number.isFinite(Number(req.body.stock))) {
      item.stock = Math.max(0, Math.round(Number(req.body.stock)));
    }
    if (req.body?.minStock !== undefined && Number.isFinite(Number(req.body.minStock))) {
      item.minStock = Math.max(0, Math.round(Number(req.body.minStock)));
    }
    if (req.body?.expiryDate !== undefined) {
      const exp = String(req.body.expiryDate).trim();
      item.expiryDate = /^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : '';
    }
    if (req.body?.location !== undefined) item.location = String(req.body.location).trim();
    if (req.body?.source !== undefined) item.source = String(req.body.source).trim();
    item.updatedAt = new Date().toISOString();
    saveLogistik(store);
    res.json({ item });
  });

  app.delete('/api/logistik/items/:id', opts.requireAuth, (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const id = String(req.params.id || '');
    const store = loadLogistik();
    const before = store.items.length;
    store.items = store.items.filter((it) => it.id !== id);
    if (store.items.length === before) {
      res.status(404).json({ error: 'Barang tidak ditemukan.' });
      return;
    }
    saveLogistik(store);
    res.json({ ok: true });
  });

  // Dorong Logistik (Barang Keluar) — otomatis mengurangi stok
  app.post('/api/logistik/dispatch', opts.requireAuth, (req, res) => {
    if (!canAccessLogistik(getRole(req))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const destination = String(req.body?.destination || '').trim();
    const recipientName = String(req.body?.recipientName || '').trim();
    const recipientPhone = String(req.body?.recipientPhone || '').trim();
    const notes = String(req.body?.notes || '').trim();
    const rawLines = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!destination) {
      res.status(400).json({ error: 'Tujuan dorong logistik (kecamatan / posko / lokasi) wajib diisi.' });
      return;
    }
    if (rawLines.length === 0) {
      res.status(400).json({ error: 'Belum ada barang yang dipilih untuk didorong keluar.' });
      return;
    }

    const store = loadLogistik();
    const resolved: Array<{ item: LogisticsItem; qty: number }> = [];

    for (const line of rawLines) {
      const code = String(line?.barcode || '').trim().toUpperCase();
      const qty = Math.round(Number(line?.qty || 0));
      if (!code || qty <= 0) {
        res.status(400).json({ error: `Kode atau jumlah barang tidak valid (${code || 'kosong'}).` });
        return;
      }
      const item = store.items.find((it) => it.barcode.toUpperCase() === code);
      if (!item) {
        res.status(404).json({ error: `Barang dengan kode "${code}" tidak ditemukan di inventaris.` });
        return;
      }
      if (item.stock < qty) {
        res.status(400).json({
          error: `Stok "${item.name}" tidak cukup. Tersedia ${item.stock} ${item.unit}, diminta ${qty} ${item.unit}.`,
        });
        return;
      }
      resolved.push({ item, qty });
    }

    const nowIso = new Date().toISOString();
    const lines: LogisticsTransactionLine[] = [];
    for (const { item, qty } of resolved) {
      item.stock -= qty;
      item.updatedAt = nowIso;
      lines.push({
        itemId: item.id,
        barcode: item.barcode,
        name: item.name,
        qty,
        unit: item.unit,
      });
    }

    const trx: LogisticsTransaction = {
      id: `trx-${crypto.randomUUID()}`,
      type: 'keluar',
      refCode: `LGK-OUT-${Date.now().toString().slice(-6)}`,
      destination,
      recipientName,
      recipientPhone,
      notes,
      items: lines,
      actorName: getActorName(req),
      createdAt: nowIso,
    };
    store.transactions.unshift(trx);
    saveLogistik(store);

    res.status(201).json({
      transaction: trx,
      items: store.items,
      alerts: computeExpiryAlerts(store.items),
    });
  });
}
