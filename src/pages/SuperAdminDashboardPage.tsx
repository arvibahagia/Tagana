import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Map as MapIcon,
  Newspaper,
  PackageCheck,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getDashboardRouteForRole } from '../lib/api';
import {
  AccountStatus,
  PublicUser,
  TAGANA_ROLE_LABELS,
  UserRole,
} from '../types';

function formatRupiah(v: number): string {
  return `Rp ${Number(v || 0).toLocaleString('id-ID')}`;
}

export function SuperAdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [reportStats, setReportStats] = useState({ total: 0, pending: 0, approved: 0 });
  const [financeStats, setFinanceStats] = useState({ saldo: 0, keluar: 0 });
  const [logistikStats, setLogistikStats] = useState({ items: 0, alerts: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filter
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'semua' | UserRole>('semua');

  // Create / Edit User Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PublicUser | null>(null);
  const [formUsername, setFormUsername] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('anggota');
  const [formStatus, setFormStatus] = useState<AccountStatus>('Aktif');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [uRes, rRes, bRes, lRes] = await Promise.all([
        apiFetch<{ users: PublicUser[] }>('/api/admin/users'),
        apiFetch<{ reports: Array<{ status: string }> }>('/api/tagana-reports').catch(() => ({
          reports: [],
        })),
        apiFetch<{ totals: { saldoAkhir: number; totalKeluar: number } }>(
          '/api/bendahara/summary'
        ).catch(() => ({ totals: { saldoAkhir: 0, totalKeluar: 0 } })),
        apiFetch<{
          items: Array<unknown>;
          alerts: { expired: Array<unknown>; expiringSoon: Array<unknown> };
        }>('/api/logistik/data').catch(() => ({
          items: [],
          alerts: { expired: [], expiringSoon: [] },
        })),
      ]);

      setUsers(uRes.users || []);
      const rpts = rRes.reports || [];
      setReportStats({
        total: rpts.length,
        pending: rpts.filter((r) => r.status === 'Menunggu').length,
        approved: rpts.filter((r) => r.status === 'Disetujui').length,
      });
      setFinanceStats({
        saldo: bRes.totals?.saldoAkhir || 0,
        keluar: bRes.totals?.totalKeluar || 0,
      });
      setLogistikStats({
        items: (lRes.items || []).length,
        alerts: (lRes.alerts?.expired?.length || 0) + (lRes.alerts?.expiringSoon?.length || 0),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data Super Admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'super_admin') {
      loadAll();
    }
  }, [user, loadAll]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  if (authLoading) {
    return (
      <div className="container-shell py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }
  if (!user) return <Navigate to="/masuk" replace />;
  if (user.role !== 'super_admin') {
    return <Navigate to={getDashboardRouteForRole(user.role)} replace />;
  }

  const openCreate = () => {
    setEditing(null);
    setFormUsername('');
    setFormNama('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('anggota');
    setFormStatus('Aktif');
    setModalOpen(true);
  };

  const openEdit = (u: PublicUser) => {
    setEditing(u);
    setFormUsername(u.username);
    setFormNama(u.namaLengkap);
    setFormEmail(u.email);
    setFormPassword('');
    setFormRole(u.role);
    setFormStatus(u.status || 'Aktif');
    setModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      if (editing) {
        const body: Record<string, unknown> = {
          namaLengkap: formNama.trim(),
          email: formEmail.trim(),
          role: formRole,
          status: formStatus,
        };
        if (formPassword.trim()) body.password = formPassword.trim();
        await apiFetch(`/api/admin/users/${encodeURIComponent(editing.id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setNotice(`Akun "${formNama.trim()}" berhasil diperbarui.`);
      } else {
        if (!formUsername.trim() || !formNama.trim() || !formPassword.trim()) {
          setError('Username, Nama Lengkap, dan Password wajib diisi.');
          setSaving(false);
          return;
        }
        await apiFetch('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({
            username: formUsername.trim(),
            namaLengkap: formNama.trim(),
            email: formEmail.trim() || `${formUsername.trim()}@tagana.bandung.go.id`,
            password: formPassword.trim(),
            role: formRole,
            status: formStatus,
          }),
        });
        setNotice(`Akun baru "${formUsername.trim()}" berhasil dibuat.`);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (u: PublicUser) => {
    if (u.id === user.id) {
      setError('Tidak dapat menghapus akun yang sedang aktif dipakai.');
      return;
    }
    if (!window.confirm(`Hapus akun "${u.namaLengkap}" (@${u.username})?`)) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      setNotice(`Akun @${u.username} berhasil dihapus.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun.');
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === 'semua' || u.role === roleFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      u.namaLengkap.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q);
    return matchRole && matchQ;
  });

  const MODULES = [
    {
      to: '/laporan-anggota',
      title: 'Laporan Anggota',
      desc: 'Verifikasi Assessment, Kegiatan & Piket',
      stat: `${reportStats.pending} menunggu · ${reportStats.approved} disetujui`,
      icon: ClipboardCheck,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      to: '/bendahara',
      title: 'Bendahara & Kas',
      desc: 'Kas masuk & auto Rp 150.000/giat',
      stat: `Saldo ${formatRupiah(financeStats.saldo)}`,
      icon: Wallet,
      tone: 'bg-sky-50 text-sky-700',
    },
    {
      to: '/logistik',
      title: 'Logistik (POS Kasir)',
      desc: 'Scan QR/barcode, dorong & kadaluwarsa',
      stat: `${logistikStats.items} SKU · ${logistikStats.alerts} alert exp`,
      icon: PackageCheck,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      to: '/absensi',
      title: 'Absensi Biometrik',
      desc: 'Presensi wajah & geofence Mako TAGANA',
      stat: 'Tidak terikat jadwal',
      icon: UserCheck,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      to: '/peta-rawan-bencana',
      title: 'Peta Rawan Bencana',
      desc: 'Pemantauan 30 Kecamatan Kota Bandung',
      stat: 'Peta interaktif',
      icon: MapIcon,
      tone: 'bg-slate-100 text-slate-700',
    },
    {
      to: '/admin/postingan',
      title: 'Informasi Publik',
      desc: 'CRUD berita & edukasi kebencanaan',
      stat: 'Kelola artikel',
      icon: Newspaper,
      tone: 'bg-indigo-50 text-indigo-700',
    },
  ];

  return (
    <div className="theme-page-bg min-h-screen pb-14">
      <div className="bg-ink-900 border-b-2 border-lime-glow/70 text-white">
        <div className="container-shell py-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-mint-300 uppercase">
                Super Admin · TAGANA Kota Bandung
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Command Center
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Kelola seluruh modul TAGANA Kota Bandung: Pengguna (5 Role), Laporan Anggota,
                Bendahara, Logistik, Absensi, dan Peta Bencana.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/pengaturan"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                <Settings className="h-4 w-4" />
                Pengaturan
              </Link>
              <button
                type="button"
                onClick={loadAll}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>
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

        {/* Alert expiry logistik */}
        {logistikStats.alerts > 0 && (
          <Link
            to="/logistik"
            className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950 hover:bg-amber-100"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Ada {logistikStats.alerts} barang logistik kadaluwarsa / mendekati kadaluwarsa (≤ 30 hari).
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        )}

        {/* 6 Clean TAGANA Modules */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ to, title, desc, stat, icon: Icon, tone }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-700/50"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-ink-950">{title}</p>
                <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
                <p className="font-mono mt-1.5 text-[11px] font-bold text-emerald-700">{stat}</p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700" />
            </Link>
          ))}
        </div>

        {/* CRUD Pengguna */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-700" />
              <div>
                <h2 className="font-display text-base font-bold text-ink-950">
                  Kelola Pengguna TAGANA ({users.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tambah, ubah, dan hapus akun untuk 5 role resmi TAGANA Kota Bandung.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-ink-800"
            >
              <Plus className="h-4 w-4 text-mint-300" />
              Tambah Akun Baru
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / username / email..."
              className="w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'semua' | UserRole)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-mint-500 focus:outline-none"
            >
              <option value="semua">Semua Role ({users.length})</option>
              <option value="super_admin">Super Admin</option>
              <option value="admin_bendahara">Admin Bendahara</option>
              <option value="admin_laporan">Admin Laporan Anggota</option>
              <option value="admin_logistik">Admin Logistik</option>
              <option value="anggota">Anggota TAGANA</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink-950">{u.namaLengkap}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="font-mono px-4 py-3 text-slate-700">@{u.username}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono inline-block rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                        {TAGANA_ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-mono inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          (u.status || 'Aktif') === 'Aktif'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-red-200 bg-red-50 text-red-800'
                        }`}
                      >
                        {u.status || 'Aktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          disabled={u.id === user.id}
                          className="inline-flex cursor-pointer items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                          aria-label="Hapus pengguna"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Create / Edit User */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink-950">
                {editing ? `Edit Akun @${editing.username}` : 'Tambah Akun TAGANA'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-3">
              {!editing && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="mis. budi_tagana"
                    className="font-mono w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="opsional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Role TAGANA
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                >
                  <option value="super_admin">Super Admin (Kelola Semua)</option>
                  <option value="admin_bendahara">Admin Bendahara</option>
                  <option value="admin_laporan">Admin Laporan Anggota</option>
                  <option value="admin_logistik">Admin Logistik</option>
                  <option value="anggota">Anggota TAGANA</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as AccountStatus)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                  <option value="Ditangguhkan">Ditangguhkan</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {editing ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editing}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-xl bg-ink-900 px-4 py-2 text-xs font-bold text-white hover:bg-ink-800 disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
export default SuperAdminDashboardPage;
