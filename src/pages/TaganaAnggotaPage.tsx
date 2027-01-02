import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getDashboardRouteForRole } from '../lib/api';
import { KECAMATAN_BANDUNG_LIST } from '../types';

interface TaganaMemberReport {
  id: string;
  category: 'assessment' | 'kegiatan' | 'piket';
  title: string;
  location: string;
  description: string;
  date: string;
  status: 'Menunggu' | 'Disetujui' | 'Ditolak';
  reviewNote?: string;
  reviewedBy?: string;
  actorName: string;
  createdAt: string;
}

const CAT_LABELS: Record<'assessment' | 'kegiatan' | 'piket', string> = {
  assessment: 'Assessment',
  kegiatan: 'Kegiatan',
  piket: 'Piket',
};

export function TaganaAnggotaPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<'laporan' | 'jadwal'>('laporan');
  const [reports, setReports] = useState<TaganaMemberReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Form Laporan Anggota
  const [category, setCategory] = useState<'assessment' | 'kegiatan' | 'piket'>('assessment');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ reports: TaganaMemberReport[] }>('/api/tagana-reports');
      setReports(res.reports || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat laporan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadReports();
    }
  }, [user, loadReports]);

  if (authLoading) {
    return (
      <div className="container-shell py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }
  if (!user) return <Navigate to="/masuk" replace />;
  if (user.role !== 'anggota' && user.role !== 'super_admin') {
    return <Navigate to={getDashboardRouteForRole(user.role)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!title.trim() || !location.trim()) {
      setError('Judul laporan dan lokasi/kecamatan wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/api/tagana-reports', {
        method: 'POST',
        body: JSON.stringify({
          category,
          title: title.trim(),
          location: location.trim(),
          description: description.trim(),
          date,
        }),
      });
      setTitle('');
      setLocation('');
      setDescription('');
      setNotice(
        `Laporan ${CAT_LABELS[category]} berhasil dikirim dan menunggu verifikasi Admin Laporan Anggota.`
      );
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus laporan ini?')) return;
    try {
      await apiFetch(`/api/tagana-reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Laporan berhasil dihapus.');
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus laporan.');
    }
  };

  const countApproved = reports.filter((r) => r.status === 'Disetujui').length;
  const countPending = reports.filter((r) => r.status === 'Menunggu').length;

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
                Dashboard Anggota · TAGANA Kota Bandung
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {user.namaLengkap}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Pelaporan Assessment, Kegiatan &amp; Piket · Absensi biometrik tidak terikat jadwal.
              </p>
            </div>
            <Link
              to="/absensi"
              className="inline-flex items-center gap-2 rounded-xl bg-mint-400 px-4 py-2.5 text-xs font-bold text-ink-950 transition-colors hover:bg-mint-300"
            >
              <UserCheck className="h-4 w-4" />
              Buka Absensi Biometrik
            </Link>
          </div>
        </div>
      </div>

      <div className="container-shell mt-6 space-y-5">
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

        {/* KPI Ringkas */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-ink-900 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Total Laporan</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-ink-950 tabular-nums">
              {reports.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Disetujui</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
              {countApproved}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Menunggu</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
              {countPending}
            </p>
          </div>
        </div>

        {/* Tab */}
        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'laporan' && (
            <button
              type="button"
              onClick={() => setTab('laporan')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-ink-950 transition-colors hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('laporan')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold ${
              tab === 'laporan'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Laporan Anggota (Assessment / Kegiatan / Piket)
          </button>
          <button
            type="button"
            onClick={() => setTab('jadwal')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold ${
              tab === 'jadwal'
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <CalendarClock className="h-4 w-4" />
            Jadwal Piket TAGANA
          </button>
        </div>

        {tab === 'laporan' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Form Buat Laporan */}
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <FilePlus2 className="h-4 w-4 text-emerald-700" />
                <h2 className="font-display text-base font-bold text-ink-950">
                  Buat Laporan Anggota
                </h2>
              </div>

              <div className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Jenis Laporan
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['assessment', 'kegiatan', 'piket'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`cursor-pointer rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                          category === cat
                            ? 'border-ink-900 bg-ink-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {CAT_LABELS[cat]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Judul / Uraian Singkat *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      category === 'assessment'
                        ? 'Mis. Kaji cepat genangan banjir RW 04'
                        : category === 'piket'
                          ? 'Mis. Piket siaga Mako shift pagi'
                          : 'Mis. Kerja bakti & mitigasi longsor'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Lokasi / Kecamatan (Kota Bandung) *
                  </label>
                  <input
                    list="tagana-kecamatan-list"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Pilih atau ketik kecamatan..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                  <datalist id="tagana-kecamatan-list">
                    {KECAMATAN_BANDUNG_LIST.map((k) => (
                      <option key={k} value={`Kec. ${k}`} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Detail Laporan
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tuliskan kronologi, dampak, jumlah jiwa/KK terdampak, atau kebutuhan lapangan..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full cursor-pointer rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Mengirim...' : `Kirim Laporan ${CAT_LABELS[category]}`}
                </button>
              </div>
            </form>

            {/* Riwayat Laporan */}
            <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="font-display text-base font-bold text-ink-950">
                  Riwayat Laporan Saya ({reports.length})
                </h2>
                <button
                  type="button"
                  onClick={loadReports}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {reports.length === 0 ? (
                  <p className="px-5 py-12 text-center text-xs text-slate-500">
                    Belum ada laporan yang dikirim. Silakan buat laporan Assessment, Kegiatan, atau Piket.
                  </p>
                ) : (
                  reports.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-3 px-5 py-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-mono rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              r.category === 'assessment'
                                ? 'border-orange-200 bg-orange-50 text-orange-800'
                                : r.category === 'piket'
                                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {CAT_LABELS[r.category]}
                          </span>
                          <span
                            className={`font-mono inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              r.status === 'Disetujui'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : r.status === 'Ditolak'
                                  ? 'border-red-200 bg-red-50 text-red-800'
                                  : 'border-amber-200 bg-amber-50 text-amber-900'
                            }`}
                          >
                            {r.status === 'Disetujui' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : r.status === 'Ditolak' ? (
                              <XCircle className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {r.status}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">{r.date}</span>
                        </div>
                        <p className="text-sm font-bold text-ink-950">{r.title}</p>
                        <p className="flex items-center gap-1 text-xs text-slate-600">
                          <MapPin className="h-3 w-3 text-slate-400" />
                          {r.location}
                        </p>
                        {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                        {r.reviewNote && (
                          <p className="text-[11px] font-medium text-slate-600">
                            Catatan verifikasi: {r.reviewNote}
                          </p>
                        )}
                      </div>
                      {r.status === 'Menunggu' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          aria-label="Hapus laporan"
                          className="cursor-pointer rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-extrabold text-ink-950">
                  Jadwal Piket TAGANA Kota Bandung
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Absensi anggota saat ini tidak terikat jadwal piket.
                </p>
              </div>
              <span className="font-mono rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 uppercase">
                Belum Ada Jadwal Resmi
              </span>
            </div>

            <div className="py-10 text-center">
              <CalendarClock className="mx-auto mb-3 h-10 w-10 text-slate-400" />
              <p className="text-sm font-bold text-ink-950">
                Belum ada jadwal piket TAGANA resmi yang diterbitkan.
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Anda tetap dapat melakukan absensi biometrik &amp; geofence di Mako TAGANA Kota Bandung
                kapan saja tanpa terkendala jadwal.
              </p>
              <Link
                to="/absensi"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-ink-800"
              >
                <UserCheck className="h-4 w-4 text-mint-300" />
                Lanjut ke Absensi Biometrik
              </Link>
            </div>

            <div className="mt-4 flex justify-end border-t border-slate-100 pt-5">
              <div className="text-center text-xs">
                <p className="font-bold text-ink-950 uppercase">KETUA FK.TAGANA</p>
                <p className="font-bold text-ink-950 uppercase">KOTA BANDUNG</p>
                <div className="h-12" />
                <p className="font-bold text-ink-950 underline">ROMLAH</p>
                <p className="font-mono text-[11px] text-slate-600">NIAT : 13.06.0421</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export default TaganaAnggotaPage;
