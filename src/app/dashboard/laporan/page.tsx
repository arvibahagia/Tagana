'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  FileText,
  Printer,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
} from 'lucide-react';
import {
  KECAMATAN_KOTA_BANDUNG,
  formatCoords,
  formatWIB,
  sanitizeCsvCell,
} from '@/lib/format';

interface ReportRow {
  id: string;
  reportCode: string;
  category: 'KEGIATAN' | 'ASSESSMENT' | 'PIKET';
  title: string;
  description: string;
  severity: string | null;
  kecamatan: string;
  kelurahan: string;
  latitude: number;
  longitude: number;
  metadataJson: Record<string, unknown> | null;
  photosJson: string[];
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REVISION';
  verificationNote: string | null;
  reportedAt: string;
  author: { id: string; name: string; niat: string; kecamatan: string };
  verifier?: { name: string; niat: string } | null;
}

export default function LaporanPage() {
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [printMode, setPrintMode] = useState<'SINGLE' | 'RECAP' | null>(null);

  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [q, setQ] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadReports = useCallback(async () => {
    const qs = new URLSearchParams();
    if (category) qs.set('category', category);
    if (status) qs.set('status', status);
    if (kecamatan) qs.set('kecamatan', kecamatan);
    if (q) qs.set('q', q);
    if (fromDate) qs.set('from', fromDate);
    if (toDate) qs.set('to', toDate);

    const res = await fetch(`/api/reports?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setReports(data.reports || []);
    }
  }, [category, status, kecamatan, q, fromDate, toDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleVerify(id: string, nextStatus: 'VERIFIED' | 'REVISION') {
    setMsg(null);
    const note =
      nextStatus === 'REVISION'
        ? window.prompt('Catatan revisi untuk anggota:') ?? ''
        : 'Laporan lengkap dan terverifikasi.';
    const res = await fetch(`/api/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verificationStatus: nextStatus, verificationNote: note }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal memperbarui status laporan.' });
      return;
    }
    setMsg({
      type: 'ok',
      text:
        nextStatus === 'VERIFIED'
          ? 'Laporan terverifikasi & pengajuan uang pengerahan Rp 150.000 otomatis disiapkan.'
          : 'Status laporan diubah menjadi REVISION.',
    });
    if (selected?.id === id) setSelected(data.report);
    loadReports();
  }

  function handleExportCsv() {
    const headers = [
      'Kode Laporan',
      'Kategori',
      'Judul',
      'Pelapor',
      'NIAT',
      'Kecamatan',
      'Kelurahan',
      'Koordinat',
      'Keparahan',
      'Status Verifikasi',
      'Waktu WIB',
    ];
    const rows = reports.map((r) => [
      r.reportCode,
      r.category,
      r.title,
      r.author.name,
      r.author.niat,
      r.kecamatan,
      r.kelurahan,
      formatCoords(r.latitude, r.longitude),
      r.severity || '-',
      r.verificationStatus,
      formatWIB(r.reportedAt),
    ]);
    const csv =
      [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-laporan-tagana-bandung-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function triggerPrint(mode: 'SINGLE' | 'RECAP', row?: ReportRow) {
    if (row) setSelected(row);
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 150);
  }

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">
            Admin Laporan Anggota • Pusdalops Arsip
          </p>
          <h1 className="text-2xl font-bold text-navy mt-0.5">
            Manajemen, Verifikasi & Cetak Laporan Resmi
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:border-navy"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPrint('RECAP')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-navy text-white text-xs font-semibold border border-gold/60"
          >
            <Printer className="w-3.5 h-3.5 text-gold-light" />
            <span>Cetak Rekapitulasi A4</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`no-print p-3 text-sm border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Multi-Dimensional Filter Bar */}
      <div className="no-print bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            placeholder="Cari judul, kode, atau nama anggota..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pl-8 pr-3 py-2 border border-slate-300"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-2.5 py-2 border border-slate-300 bg-white"
        >
          <option value="">Semua Kategori</option>
          <option value="ASSESSMENT">Assessment</option>
          <option value="KEGIATAN">Kegiatan</option>
          <option value="PIKET">Piket</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-2.5 py-2 border border-slate-300 bg-white"
        >
          <option value="">Semua Status</option>
          <option value="PENDING">PENDING</option>
          <option value="VERIFIED">VERIFIED</option>
          <option value="REVISION">REVISION</option>
        </select>
        <select
          value={kecamatan}
          onChange={(e) => setKecamatan(e.target.value)}
          className="px-2.5 py-2 border border-slate-300 bg-white"
        >
          <option value="">Semua Kecamatan</option>
          {KECAMATAN_KOTA_BANDUNG.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-1.5 py-2 border border-slate-300 font-mono text-[11px]"
            aria-label="Dari tanggal"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-1.5 py-2 border border-slate-300 font-mono text-[11px]"
            aria-label="Sampai tanggal"
          />
        </div>
      </div>

      {/* Screen Table */}
      <div className="no-print bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Kode / Kategori</th>
              <th className="px-4 py-3">Judul & Lokasi</th>
              <th className="px-4 py-3">Pelapor</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Waktu WIB</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {reports.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Tidak ada laporan sesuai filter aktif.
                </td>
              </tr>
            ) : (
              reports.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-mono text-xs font-semibold text-navy">{r.reportCode}</p>
                    <span
                      className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-white ${
                        r.category === 'ASSESSMENT'
                          ? 'bg-safety'
                          : r.category === 'KEGIATAN'
                          ? 'bg-rescue'
                          : 'bg-teal-700'
                      }`}
                    >
                      {r.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy line-clamp-1">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      Kec. {r.kecamatan}, Kel. {r.kelurahan}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-slate-800">{r.author.name}</p>
                    <p className="text-[11px] font-mono text-slate-500">{r.author.niat}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                        r.verificationStatus === 'VERIFIED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : r.verificationStatus === 'REVISION'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {r.verificationStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                    {formatWIB(r.reportedAt)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(r);
                          setPrintMode('SINGLE');
                        }}
                        className="px-2.5 py-1 border border-slate-300 text-xs font-semibold text-navy hover:border-navy inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        Detail
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerPrint('SINGLE', r)}
                        className="px-2.5 py-1 bg-navy text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3 text-gold-light" />
                        Cetak
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Single Report Detail & Official Print View */}
      {selected && (printMode === 'SINGLE' || printMode === null) && (
        <section className="bg-white border-2 border-navy p-6 sm:p-8 print-sheet space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              {selected.verificationStatus !== 'VERIFIED' && (
                <button
                  type="button"
                  onClick={() => handleVerify(selected.id, 'VERIFIED')}
                  className="px-3 py-1.5 bg-emerald-700 text-white text-xs font-semibold"
                >
                  Verifikasi (VERIFIED)
                </button>
              )}
              <button
                type="button"
                onClick={() => handleVerify(selected.id, 'REVISION')}
                className="px-3 py-1.5 bg-amber-600 text-white text-xs font-semibold"
              >
                Minta Revisi
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerPrint('SINGLE', selected)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-navy text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5 text-gold-light" />
                Cetak Laporan Satuan (A4)
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 border border-slate-300 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Kop Surat Resmi */}
          <div className="border-b-2 border-navy pb-4 text-center space-y-0.5">
            <p className="text-xs font-semibold tracking-widest uppercase">
              Pemerintah Kota Bandung &bull; Dinas Sosial Kota Bandung
            </p>
            <h2 className="text-lg font-bold text-navy uppercase tracking-wide">
              TAGANA — Taruna Siaga Bencana Kota Bandung
            </h2>
            <p className="text-[11px] text-slate-600">
              Jl. Sindang Sirna No. 40, Gegerkalong, Kec. Sukasari, Kota Bandung 40153 &bull; Pusdalops Internal
            </p>
          </div>

          <div className="text-center space-y-1">
            <h3 className="text-base font-bold uppercase underline">
              Laporan {selected.category}
            </h3>
            <p className="text-xs font-mono">Nomor Dokumen: {selected.reportCode}</p>
          </div>

          <table className="w-full text-xs border border-slate-300">
            <tbody className="divide-y divide-slate-300">
              <tr>
                <td className="px-3 py-2 bg-slate-50 font-semibold w-44">Judul Laporan</td>
                <td className="px-3 py-2 font-bold text-navy">{selected.title}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 bg-slate-50 font-semibold">Pelapor / NIAT</td>
                <td className="px-3 py-2 font-mono">
                  {selected.author.name} ({selected.author.niat})
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2 bg-slate-50 font-semibold">Waktu Pelaporan (WIB)</td>
                <td className="px-3 py-2 font-mono">{formatWIB(selected.reportedAt)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 bg-slate-50 font-semibold">Wilayah & Koordinat</td>
                <td className="px-3 py-2 font-mono">
                  Kec. {selected.kecamatan}, Kel. {selected.kelurahan} &bull;{' '}
                  {formatCoords(selected.latitude, selected.longitude)}
                </td>
              </tr>
              {selected.severity && (
                <tr>
                  <td className="px-3 py-2 bg-slate-50 font-semibold">Tingkat Keparahan</td>
                  <td className="px-3 py-2 font-mono font-bold text-safety">{selected.severity}</td>
                </tr>
              )}
              <tr>
                <td className="px-3 py-2 bg-slate-50 font-semibold">Status Verifikasi</td>
                <td className="px-3 py-2 font-mono font-semibold">{selected.verificationStatus}</td>
              </tr>
            </tbody>
          </table>

          <div className="space-y-1.5 text-xs">
            <h4 className="font-bold uppercase text-navy">Narasi & Kronologi</h4>
            <p className="leading-relaxed text-slate-800 whitespace-pre-line border border-slate-200 p-3">
              {selected.description}
            </p>
          </div>

          {selected.metadataJson && (
            <div className="space-y-1.5 text-xs print-break-avoid">
              <h4 className="font-bold uppercase text-navy">Rincian Teknis</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-200 p-3">
                {Object.entries(selected.metadataJson).map(([key, val]) => (
                  <div key={key}>
                    <span className="text-slate-500 capitalize">{key}: </span>
                    <span className="font-semibold text-slate-800">{String(val ?? '-')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grid Foto 2 Kolom (Anti-terpotong saat cetak) */}
          {Array.isArray(selected.photosJson) && selected.photosJson.length > 0 && (
            <div className="space-y-2 print-break-avoid">
              <h4 className="text-xs font-bold uppercase text-navy">Dokumentasi Lapangan</h4>
              <div className="grid grid-cols-2 gap-3">
                {selected.photosJson.map((src, idx) => (
                  <div key={idx} className="border border-slate-300 p-1 print-break-avoid">
                    <img
                      src={src}
                      alt={`Dokumentasi ${idx + 1}`}
                      className="w-full h-44 object-cover"
                    />
                    <p className="text-[10px] font-mono text-slate-500 mt-1 text-center">
                      Lampiran Foto {idx + 1}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Blok Tanda Tangan Resmi */}
          <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs print-break-avoid">
            <div className="space-y-14">
              <p>Pelapor Lapangan,<br />Personel TAGANA</p>
              <p className="font-bold underline">
                {selected.author.name}
                <span className="block font-mono font-normal text-[10px] no-underline">
                  NIAT. {selected.author.niat}
                </span>
              </p>
            </div>
            <div className="space-y-14">
              <p>Mengetahui / Verifikator,<br />Pusdalops TAGANA Kota Bandung</p>
              <p className="font-bold underline">
                {selected.verifier?.name || 'Admin Laporan Anggota'}
                <span className="block font-mono font-normal text-[10px] no-underline">
                  Dicetak: {formatWIB(new Date())}
                </span>
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Printable Recap View */}
      <section className={printMode === 'RECAP' ? 'print-only print-sheet space-y-4' : 'hidden'}>
        <div className="border-b-2 border-navy pb-3 text-center">
          <p className="text-xs font-semibold uppercase">Dinas Sosial Kota Bandung</p>
          <h2 className="text-lg font-bold uppercase text-navy">
            Rekapitulasi Laporan TAGANA Kota Bandung
          </h2>
          <p className="text-[11px] font-mono">Waktu Cetak: {formatWIB(new Date())}</p>
        </div>

        <table className="w-full text-[11px] border-collapse border border-slate-400">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-400 px-2 py-1.5 text-left">Kode</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left">Kategori</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left">Judul</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left">Wilayah</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left">Pelapor</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id}>
                <td className="border border-slate-400 px-2 py-1 font-mono">{r.reportCode}</td>
                <td className="border border-slate-400 px-2 py-1">{r.category}</td>
                <td className="border border-slate-400 px-2 py-1">{r.title}</td>
                <td className="border border-slate-400 px-2 py-1">{r.kecamatan}</td>
                <td className="border border-slate-400 px-2 py-1">{r.author.name}</td>
                <td className="border border-slate-400 px-2 py-1 font-mono">{r.verificationStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
