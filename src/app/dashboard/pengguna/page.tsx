'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  UserPlus,
  Search,
  RotateCcw,
  KeyRound,
  Power,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { KECAMATAN_KOTA_BANDUNG, ROLE_LABELS, type AppRole } from '@/lib/format';

interface UserRow {
  id: string;
  niat: string;
  name: string;
  email: string;
  role: AppRole;
  phone: string | null;
  kecamatan: string;
  specialization: string | null;
  isActive: boolean;
  faceProfile?: { id: string; engineVersion: string; updatedAt: string } | null;
}

export default function PenggunaPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [q, setQ] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [status, setStatus] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    niat: '',
    name: '',
    email: '',
    password: '',
    role: 'ANGGOTA' as AppRole,
    phone: '',
    kecamatan: 'Sumur Bandung',
    specialization: '',
  });

  const loadUsers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (kecamatan) qs.set('kecamatan', kecamatan);
    if (status) qs.set('status', status);

    const res = await fetch(`/api/users?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }, [q, kecamatan, status]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal menambahkan anggota.' });
      return;
    }
    setShowAdd(false);
    setForm({
      niat: '',
      name: '',
      email: '',
      password: '',
      role: 'ANGGOTA',
      phone: '',
      kecamatan: 'Sumur Bandung',
      specialization: '',
    });
    setMsg({ type: 'ok', text: 'Personel baru berhasil ditambahkan.' });
    loadUsers();
  }

  async function handleAction(
    id: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setMsg(null);
    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Aksi gagal diproses.' });
      return;
    }
    setMsg({ type: 'ok', text: successMsg });
    loadUsers();
  }

  async function handleSoftDelete(user: UserRow) {
    if (!window.confirm(`Nonaktifkan dan hapus (soft-delete) akun ${user.name}?`)) return;
    setMsg(null);
    const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal menghapus akun.' });
      return;
    }
    setMsg({ type: 'ok', text: `Akun ${user.name} berhasil di-soft-delete.` });
    loadUsers();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">
            Admin Bendahara • Manajemen Personel
          </p>
          <h1 className="text-2xl font-bold text-navy mt-0.5">
            Kelola & CRUD Anggota TAGANA
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60 self-start sm:self-auto"
        >
          <UserPlus className="w-3.5 h-3.5 text-gold-light" />
          <span>{showAdd ? 'Tutup Form' : 'Tambah Anggota'}</span>
        </button>
      </div>

      {msg && (
        <div
          role="alert"
          className={`p-3 text-sm border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 border-t-2 border-t-gold p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            required
            placeholder="NIAT (misal: 3273.05.0199)"
            value={form.niat}
            onChange={(e) => setForm({ ...form, niat: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm font-mono"
          />
          <input
            required
            placeholder="Nama Lengkap"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email Internal"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Kata Sandi Awal (min. 6)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })}
            className="px-3 py-2 border border-slate-300 text-sm bg-white"
          >
            {Object.entries(ROLE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <select
            value={form.kecamatan}
            onChange={(e) => setForm({ ...form, kecamatan: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm bg-white"
          >
            {KECAMATAN_KOTA_BANDUNG.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            placeholder="No. Telepon / WA"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm font-mono"
          />
          <input
            placeholder="Spesialisasi (misal: DUL / Rescue)"
            value={form.specialization}
            onChange={(e) => setForm({ ...form, specialization: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <button
            type="submit"
            className="bg-rescue hover:bg-rescue-hover text-white text-sm font-semibold py-2 px-4"
          >
            Simpan Personel
          </button>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari nama, NIAT, atau email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-300 text-sm"
          />
        </div>
        <select
          value={kecamatan}
          onChange={(e) => setKecamatan(e.target.value)}
          className="px-3 py-2 border border-slate-300 text-sm bg-white"
        >
          <option value="">Semua Kecamatan</option>
          {KECAMATAN_KOTA_BANDUNG.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 border border-slate-300 text-sm bg-white"
        >
          <option value="">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Personel</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Kecamatan</th>
              <th className="px-4 py-3">Wajah</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <p className="font-semibold text-navy">{u.name}</p>
                  <p className="text-xs font-mono text-slate-500">
                    {u.niat} &bull; {u.email}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs">
                  <select
                    value={u.role}
                    onChange={(e) =>
                      handleAction(u.id, { role: e.target.value }, `Role ${u.name} diperbarui.`)
                    }
                    className="px-2 py-1 border border-slate-300 bg-white text-xs"
                  >
                    {Object.entries(ROLE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-xs text-slate-700">{u.kecamatan}</td>
                <td className="px-4 py-3 text-xs font-mono">
                  {u.faceProfile ? (
                    <span className="text-emerald-700 font-semibold">Terdaftar</span>
                  ) : (
                    <span className="text-slate-400">Belum</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                      u.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {u.isActive ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      title="Reset Face Enrollment"
                      onClick={() => {
                        if (window.confirm(`Reset data wajah ${u.name}?`)) {
                          handleAction(u.id, { resetFace: true }, `Face enrollment ${u.name} direset.`);
                        }
                      }}
                      className="p-1.5 border border-slate-300 text-slate-700 hover:border-safety hover:text-safety"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Reset Kata Sandi"
                      onClick={() => {
                        const pw = window.prompt(`Kata sandi baru untuk ${u.name} (min. 6 karakter):`);
                        if (pw && pw.length >= 6) {
                          handleAction(u.id, { newPassword: pw }, `Kata sandi ${u.name} diperbarui.`);
                        }
                      }}
                      className="p-1.5 border border-slate-300 text-slate-700 hover:border-rescue hover:text-rescue"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      onClick={() =>
                        handleAction(
                          u.id,
                          { isActive: !u.isActive },
                          `Status akun ${u.name} diubah.`
                        )
                      }
                      className="p-1.5 border border-slate-300 text-slate-700 hover:border-navy hover:text-navy"
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Soft Delete"
                      onClick={() => handleSoftDelete(u)}
                      className="p-1.5 border border-slate-300 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
