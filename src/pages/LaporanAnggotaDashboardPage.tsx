import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getDashboardRouteForRole } from '../lib/api';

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
  reviewedAt?: string;
  actorName: string;
  createdAt: string;
}

const CAT_LABELS: Record<'assessment' | 'kegiatan' | 'piket', string> = {
  assessment: 'Assessment',
  kegiatan: 'Kegiatan',
  piket: 'Piket',
};

export function LaporanAnggotaDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [reports, setReports] = useState<TaganaMemberReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filterCat, setFilterCat] = useState<'semua' | 'assessment' | 'kegiatan' | 'piket'>('semua');
  const [filterStatus, setFilterStatus] = useState<'semua' | 'Menunggu' | 'Disetujui' | 'Ditolak'>(
    'semua'
  );

  const canAccess =
    user?.role === 'super_admin' ||
    user?.role === 'admin_laporan' ||
    user?.role === 'admin_kelurahan';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ reports: TaganaMemberReport[] }>('/api/tagana-reports');
      setReports(res.reports || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan anggota.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && canAccess) loadData();
  }, [user, canAccess, loadData]);

  if (authLoading) {
    return (
      <div className="container-shell py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }
  if (!user) return <Navigate to="/masuk" replace />;
  if (!canAccess) return <Navigate to={getDashboardRouteForRole(user.role)} replace />;

  const handleVerify = async (id: string, status: 'Disetujui' | 'Ditolak') => {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/tagana-reports/${encodeURIComponent(id)}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(
        status === 'Disetujui'
          ? 'Laporan disetujui & diverifikasi. Biaya Rp 150.000 otomatis tercatat di Dashboard Bendahara.'
          : 'Laporan ditolak.'
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status laporan.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Hapus laporan anggota ini?')) return;
    try {
      await apiFetch(`/api/tagana-reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Laporan berhasil dihapus.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus laporan.');
    }
  };

  const filtered = reports.filter(
    (r) =>
      (filterCat === 'semua' || r.category === filterCat) &&
      (filterStatus === 'semua' || r.status === filterStatus)
  );

  const countPending = reports.filter((r) => r.status === 'Menunggu').length;
  const countApproved = reports.filter((r) => r.status === 'Disetujui').length;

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
                Admin Laporan Anggota · TAGANA Kota Bandung
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Verifikasi Laporan &amp; Kehadiran Anggota
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Setujui laporan Assessment, Kegiatan &amp; Piket, otomatis terhitung{' '}
                <span className="font-mono font-bold text-mint-300">Rp 150.000</span> di Dashboard
                Bendahara.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/absensi"
                className="inline-flex items-center gap-2 rounded-xl bg-mint-400 px-4 py-2.5 text-xs font-bold text-ink-950 hover:bg-mint-300"
              >
                <UserCheck className="h-4 w-4" />
                Rekap Absensi
              </Link>
              <button
                type="button"
                onClick={loadData}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-ink-900 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Total Masuk</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-ink-950 tabular-nums">
              {reports.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">
              Perlu Verifikasi
            </p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
              {countPending}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">
              Terverifikasi (× Rp 150k)
            </p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
              {countApproved}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex flex-wrap gap-1.5">
              {(['semua', 'assessment', 'kegiatan', 'piket'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-bold uppercase ${
                    filterCat === cat
                      ? 'border-ink-900 bg-ink-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['semua', 'Menunggu', 'Disetujui', 'Ditolak'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                    filterStatus === st
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Judul &amp; Lokasi</th>
                  <th className="px-4 py-3">Anggota</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      <ClipboardCheck className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      Belum ada laporan anggota pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="font-mono px-4 py-3 text-slate-600 tabular-nums">{r.date}</td>
                      <td className="px-4 py-3">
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
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink-950">{r.title}</p>
                        <p className="flex items-center gap-1 text-[11px] text-slate-500">
                          <MapPin className="h-3 w-3" />
                          {r.location}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{r.actorName}</td>
                      <td className="px-4 py-3">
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
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {r.status !== 'Disetujui' && (
                            <button
                              type="button"
                              onClick={() => handleVerify(r.id, 'Disetujui')}
                              className="cursor-pointer rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              Setujui
                            </button>
                          )}
                          {r.status !== 'Ditolak' && (
                            <button
                              type="button"
                              onClick={() => handleVerify(r.id, 'Ditolak')}
                              className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                            >
                              Tolak
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            aria-label="Hapus laporan"
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
export default LaporanAnggotaDashboardPage;
