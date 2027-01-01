import { useEffect, useState, useCallback } from 'preact/hooks';
import { FileText, Printer, Download, CheckCircle2, AlertCircle, X, Search } from 'lucide-preact';
import { KECAMATAN_KOTA_BANDUNG, formatCoords, formatWIB, sanitizeCsvCell } from '@/lib/format';

interface ReportRow {
  id: string;
  reportCode: string;
  category: string;
  title: string;
  description: string;
  severity: string | null;
  kecamatan: string;
  kelurahan: string;
  latitude: number;
  longitude: number;
  photosJson: string[];
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REVISION';
  reportedAt: string;
  author: { name: string; niat: string };
  verifier?: { name: string } | null;
}

export default function LaporanPage() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadReports = useCallback(async () => {
    const qs = new URLSearchParams();
    if (category) qs.set('category', category);
    if (status) qs.set('status', status);
    if (kecamatan) qs.set('kecamatan', kecamatan);
    if (q) qs.set('q', q);
    const res = await fetch(`/api/reports?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) setReports((await res.json()).reports || []);
  }, [category, status, kecamatan, q]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleVerify(id: string, nextStatus: 'VERIFIED' | 'REVISION') {
    const note = nextStatus === 'REVISION' ? window.prompt('Catatan revisi:') ?? '' : 'Terverifikasi.';
    const res = await fetch(`/api/reports/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificationStatus: nextStatus, verificationNote: note }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Gagal verifikasi.' });
    setMsg({ type: 'ok', text: nextStatus === 'VERIFIED' ? 'Laporan diverifikasi & uang pengerahan Rp 150.000 disiapkan.' : 'Status diubah ke REVISION.' });
    if (selected?.id === id) setSelected(data.report);
    loadReports();
  }

  function exportCsv() {
    const headers = ['Kode', 'Kategori', 'Judul', 'Pelapor', 'NIAT', 'Kecamatan', 'Koordinat', 'Status', 'Waktu WIB'];
    const rows = reports.map((r) => [r.reportCode, r.category, r.title, r.author.name, r.author.niat, r.kecamatan, formatCoords(r.latitude, r.longitude), r.verificationStatus, formatWIB(r.reportedAt)]);
    const csv = [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-laporan-tagana-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div class="space-y-6">
      <div class="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p class="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">Admin Laporan Anggota</p>
          <h1 class="text-2xl font-bold text-navy mt-0.5">Manajemen, Verifikasi &amp; Cetak Laporan</h1>
        </div>
        <div class="flex gap-2">
          <button type="button" onClick={exportCsv} class="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-semibold"><Download class="w-3.5 h-3.5" />CSV</button>
          <button type="button" onClick={() => window.print()} class="inline-flex items-center gap-1.5 px-3.5 py-2 bg-navy text-white text-xs font-semibold border border-gold/60"><Printer class="w-3.5 h-3.5 text-gold-light" />Cetak A4</button>
        </div>
      </div>

      {msg && (
        <div role="alert" class={`no-print p-3 text-sm border flex items-center gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {msg.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{msg.text}</span>
        </div>
      )}

      <div class="no-print bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
        <div class="relative"><Search class="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input placeholder="Cari laporan..." value={q} onInput={(e) => setQ(e.currentTarget.value)} class="w-full pl-8 pr-3 py-2 border border-slate-300" /></div>
        <select value={category} onChange={(e) => setCategory(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 bg-white"><option value="">Semua Kategori</option><option value="ASSESSMENT">Assessment</option><option value="KEGIATAN">Kegiatan</option><option value="PIKET">Piket</option></select>
        <select value={status} onChange={(e) => setStatus(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 bg-white"><option value="">Semua Status</option><option value="PENDING">PENDING</option><option value="VERIFIED">VERIFIED</option><option value="REVISION">REVISION</option></select>
        <select value={kecamatan} onChange={(e) => setKecamatan(e.currentTarget.value)} class="px-2.5 py-2 border border-slate-300 bg-white"><option value="">Semua Kecamatan</option>{KECAMATAN_KOTA_BANDUNG.map((k) => <option key={k} value={k}>{k}</option>)}</select>
      </div>

      <div class="no-print bg-white border border-slate-200 overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr><th class="px-4 py-3">Kode</th><th class="px-4 py-3">Judul &amp; Wilayah</th><th class="px-4 py-3">Pelapor</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            {reports.map((r) => (
              <tr key={r.id} class="hover:bg-slate-50">
                <td class="px-4 py-3 font-mono text-xs">{r.reportCode}<span class="block text-[10px] font-bold text-slate-500">{r.category}</span></td>
                <td class="px-4 py-3"><p class="font-semibold text-navy">{r.title}</p><p class="text-xs text-slate-500">Kec. {r.kecamatan}</p></td>
                <td class="px-4 py-3 text-xs">{r.author.name}</td>
                <td class="px-4 py-3 font-mono text-xs font-semibold">{r.verificationStatus}</td>
                <td class="px-4 py-3 text-right"><button type="button" onClick={() => setSelected(r)} class="px-2.5 py-1 border border-slate-300 text-xs font-semibold inline-flex items-center gap-1"><FileText class="w-3 h-3" />Detail / Cetak</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <section class="bg-white border-2 border-navy p-6 sm:p-8 print-sheet space-y-5">
          <div class="no-print flex justify-between items-center gap-2 border-b border-slate-200 pb-3">
            <div class="flex gap-2">
              {selected.verificationStatus !== 'VERIFIED' && <button type="button" onClick={() => handleVerify(selected.id, 'VERIFIED')} class="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold">Verifikasi</button>}
              <button type="button" onClick={() => handleVerify(selected.id, 'REVISION')} class="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold">Revisi</button>
            </div>
            <div class="flex gap-2">
              <button type="button" onClick={() => window.print()} class="px-3 py-1.5 bg-navy text-white text-xs font-semibold inline-flex items-center gap-1"><Printer class="w-3.5 h-3.5 text-gold-light" />Cetak</button>
              <button type="button" onClick={() => setSelected(null)} class="p-1.5 border border-slate-300"><X class="w-4 h-4" /></button>
            </div>
          </div>
          <div class="border-b-2 border-navy pb-3 text-center">
            <p class="text-xs font-semibold uppercase">Dinas Sosial Kota Bandung</p>
            <h2 class="text-lg font-bold text-navy uppercase">TAGANA Kota Bandung — Laporan {selected.category}</h2>
            <p class="text-xs font-mono">{selected.reportCode} &bull; {formatWIB(selected.reportedAt)}</p>
          </div>
          <p class="text-sm font-bold text-navy">{selected.title}</p>
          <p class="text-xs font-mono text-slate-600">Kec. {selected.kecamatan}, Kel. {selected.kelurahan} &bull; {formatCoords(selected.latitude, selected.longitude)}</p>
          <p class="text-xs leading-relaxed border border-slate-200 p-3 whitespace-pre-line">{selected.description}</p>
          {selected.photosJson.length > 0 && (
            <div class="grid grid-cols-2 gap-3 print-break-avoid">
              {selected.photosJson.map((src, i) => <img key={i} src={src} alt={`Foto ${i + 1}`} class="w-full h-44 object-cover border border-slate-300" />)}
            </div>
          )}
          <div class="grid grid-cols-2 gap-8 pt-10 text-center text-xs print-break-avoid">
            <div class="space-y-12"><p>Pelapor Lapangan,</p><p class="font-bold underline">{selected.author.name}</p></div>
            <div class="space-y-12"><p>Verifikator Pusdalops,</p><p class="font-bold underline">{selected.verifier?.name || 'Admin Laporan'}</p></div>
          </div>
        </section>
      )}
    </div>
  );
}
