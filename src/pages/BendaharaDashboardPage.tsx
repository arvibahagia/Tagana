import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getDashboardRouteForRole } from '../lib/api';

interface KasEntry {
  id: string;
  type: 'masuk' | 'keluar';
  amount: number;
  source: string;
  description: string;
  date: string;
  createdBy: string;
  createdAt: string;
}

interface AutoExpenseItem {
  id: string;
  category: 'assessment' | 'kegiatan' | 'piket';
  title: string;
  actorName: string;
  unitTugas?: string;
  date: string;
  amount: number;
  sourceType: 'activity_report' | 'attendance';
}

interface BendaharaSummary {
  ratePerUnit: number;
  kasEntries: KasEntry[];
  autoExpenses: AutoExpenseItem[];
  totals: {
    kasMasuk: number;
    keluarOtomatis: number;
    keluarManual: number;
    totalKeluar: number;
    saldoAkhir: number;
    countAssessment: number;
    countKegiatan: number;
    countPiket: number;
    totalAssessment: number;
    totalKegiatan: number;
    totalPiket: number;
  };
}

function formatRupiah(value: number): string {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

export function BendaharaDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<BendaharaSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'otomatis' | 'kas'>('otomatis');
  const [filterCat, setFilterCat] = useState<'semua' | 'assessment' | 'kegiatan' | 'piket'>('semua');

  // Form tambah kas
  const [type, setType] = useState<'masuk' | 'keluar'>('masuk');
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const canEdit = user?.role === 'super_admin' || user?.role === 'admin_bendahara';
  const canView =
    canEdit || user?.role === 'admin_laporan' || user?.role === 'admin_kelurahan';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<BendaharaSummary>('/api/bendahara/summary');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data keuangan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && canView) {
      loadData();
    }
  }, [user, canView, loadData]);

  if (authLoading) {
    return (
      <div className="container-shell py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }
  if (!user) return <Navigate to="/masuk" replace />;
  if (!canView) return <Navigate to={getDashboardRouteForRole(user.role)} replace />;

  const handleSubmitKas = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const num = Number(String(amount).replace(/[^\d]/g, ''));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Masukkan nominal rupiah yang valid.');
      return;
    }
    if (!source.trim()) {
      setError('Sumber atau kategori kas wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/bendahara/kas', {
        method: 'POST',
        body: JSON.stringify({
          type,
          amount: num,
          source: source.trim(),
          description: description.trim(),
          date,
        }),
      });
      setAmount('');
      setSource('');
      setDescription('');
      setNotice(
        type === 'masuk'
          ? `Kas masuk sebesar ${formatRupiah(num)} berhasil ditambahkan.`
          : `Pengeluaran manual sebesar ${formatRupiah(num)} berhasil dicatat.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi kas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteKas = async (id: string) => {
    if (!window.confirm('Hapus catatan kas ini?')) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/bendahara/kas/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Catatan kas berhasil dihapus.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus catatan kas.');
    }
  };

  const totals = data?.totals;
  const maxBar = Math.max(
    1,
    totals?.totalAssessment || 0,
    totals?.totalKegiatan || 0,
    totals?.totalPiket || 0,
    totals?.keluarManual || 0
  );

  const filteredAuto = (data?.autoExpenses || []).filter((item) =>
    filterCat === 'semua' ? true : item.category === filterCat
  );

  return (
    <div className="theme-page-bg min-h-screen pb-14">
      <div className="bg-ink-900 border-b-2 border-lime-glow/70 text-white">
        <div className="container-shell py-7">
          {user.role === 'super_admin' && (
            <Link
              to="/admin"
              className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Command Center
            </Link>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-mint-300 uppercase">
                Divisi Keuangan · TAGANA Kota Bandung
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Dashboard Bendahara
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Pengelolaan kas operasional &amp; perhitungan otomatis uang pengerahan
                (Assessment, Kegiatan, dan Piket @{' '}
                <span className="font-mono font-bold text-mint-300">Rp 150.000</span>).
              </p>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Muat Ulang Data
            </button>
          </div>
        </div>
      </div>

      <div className="container-shell mt-6 space-y-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{notice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-ink-900 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Saldo Kas Akhir
              </p>
              <Wallet className="h-4 w-4 text-ink-900" />
            </div>
            <p className="font-mono mt-2 text-2xl font-extrabold text-ink-950 tabular-nums">
              {totals ? formatRupiah(totals.saldoAkhir) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Kas masuk dikurangi total keluar</p>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Total Kas Masuk
              </p>
              <ArrowDownLeft className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="font-mono mt-2 text-2xl font-extrabold text-emerald-800 tabular-nums">
              {totals ? formatRupiah(totals.kasMasuk) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Seluruh penambahan kas operasional</p>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-4 border-t-mint-500 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Total Uang Keluar
              </p>
              <ArrowUpRight className="h-4 w-4 text-mint-600" />
            </div>
            <p className="font-mono mt-2 text-2xl font-extrabold text-mint-600 tabular-nums">
              {totals ? formatRupiah(totals.totalKeluar) : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Otomatis: {totals ? formatRupiah(totals.keluarOtomatis) : '—'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-4 border-t-lime-glow bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Tarif Pengerahan
              </p>
              <ClipboardCheck className="h-4 w-4 text-amber-700" />
            </div>
            <p className="font-mono mt-2 text-2xl font-extrabold text-ink-950 tabular-nums">
              Rp 150.000
            </p>
            <p className="mt-1 text-xs text-slate-500">Per Assessment / Kegiatan / Piket</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Statistik Keuangan */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-emerald-700" />
                <h2 className="font-display text-base font-bold text-ink-950">
                  Statistik Keuangan &amp; Rincian Pengerahan
                </h2>
              </div>
              <span className="font-mono rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                Otomatis
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {[
                {
                  label: 'Assessment & Kaji Cepat',
                  count: totals?.countAssessment || 0,
                  value: totals?.totalAssessment || 0,
                  color: 'bg-mint-500',
                },
                {
                  label: 'Kegiatan Operasional',
                  count: totals?.countKegiatan || 0,
                  value: totals?.totalKegiatan || 0,
                  color: 'bg-emerald-600',
                },
                {
                  label: 'Piket Siaga Terverifikasi',
                  count: totals?.countPiket || 0,
                  value: totals?.totalPiket || 0,
                  color: 'bg-ink-800',
                },
                {
                  label: 'Pengeluaran Manual Lainnya',
                  count: (data?.kasEntries || []).filter((e) => e.type === 'keluar').length,
                  value: totals?.keluarManual || 0,
                  color: 'bg-slate-400',
                },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-950">
                      {row.label}{' '}
                      <span className="font-mono text-slate-500">({row.count} giat)</span>
                    </span>
                    <span className="font-mono font-bold text-ink-950 tabular-nums">
                      {formatRupiah(row.value)}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${row.color} transition-all`}
                      style={{ width: `${Math.min(100, Math.round((row.value / maxBar) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Form Tambah Kas */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Plus className="h-4 w-4 text-emerald-700" />
              <h2 className="font-display text-base font-bold text-ink-950">
                Tambah Kas Uang
              </h2>
            </div>

            {!canEdit ? (
              <p className="mt-4 text-xs text-slate-500">
                Hanya Admin Bendahara dan Super Admin yang dapat menambah atau menghapus kas.
              </p>
            ) : (
              <form onSubmit={handleSubmitKas} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setType('masuk')}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      type === 'masuk'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    Kas Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('keluar')}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      type === 'keluar'
                        ? 'border-mint-600 bg-mint-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    Keluar Manual
                  </button>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 1500000"
                    className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink-950 focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Sumber / Keperluan
                  </label>
                  <input
                    type="text"
                    required
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    placeholder={
                      type === 'masuk'
                        ? 'Mis. Hibah Dinas Sosial Kota Bandung'
                        : 'Mis. BBM Operasional / Konsumsi DUL'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink-950 focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Catatan (opsional)
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Keterangan singkat"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full cursor-pointer rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : type === 'masuk'
                      ? 'Simpan Kas Masuk'
                      : 'Catat Pengeluaran Manual'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Tables */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {activeTab !== 'otomatis' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('otomatis')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-ink-950 transition-colors hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Kembali
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('otomatis')}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeTab === 'otomatis'
                    ? 'bg-ink-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Uang Keluar Otomatis ({data?.autoExpenses.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('kas')}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeTab === 'kas'
                    ? 'bg-ink-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Buku Kas Manual ({data?.kasEntries.length || 0})
              </button>
            </div>

            {activeTab === 'otomatis' && (
              <div className="flex flex-wrap gap-1.5">
                {(['semua', 'assessment', 'kegiatan', 'piket'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCat(cat)}
                    className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase ${
                      filterCat === cat
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeTab === 'otomatis' ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3">Uraian Laporan / Piket</th>
                    <th className="px-4 py-3">Anggota</th>
                    <th className="px-4 py-3 text-right">Uang Keluar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuto.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                        <Clock className="mx-auto mb-2 h-5 w-5 text-slate-400" />
                        Belum ada laporan atau piket terverifikasi. Saat laporan anggota disetujui,
                        biaya Rp 150.000 akan otomatis tercatat di sini.
                      </td>
                    </tr>
                  ) : (
                    filteredAuto.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="font-mono px-4 py-3 text-slate-600 tabular-nums">
                          {row.date}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              row.category === 'assessment'
                                ? 'border-orange-200 bg-orange-50 text-orange-800'
                                : row.category === 'piket'
                                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {row.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-ink-950">{row.title}</td>
                        <td className="px-4 py-3 text-slate-600">{row.actorName}</td>
                        <td className="font-mono px-4 py-3 text-right font-bold text-mint-600 tabular-nums">
                          -{formatRupiah(row.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Sumber / Keperluan</th>
                    <th className="px-4 py-3">Dicatat Oleh</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.kasEntries || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Belum ada catatan kas manual.
                      </td>
                    </tr>
                  ) : (
                    (data?.kasEntries || []).map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/70">
                        <td className="font-mono px-4 py-3 text-slate-600 tabular-nums">
                          {entry.date}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              entry.type === 'masuk'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-red-200 bg-red-50 text-red-800'
                            }`}
                          >
                            {entry.type === 'masuk' ? 'Kas Masuk' : 'Keluar'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-950">{entry.source}</p>
                          {entry.description && (
                            <p className="text-[11px] text-slate-500">{entry.description}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{entry.createdBy}</td>
                        <td
                          className={`font-mono px-4 py-3 text-right font-bold tabular-nums ${
                            entry.type === 'masuk' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {entry.type === 'masuk' ? '+' : '-'}
                          {formatRupiah(entry.amount)}
                        </td>
                        {canEdit && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteKas(entry.id)}
                              aria-label="Hapus catatan kas"
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default BendaharaDashboardPage;
