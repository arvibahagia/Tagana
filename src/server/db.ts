import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const dbPath = path.resolve(process.env.DB_PATH || './data/tagana.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

// Pragmas for integrity & concurrency
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function genId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      niat TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ANGGOTA',
      phone TEXT,
      kecamatan TEXT NOT NULL,
      specialization TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);
    CREATE INDEX IF NOT EXISTS idx_users_kecamatan ON users(kecamatan);

    CREATE TABLE IF NOT EXISTS face_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      embedding_vector TEXT NOT NULL,
      engine_version TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS geofence_zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      radius_meters INTEGER NOT NULL DEFAULT 200,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendances (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      geofence_id TEXT REFERENCES geofence_zones(id) ON DELETE SET NULL,
      type TEXT NOT NULL,
      activity_type TEXT NOT NULL DEFAULT 'PIKET',
      check_in_at TEXT NOT NULL,
      check_out_at TEXT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      distance_meters REAL NOT NULL,
      accuracy_meters REAL,
      face_score REAL NOT NULL,
      liveness_passed INTEGER NOT NULL DEFAULT 0,
      antispoof_score REAL NOT NULL,
      engine_used TEXT NOT NULL,
      notes TEXT,
      verification_status TEXT NOT NULL DEFAULT 'VERIFIED',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_att_user ON attendances(user_id, check_in_at);

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      report_code TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      severity TEXT,
      kecamatan TEXT NOT NULL,
      kelurahan TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      metadata_json TEXT,
      photos_json TEXT NOT NULL DEFAULT '[]',
      verification_status TEXT NOT NULL DEFAULT 'PENDING',
      verified_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      verified_at TEXT,
      verification_note TEXT,
      reported_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reports_cat_status ON reports(category, verification_status);
    CREATE INDEX IF NOT EXISTS idx_reports_kecamatan ON reports(kecamatan);
    CREATE INDEX IF NOT EXISTS idx_reports_reported_at ON reports(reported_at);

    CREATE TABLE IF NOT EXISTS deployment_payouts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL,
      source_id TEXT NOT NULL,
      activity_type TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 150000,
      status TEXT NOT NULL DEFAULT 'PENDING',
      proof_url TEXT,
      notes TEXT,
      approved_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      approved_at TEXT,
      paid_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, source_type, source_id)
    );
    CREATE INDEX IF NOT EXISTS idx_payouts_status ON deployment_payouts(status);

    CREATE TABLE IF NOT EXISTS finance_ledger (
      id TEXT PRIMARY KEY,
      tx_code TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      category TEXT NOT NULL,
      amount INTEGER NOT NULL,
      description TEXT NOT NULL,
      proof_url TEXT,
      payout_id TEXT REFERENCES deployment_payouts(id) ON DELETE SET NULL,
      recorded_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      tx_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ledger_type_date ON finance_ledger(type, tx_date);

    CREATE TABLE IF NOT EXISTS logistics_items (
      id TEXT PRIMARY KEY,
      sku TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL,
      current_stock INTEGER NOT NULL DEFAULT 0,
      min_stock INTEGER NOT NULL DEFAULT 10,
      nearest_expiry_date TEXT,
      location TEXT DEFAULT 'Gudang Utama Mako',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS logistics_movements (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES logistics_items(id) ON DELETE CASCADE,
      movement_type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      stock_before INTEGER NOT NULL,
      stock_after INTEGER NOT NULL,
      related_report_id TEXT REFERENCES reports(id) ON DELETE SET NULL,
      source_or_destination TEXT NOT NULL,
      recipient_name TEXT,
      document_no TEXT,
      notes TEXT,
      created_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS logistics_requests (
      id TEXT PRIMARY KEY,
      request_code TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kecamatan TEXT NOT NULL,
      kelurahan TEXT NOT NULL,
      letter_number TEXT,
      letter_date TEXT,
      title TEXT NOT NULL,
      description TEXT,
      related_report_id TEXT REFERENCES reports(id) ON DELETE SET NULL,
      file_name TEXT NOT NULL,
      stored_file_name TEXT NOT NULL,
      file_mime TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'SUBMITTED',
      admin_note TEXT,
      reviewed_by_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

export function seedIfEmpty(force = false): void {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0 && !force) return;

  console.log('Inisialisasi seed database SQLite (node:sqlite) TAGANA Kota Bandung...');
  const ts = nowIso();
  const passwordHash = bcrypt.hashSync('TaganaBDG2027!', 10);

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, niat, name, email, password_hash, role, phone, kecamatan, specialization, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const usersSeed = [
    ['usr_admin', '3273.01.0001', 'Raden Hendra Kusumah', 'admin.utama@tagana-bandung.internal', 'ADMIN_UTAMA', '081220001001', 'Sumur Bandung', 'Komandan Operasi & Manajemen Posko'],
    ['usr_bendahara', '3273.02.0002', 'Siti Rahmawati', 'bendahara@tagana-bandung.internal', 'ADMIN_BENDAHARA', '081220001002', 'Coblong', 'Administrasi Keuangan & Personel'],
    ['usr_logistik', '3273.03.0003', 'Dedi Supriyadi', 'logistik@tagana-bandung.internal', 'ADMIN_LOGISTIK', '081220001003', 'Batununggal', 'Manajemen Gudang & Bantuan Sosial'],
    ['usr_laporan', '3273.04.0004', 'Nadia Putri Lestari', 'laporan@tagana-bandung.internal', 'ADMIN_LAPORAN', '081220001004', 'Lengkong', 'Pusdalops & Verifikasi Pelaporan'],
    ['usr_anggota', '3273.05.0101', 'Agung Pratama', 'anggota@tagana-bandung.internal', 'ANGGOTA', '081220002101', 'Gedebage', 'Assessment & Evakuasi Air'],
    ['usr_rizky', '3273.05.0102', 'Rizky Maulana', 'rizky.maulana@tagana-bandung.internal', 'ANGGOTA', '081220002102', 'Cicendo', 'Dapur Umum Lapangan (DUL)'],
    ['usr_fajar', '3273.05.0103', 'Fajar Nugraha', 'fajar.nugraha@tagana-bandung.internal', 'ANGGOTA', '081220002103', 'Cidadap', 'Penanganan Longsor & Vertical Rescue'],
  ];

  for (const [id, niat, name, email, role, phone, kecamatan, spec] of usersSeed) {
    insertUser.run(id, niat, name, email, passwordHash, role, phone, kecamatan, spec, ts, ts);
  }

  db.prepare(`
    INSERT OR IGNORE INTO geofence_zones (id, name, address, latitude, longitude, radius_meters, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    'zone_mako_bdg',
    'Mako TAGANA Dinas Sosial Kota Bandung',
    'Jl. Sindang Sirna No. 40, Gegerkalong, Kec. Sukasari, Kota Bandung',
    -6.9175,
    107.6191,
    200,
    ts,
    ts
  );

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const daysAgo = (d: number) => new Date(now - d * 86400_000).toISOString();

  const insertAtt = db.prepare(`
    INSERT OR IGNORE INTO attendances (id, user_id, geofence_id, type, activity_type, check_in_at, latitude, longitude, distance_meters, accuracy_meters, face_score, liveness_passed, antispoof_score, engine_used, notes, verification_status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
  `);
  insertAtt.run('att_seed_1', 'usr_anggota', 'zone_mako_bdg', 'CHECK_IN', 'PIKET', hoursAgo(4), -6.9173, 107.6193, 31.4, 8.5, 0.78, 0.91, 'Fallback: Human (seeded)', 'Piket Siaga Pagi Mako.', 'VERIFIED', ts);
  insertAtt.run('att_seed_2', 'usr_rizky', 'zone_mako_bdg', 'CHECK_IN', 'PIKET', hoursAgo(5), -6.9176, 107.6189, 24.8, 10.2, 0.81, 0.94, 'ONNX ArcFace + MiniFASNetV2 (seeded)', 'Serah terima shift malam.', 'VERIFIED', ts);

  const insertRep = db.prepare(`
    INSERT OR IGNORE INTO reports (id, report_code, user_id, category, title, description, severity, kecamatan, kelurahan, latitude, longitude, metadata_json, photos_json, verification_status, verified_by_id, verified_at, reported_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?)
  `);
  insertRep.run('rep_seed_1', 'TGN-ASS-2027-001', 'usr_anggota', 'ASSESSMENT', 'Genangan Banjir Luapan Sungai Cinambo — Gedebage', 'Genangan air setinggi 40–65 cm pasca hujan intensitas tinggi selama 3 jam.', 'TINGGI', 'Gedebage', 'Rancabolang', -6.9498, 107.6942, JSON.stringify({ disasterType: 'Banjir', affectedKK: 42, affectedPeople: 158 }), 'VERIFIED', 'usr_laporan', ts, daysAgo(1), ts, ts);
  insertRep.run('rep_seed_2', 'TGN-ASS-2027-002', 'usr_fajar', 'ASSESSMENT', 'Longsor Tebing Penahan Tanah — Ciumbuleuit Cidadap', 'Tebing penahan tanah sepanjang 12 meter bergeser akibat saturasi air hujan.', 'KRITIS', 'Cidadap', 'Ciumbuleuit', -6.8662, 107.6036, JSON.stringify({ disasterType: 'Tanah Longsor', affectedKK: 6, affectedPeople: 24 }), 'VERIFIED', 'usr_laporan', ts, hoursAgo(6), ts, ts);
  insertRep.run('rep_seed_3', 'TGN-ASS-2027-003', 'usr_rizky', 'ASSESSMENT', 'Angin Kencang & Pohon Tumbang — Cicendo', 'Pohon pelindung jalan tumbang menimpa kanopi kios dan mengganggu arus lalu lintas.', 'SEDANG', 'Cicendo', 'Pasirkaliki', -6.9061, 107.5966, JSON.stringify({ disasterType: 'Pohon Tumbang', affectedKK: 2, affectedPeople: 7 }), 'PENDING', null, null, hoursAgo(3), ts, ts);
  insertRep.run('rep_seed_4', 'TGN-KEG-2027-001', 'usr_rizky', 'KEGIATAN', 'Simulasi Dapur Umum Lapangan (DUL) Zona Bandung Timur', 'Pelatihan teknis penyiapan 500 porsi makanan siap saji dalam 2 jam.', null, 'Antapani', 'Antapani Tengah', -6.9128, 107.6611, JSON.stringify({ organizer: 'Dinas Sosial Kota Bandung' }), 'VERIFIED', 'usr_laporan', ts, daysAgo(2), ts, ts);
  insertRep.run('rep_seed_5', 'TGN-KEG-2027-002', 'usr_anggota', 'KEGIATAN', 'Apel Siaga & Pengecekan Armada Rescue', 'Pemeriksaan rutin perahu karet, tenda serbaguna, dan genset di halaman Mako.', null, 'Sumur Bandung', 'Babakan Ciamis', -6.9147, 107.6119, JSON.stringify({ organizer: 'Komando TAGANA' }), 'VERIFIED', 'usr_laporan', ts, daysAgo(4), ts, ts);
  insertRep.run('rep_seed_6', 'TGN-PKT-2027-001', 'usr_anggota', 'PIKET', 'Laporan Piket Shift Pagi — Mako Utama', 'Situasi wilayah Kota Bandung terpantau kondusif berawan.', null, 'Sumur Bandung', 'Braga', -6.9179, 107.6188, JSON.stringify({ shift: 'PAGI (07.00–15.00 WIB)' }), 'VERIFIED', 'usr_laporan', ts, hoursAgo(4), ts, ts);

  const insertLedger = db.prepare(`
    INSERT OR IGNORE INTO finance_ledger (id, tx_code, type, category, amount, description, recorded_by_id, tx_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'usr_bendahara', ?, ?)
  `);
  insertLedger.run('ldg_1', 'KAS-IN-2027-001', 'INCOME', 'Hibah Operasional Dinas Sosial', 15000000, 'Alokasi dana operasional kesiapsiagaan & uang pengerahan Triwulan I 2027.', daysAgo(10), ts);
  insertLedger.run('ldg_2', 'KAS-OUT-2027-001', 'EXPENSE', 'Uang Pengerahan Personel', 150000, 'Pencairan uang pengerahan Assessment Banjir Gedebage — Agung Pratama.', daysAgo(1), ts);
  insertLedger.run('ldg_3', 'KAS-OUT-2027-002', 'EXPENSE', 'BBM & Armada Rescue', 450000, 'Pengisian BBM armada truk logistik dan mobil rescue posko.', daysAgo(3), ts);

  const insertPayout = db.prepare(`
    INSERT OR IGNORE INTO deployment_payouts (id, user_id, source_type, source_id, activity_type, amount, status, notes, approved_by_id, approved_at, paid_by_id, paid_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 150000, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPayout.run('pay_1', 'usr_anggota', 'REPORT', 'rep_seed_1', 'ASSESSMENT', 'PAID', 'Dibayar via transfer bendahara.', 'usr_bendahara', ts, 'usr_bendahara', ts, ts, ts);
  insertPayout.run('pay_2', 'usr_fajar', 'REPORT', 'rep_seed_2', 'ASSESSMENT', 'APPROVED', 'Menunggu pencairan tahap mingguan.', 'usr_bendahara', ts, null, null, ts, ts);
  insertPayout.run('pay_3', 'usr_rizky', 'REPORT', 'rep_seed_4', 'KEGIATAN', 'PENDING', 'Otomatis diajukan dari laporan terverifikasi.', null, null, null, null, ts, ts);
  insertPayout.run('pay_4', 'usr_anggota', 'ATTENDANCE', 'att_seed_1', 'PIKET', 'PENDING', 'Pengajuan otomatis dari absensi piket Mako.', null, null, null, null, ts, ts);

  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO logistics_items (id, sku, name, category, unit, current_stock, min_stock, nearest_expiry_date, location, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertItem.run('itm_1', 'LOG-PNG-001', 'Beras Medium Buffer Stock', 'PANGAN', 'Karung (25 Kg)', 42, 15, '2027-08-30', 'Rak Pangan A1', ts, ts);
  insertItem.run('itm_2', 'LOG-PNG-002', 'Makanan Siap Saji (Lauk Pauk)', 'PANGAN', 'Paket', 8, 25, '2027-02-10', 'Rak Pangan A2', ts, ts);
  insertItem.run('itm_3', 'LOG-PNG-003', 'Air Mineral Dus (24x600ml)', 'PANGAN', 'Dus', 65, 20, '2027-12-01', 'Pallet Pangan B1', ts, ts);
  insertItem.run('itm_4', 'LOG-SHL-001', 'Terpal Plastik Ukuran 4x6 Meter', 'SHELTER', 'Lembar', 18, 10, null, 'Rak Shelter C1', ts, ts);
  insertItem.run('itm_5', 'LOG-SHL-002', 'Tenda Keluarga (Family Tent)', 'SHELTER', 'Unit', 4, 5, null, 'Area Tenda C2', ts, ts);
  insertItem.run('itm_6', 'LOG-FK-001', 'Family Kit Standar Kemensos', 'FAMILY_KIT', 'Paket', 30, 12, '2028-03-15', 'Rak Kit D1', ts, ts);
  insertItem.run('itm_7', 'LOG-SND-001', 'Selimut Woll Tanggap Darurat', 'SANDANG', 'Lembar', 55, 20, null, 'Rak Sandang E1', ts, ts);
  insertItem.run('itm_8', 'LOG-RSC-001', 'Pelampung Rescue (Life Jacket)', 'ALAT_RESCUE', 'Unit', 14, 10, null, 'Ruang Peralatan SAR', ts, ts);

  const insertMov = db.prepare(`
    INSERT OR IGNORE INTO logistics_movements (id, item_id, movement_type, quantity, stock_before, stock_after, related_report_id, source_or_destination, recipient_name, document_no, notes, created_by_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'usr_logistik', ?)
  `);
  insertMov.run('mov_1', 'itm_1', 'IN', 50, 0, 50, null, 'Dinas Sosial Provinsi Jawa Barat', 'Dedi Supriyadi', 'BAST-IN/2027/01/001', 'Droping stok cadangan awal tahun.', daysAgo(9));
  insertMov.run('mov_2', 'itm_1', 'OUT', 8, 50, 42, 'rep_seed_1', 'Posko Banjir Rancabolang, Gedebage', 'Agung Pratama', 'BAST-OUT/2027/01/001', 'Distribusi darurat tahap 1.', daysAgo(1));

  db.prepare(`
    INSERT OR IGNORE INTO audit_logs (id, actor_id, action, entity_type, entity_id, details_json, created_at)
    VALUES ('aud_init', 'usr_admin', 'SYSTEM_SEED_INITIALIZED', 'SYSTEM', 'TAGANA-BDG-INIT', ?, ?)
  `).run(JSON.stringify({ message: 'Database node:sqlite TAGANA Kota Bandung siap.', timezone: 'Asia/Jakarta' }), ts);

  console.log('Seed selesai!');
}

initSchema();
seedIfEmpty();
