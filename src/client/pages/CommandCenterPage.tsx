import { useEffect, useState, useCallback } from 'preact/hooks';
import {
  Users,
  Wallet,
  Package,
  AlertTriangle,
  Filter,
  MapPin,
  FileText,
  RefreshCw,
} from 'lucide-preact';
import { Link } from '@/lib/router';
import { KECAMATAN_KOTA_BANDUNG, formatRupiah } from '@/lib/format';
import IncidentMap, { type MapReportItem } from '@/components/IncidentMap';

interface SummaryData {
  personnel: { activeUsers: number; todayAttendances: number; totalReports: number; pendingReports: number };
  finance: { cashBalance: number; totalPaidPayouts: number; pendingPayoutCount: number };
  logistics: { totalSku: number; monthlyMovements: number; criticalStockCount: number; nearExpiryCount: number };
}

export default function CommandCenterPage() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [reports, setReports] = useState<MapReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (category) qs.set('category', category);
      if (kecamatan) qs.set('kecamatan', kecamatan);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);

      const [sumRes, repRes] = await Promise.all([
        fetch('/api/dashboard/summary', { cache: 'no-store' }),
        fetch(`/api/reports?${qs.toString()}`, { cache: 'no-store' }),
      ]);
      if (sumRes.ok) setSummary(await sumRes.json());
      if (repRes.ok) {
        const repData = await repRes.json();
        setReports(repData.reports || []);
      }
    } finally {
      setLoading(false);
    }
  }, [category, kecamatan, fromDate, toDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p class="text-xs font-mono font-semibold text-safety uppercase tracking-wider">
            Admin Utama • Pusat Kendali Operasi
          </p>
          <h1 class="text-2xl font-bold text-navy mt-0.5">Command Center TAGANA Kota Bandung</h1>
        </div>
        <button
          type="button"
          onClick={fetchData}
          class="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:border-navy self-start sm:self-auto"
        >
          <RefreshCw class={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section class="bg-white border border-slate-200 border-t-2 border-t-navy p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">
              Personel &amp; Kehadiran
            </h2>
            <Users class="w-4 h-4 text-navy" />
          </div>
          <div class="grid grid-cols-2 gap-3 pt-1">
            <div>
              <p class="text-xs text-slate-500">Anggota Aktif</p>
              <p class="text-2xl font-bold font-mono tabular-nums text-navy">{summary?.personnel.activeUsers ?? '-'}</p>
            </div>
            <div>
              <p class="text-xs text-slate-500">Hadir Hari Ini</p>
              <p class="text-2xl font-bold font-mono tabular-nums text-rescue">{summary?.personnel.todayAttendances ?? '-'}</p>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span class="text-slate-600">Total Laporan: <strong class="font-mono">{summary?.personnel.totalReports ?? 0}</strong></span>
            <Link href="/dashboard/laporan" class="text-rescue font-semibold hover:underline">
              {summary?.personnel.pendingReports ?? 0} Pending
            </Link>
          </div>
        </section>

        <section class="bg-white border border-slate-200 border-t-2 border-t-gold p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">Keuangan Pengerahan</h2>
            <Wallet class="w-4 h-4 text-gold" />
          </div>
          <div>
            <p class="text-xs text-slate-500">Saldo Kas Operasional</p>
            <p class="text-2xl font-bold font-mono tabular-nums text-navy">
              {summary ? formatRupiah(summary.finance.cashBalance) : '-'}
            </p>
          </div>
          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span class="text-slate-600">
              Realisasi: <strong class="font-mono">{summary ? formatRupiah(summary.finance.totalPaidPayouts) : '-'}</strong>
            </span>
            <Link href="/dashboard/keuangan" class="text-safety font-semibold hover:underline">
              {summary?.finance.pendingPayoutCount ?? 0} Menunggu
            </Link>
          </div>
        </section>

        <section class="bg-white border border-slate-200 border-t-2 border-t-safety p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">Logistik Gudang</h2>
            <Package class="w-4 h-4 text-safety" />
          </div>
          <div class="grid grid-cols-2 gap-3 pt-1">
            <div>
              <p class="text-xs text-slate-500">Total SKU</p>
              <p class="text-2xl font-bold font-mono tabular-nums text-navy">{summary?.logistics.totalSku ?? '-'}</p>
            </div>
            <div>
              <p class="text-xs text-slate-500">Mutasi Bln Ini</p>
              <p class="text-2xl font-bold font-mono tabular-nums text-navy">{summary?.logistics.monthlyMovements ?? '-'}</p>
            </div>
          </div>
          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span class="inline-flex items-center gap-1 text-safety font-semibold">
              <AlertTriangle class="w-3.5 h-3.5" />
              {summary?.logistics.criticalStockCount ?? 0} Kritis / {summary?.logistics.nearExpiryCount ?? 0} Expired
            </span>
            <Link href="/dashboard/logistik" class="text-rescue font-semibold hover:underline">Kelola</Link>
          </div>
        </section>
      </div>

      <section class="bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 bg-navy text-gold-light flex items-center justify-center shrink-0">
              <MapPin class="w-4 h-4" />
            </div>
            <div>
              <h2 class="text-base font-bold text-navy">Peta Sebaran Kejadian Kota Bandung</h2>
              <p class="text-xs text-slate-500 font-mono">Menampilkan {reports.length} titik koordinat laporan anggota</p>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <select value={category} onChange={(e) => setCategory(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 bg-white">
              <option value="">Semua Kategori</option>
              <option value="ASSESSMENT">Assessment</option>
              <option value="KEGIATAN">Kegiatan</option>
              <option value="PIKET">Piket</option>
            </select>
            <select value={kecamatan} onChange={(e) => setKecamatan(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 bg-white">
              <option value="">Semua Kecamatan</option>
              {KECAMATAN_KOTA_BANDUNG.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <input type="date" value={fromDate} onInput={(e) => setFromDate(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 font-mono" />
            <input type="date" value={toDate} onInput={(e) => setToDate(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 font-mono" />
          </div>
        </div>
        <IncidentMap reports={reports} />
      </section>

      <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <Link href="/dashboard/laporan" class="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy">
          <FileText class="w-4 h-4 text-rescue" /><span>Verifikasi &amp; Cetak Laporan</span>
        </Link>
        <Link href="/dashboard/keuangan" class="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy">
          <Wallet class="w-4 h-4 text-gold" /><span>Persetujuan Pengerahan</span>
        </Link>
        <Link href="/dashboard/logistik" class="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy">
          <Package class="w-4 h-4 text-safety" /><span>Stok &amp; BAST Gudang</span>
        </Link>
        <Link href="/dashboard/geofence" class="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy">
          <Filter class="w-4 h-4 text-slate-600" /><span>Konfigurasi Geofencing</span>
        </Link>
      </section>
    </div>
  );
}
