'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Users,
  Wallet,
  Package,
  AlertTriangle,
  Filter,
  MapPin,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { KECAMATAN_KOTA_BANDUNG, formatRupiah } from '@/lib/format';
import type { MapReportItem } from '@/components/IncidentMap';

const IncidentMap = dynamic(() => import('@/components/IncidentMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[420px] border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-500">
      Memuat Peta Sebaran Kejadian Kota Bandung...
    </div>
  ),
});

interface SummaryData {
  personnel: {
    activeUsers: number;
    todayAttendances: number;
    totalReports: number;
    pendingReports: number;
  };
  finance: {
    cashBalance: number;
    totalPaidPayouts: number;
    pendingPayoutCount: number;
  };
  logistics: {
    totalSku: number;
    monthlyMovements: number;
    criticalStockCount: number;
    nearExpiryCount: number;
  };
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

      if (sumRes.ok) {
        setSummary(await sumRes.json());
      }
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono font-semibold text-safety uppercase tracking-wider">
            Admin Utama • Pusat Kendali Operasi
          </p>
          <h1 className="text-2xl font-bold text-navy mt-0.5">
            Command Center TAGANA Kota Bandung
          </h1>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:border-navy hover:text-navy self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang Data</span>
        </button>
      </div>

      {/* Unified KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Personel & Kehadiran */}
        <section className="bg-white border border-slate-200 border-t-2 border-t-navy p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">
              Personel & Kehadiran
            </h2>
            <Users className="w-4 h-4 text-navy" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <p className="text-xs text-slate-500">Anggota Aktif</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-navy">
                {summary?.personnel.activeUsers ?? '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Hadir Hari Ini</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-rescue">
                {summary?.personnel.todayAttendances ?? '-'}
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Total Laporan: <strong className="font-mono">{summary?.personnel.totalReports ?? 0}</strong>
            </span>
            <Link href="/dashboard/laporan" className="text-rescue font-semibold hover:underline">
              {summary?.personnel.pendingReports ?? 0} Pending
            </Link>
          </div>
        </section>

        {/* Keuangan */}
        <section className="bg-white border border-slate-200 border-t-2 border-t-gold p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">
              Keuangan Pengerahan
            </h2>
            <Wallet className="w-4 h-4 text-gold" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Saldo Kas Operasional</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-navy">
              {summary ? formatRupiah(summary.finance.cashBalance) : '-'}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Realisasi: <strong className="font-mono">{summary ? formatRupiah(summary.finance.totalPaidPayouts) : '-'}</strong>
            </span>
            <Link href="/dashboard/keuangan" className="text-safety font-semibold hover:underline">
              {summary?.finance.pendingPayoutCount ?? 0} Menunggu
            </Link>
          </div>
        </section>

        {/* Logistik */}
        <section className="bg-white border border-slate-200 border-t-2 border-t-safety p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-semibold text-slate-500 uppercase tracking-wider">
              Logistik Gudang
            </h2>
            <Package className="w-4 h-4 text-safety" />
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <p className="text-xs text-slate-500">Total SKU</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-navy">
                {summary?.logistics.totalSku ?? '-'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Mutasi Bln Ini</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-navy">
                {summary?.logistics.monthlyMovements ?? '-'}
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1 text-safety font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              {summary?.logistics.criticalStockCount ?? 0} Kritis / {summary?.logistics.nearExpiryCount ?? 0} Expired
            </span>
            <Link href="/dashboard/logistik" className="text-rescue font-semibold hover:underline">
              Kelola
            </Link>
          </div>
        </section>
      </div>

      {/* Peta Sebaran Kejadian Interaktif */}
      <section className="bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-navy text-gold-light flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy">
                Peta Sebaran Kejadian Kota Bandung
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                Menampilkan {reports.length} titik koordinat laporan anggota (Cluster Aktif)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-rescue"
              aria-label="Filter kategori"
            >
              <option value="">Semua Kategori</option>
              <option value="ASSESSMENT">Assessment</option>
              <option value="KEGIATAN">Kegiatan</option>
              <option value="PIKET">Piket</option>
            </select>

            <select
              value={kecamatan}
              onChange={(e) => setKecamatan(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-rescue"
              aria-label="Filter kecamatan"
            >
              <option value="">Semua Kecamatan</option>
              {KECAMATAN_KOTA_BANDUNG.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 bg-white text-slate-800 font-mono focus:outline-none focus:border-rescue"
              aria-label="Dari tanggal"
            />

            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2.5 py-2 border border-slate-300 bg-white text-slate-800 font-mono focus:outline-none focus:border-rescue"
              aria-label="Sampai tanggal"
            />
          </div>
        </div>

        <IncidentMap reports={reports} />
      </section>

      {/* Quick Action Bar */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <Link
          href="/dashboard/laporan"
          className="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy"
        >
          <FileText className="w-4 h-4 text-rescue" />
          <span>Verifikasi & Cetak Laporan</span>
        </Link>
        <Link
          href="/dashboard/keuangan"
          className="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy"
        >
          <Wallet className="w-4 h-4 text-gold" />
          <span>Persetujuan Pengerahan</span>
        </Link>
        <Link
          href="/dashboard/logistik"
          className="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy"
        >
          <Package className="w-4 h-4 text-safety" />
          <span>Stok & BAST Gudang</span>
        </Link>
        <Link
          href="/dashboard/geofence"
          className="bg-white border border-slate-200 hover:border-navy p-3.5 flex items-center gap-2.5 font-semibold text-navy"
        >
          <Filter className="w-4 h-4 text-slate-600" />
          <span>Konfigurasi Geofencing</span>
        </Link>
      </section>
    </div>
  );
}
