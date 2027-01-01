import { useEffect, useState, useCallback } from 'preact/hooks';
import { UserPlus, Search, RotateCcw, KeyRound, Power, Trash2, CheckCircle2, AlertCircle } from 'lucide-preact';
import { KECAMATAN_KOTA_BANDUNG, ROLE_LABELS, type AppRole } from '@/lib/format';

interface UserRow {
  id: string;
  niat: string;
  name: string;
  email: string;
  role: AppRole;
  kecamatan: string;
  isActive: boolean;
  faceProfile?: { id: string } | null;
}

export default function PenggunaPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [q, setQ] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [status, setStatus] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    niat: '', name: '', email: '', password: '', role: 'ANGGOTA' as AppRole, phone: '', kecamatan: 'Sumur Bandung', specialization: '',
  });

  const loadUsers = useCallback(async () => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (kecamatan) qs.set('kecamatan', kecamatan);
    if (status) qs.set('status', status);
    const res = await fetch(`/api/users?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) setUsers((await res.json()).users || []);
  }, [q, kecamatan, status]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreate(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Gagal menambahkan anggota.' });
    setShowAdd(false);
    setForm({ niat: '', name: '', email: '', password: '', role: 'ANGGOTA', phone: '', kecamatan: 'Sumur Bandung', specialization: '' });
    setMsg({ type: 'ok', text: 'Personel baru berhasil ditambahkan.' });
    loadUsers();
  }

  async function handleAction(id: string, payload: Record<string, unknown>, okText: string) {
    const res = await fetch(`/api/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Aksi gagal.' });
    setMsg({ type: 'ok', text: okText });
    loadUsers();
  }

  async function handleSoftDelete(u: UserRow) {
    if (!window.confirm(`Hapus (soft-delete) akun ${u.name}?`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    if (!res.ok) return setMsg({ type: 'err', text: 'Gagal menghapus akun.' });
    setMsg({ type: 'ok', text: `Akun ${u.name} dihapus.` });
    loadUsers();
  }

  return (
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p class="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">Admin Bendahara • Personel</p>
          <h1 class="text-2xl font-bold text-navy mt-0.5">Kelola &amp; CRUD Anggota TAGANA</h1>
        </div>
        <button type="button" onClick={() => setShowAdd((v) => !v)} class="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60">
          <UserPlus class="w-3.5 h-3.5 text-gold-light" /><span>{showAdd ? 'Tutup Form' : 'Tambah Anggota'}</span>
        </button>
      </div>

      {msg && (
        <div role="alert" class={`p-3 text-sm border flex items-center gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {msg.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{msg.text}</span>
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} class="bg-white border border-slate-200 border-t-2 border-t-gold p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="NIAT" value={form.niat} onInput={(e) => setForm({ ...form, niat: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
          <input required placeholder="Nama Lengkap" value={form.name} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm" />
          <input required type="email" placeholder="Email Internal" value={form.email} onInput={(e) => setForm({ ...form, email: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm" />
          <input required type="password" minLength={6} placeholder="Kata Sandi" value={form.password} onInput={(e) => setForm({ ...form, password: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.currentTarget.value as AppRole })} class="px-3 py-2 border border-slate-300 text-sm bg-white">
            {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select value={form.kecamatan} onChange={(e) => setForm({ ...form, kecamatan: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm bg-white">
            {KECAMATAN_KOTA_BANDUNG.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <button type="submit" class="md:col-span-3 bg-rescue text-white text-sm font-semibold py-2 px-4">Simpan Personel</button>
        </form>
      )}

      <div class="bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="relative">
          <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input placeholder="Cari nama, NIAT, atau email..." value={q} onInput={(e) => setQ(e.currentTarget.value)} class="w-full pl-9 pr-3 py-2 border border-slate-300 text-sm" />
        </div>
        <select value={kecamatan} onChange={(e) => setKecamatan(e.currentTarget.value)} class="px-3 py-2 border border-slate-300 text-sm bg-white">
          <option value="">Semua Kecamatan</option>
          {KECAMATAN_KOTA_BANDUNG.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.currentTarget.value)} class="px-3 py-2 border border-slate-300 text-sm bg-white">
          <option value="">Semua Status</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Nonaktif</option>
        </select>
      </div>

      <div class="bg-white border border-slate-200 overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr><th class="px-4 py-3">Personel</th><th class="px-4 py-3">Peran</th><th class="px-4 py-3">Kecamatan</th><th class="px-4 py-3">Wajah</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            {users.map((u) => (
              <tr key={u.id} class="hover:bg-slate-50">
                <td class="px-4 py-3"><p class="font-semibold text-navy">{u.name}</p><p class="text-xs font-mono text-slate-500">{u.niat} &bull; {u.email}</p></td>
                <td class="px-4 py-3">
                  <select value={u.role} onChange={(e) => handleAction(u.id, { role: e.currentTarget.value }, `Role ${u.name} diperbarui.`)} class="px-2 py-1 border border-slate-300 bg-white text-xs">
                    {Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </td>
                <td class="px-4 py-3 text-xs">{u.kecamatan}</td>
                <td class="px-4 py-3 text-xs font-mono">{u.faceProfile ? 'Terdaftar' : 'Belum'}</td>
                <td class="px-4 py-3 text-xs font-mono font-semibold">{u.isActive ? 'AKTIF' : 'NONAKTIF'}</td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center gap-1">
                    <button type="button" title="Reset Face" onClick={() => window.confirm(`Reset wajah ${u.name}?`) && handleAction(u.id, { resetFace: true }, 'Face direset.')} class="p-1.5 border border-slate-300"><RotateCcw class="w-3.5 h-3.5" /></button>
                    <button type="button" title="Reset Password" onClick={() => { const pw = window.prompt('Password baru (min 6):'); if (pw && pw.length >= 6) handleAction(u.id, { newPassword: pw }, 'Password direset.'); }} class="p-1.5 border border-slate-300"><KeyRound class="w-3.5 h-3.5" /></button>
                    <button type="button" title="Toggle Aktif" onClick={() => handleAction(u.id, { isActive: !u.isActive }, 'Status diubah.')} class="p-1.5 border border-slate-300"><Power class="w-3.5 h-3.5" /></button>
                    <button type="button" title="Hapus" onClick={() => handleSoftDelete(u)} class="p-1.5 border border-slate-300 text-red-600"><Trash2 class="w-3.5 h-3.5" /></button>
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
