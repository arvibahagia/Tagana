import { useEffect, useState, useCallback, useRef } from 'preact/hooks';
import {
  FileUp,
  FileText,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Trash2,
  Loader2,
} from 'lucide-preact';
import { KECAMATAN_KOTA_BANDUNG, formatWIB } from '@/lib/format';

interface LogisticsRequestRow {
  id: string;
  requestCode: string;
  kecamatan: string;
  kelurahan: string;
  letterNumber: string | null;
  letterDate: string | null;
  title: string;
  description: string | null;
  fileName: string;
  fileMime: string;
  fileSize: number;
  status: 'SUBMITTED' | 'REVIEWED' | 'APPROVED' | 'FULFILLED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
  relatedReport?: { reportCode: string; title: string; kecamatan: string } | null;
}

interface ReportOption {
  id: string;
  reportCode: string;
  category: string;
  title: string;
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  SUBMITTED: 'bg-blue-50 text-rescue border-blue-200',
  REVIEWED: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FULFILLED: 'bg-navy text-gold-light border-gold/60',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function LogisticsRequestPanel({
  myReports,
}: {
  myReports: ReportOption[];
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [requests, setRequests] = useState<LogisticsRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [kecamatan, setKecamatan] = useState('Sumur Bandung');
  const [kelurahan, setKelurahan] = useState('');
  const [letterNumber, setLetterNumber] = useState('');
  const [letterDate, setLetterDate] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [relatedReportId, setRelatedReportId] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/logistics/requests', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setRequests(data.requests || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  function handleFileChange(e: Event & { currentTarget: HTMLInputElement }) {
    setMsg(null);
    const file = e.currentTarget.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setMsg({ type: 'err', text: 'Format file harus PDF, JPG, JPEG, atau PNG.' });
      e.currentTarget.value = '';
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMsg({ type: 'err', text: 'Ukuran file maksimal 5 MB.' });
      e.currentTarget.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  async function handleSubmit(e: Event) {
    e.preventDefault();
    setMsg(null);

    if (!selectedFile) {
      setMsg({ type: 'err', text: 'Pilih file surat permohonan logistik dari kelurahan terlebih dahulu.' });
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('kecamatan', kecamatan);
      fd.append('kelurahan', kelurahan);
      fd.append('letterNumber', letterNumber);
      fd.append('letterDate', letterDate);
      fd.append('title', title);
      fd.append('description', description);
      fd.append('relatedReportId', relatedReportId);
      fd.append('file', selectedFile);

      const res = await fetch('/api/logistics/requests', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Gagal mengunggah surat permohonan logistik.' });
        return;
      }

      setKelurahan('');
      setLetterNumber('');
      setLetterDate('');
      setTitle('');
      setDescription('');
      setRelatedReportId('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      setMsg({
        type: 'ok',
        text: `Surat permohonan ${data.request.requestCode} berhasil diunggah ke Admin Logistik.`,
      });
      loadRequests();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(row: LogisticsRequestRow) {
    if (!window.confirm(`Hapus surat permohonan ${row.requestCode}?`)) return;
    setMsg(null);
    const res = await fetch(`/api/logistics/requests/${row.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal menghapus surat.' });
      return;
    }
    setMsg({ type: 'ok', text: `Surat ${row.requestCode} telah dihapus.` });
    loadRequests();
  }

  const assessmentOptions = myReports.filter((r) => r.category === 'ASSESSMENT');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Form Upload Surat Permohonan Kelurahan */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 border-t-2 border-t-gold p-4 sm:p-5 space-y-3.5 h-fit"
      >
        <div className="border-b border-slate-200 pb-2.5 flex items-center gap-2">
          <FileUp className="w-4 h-4 text-safety" />
          <h2 className="text-sm font-bold text-navy">
            Upload Surat Permohonan Logistik Kelurahan
          </h2>
        </div>

        {msg && (
          <div
            role="alert"
            className={`p-3 text-xs border flex items-start gap-2 ${
              msg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {msg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Kecamatan *
            </label>
            <select
              value={kecamatan}
              onChange={(e) => setKecamatan(e.currentTarget.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
            >
              {KECAMATAN_KOTA_BANDUNG.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Kelurahan Pengirim *
            </label>
            <input
              required
              placeholder="Contoh: Rancabolang"
              value={kelurahan}
              onChange={(e) => setKelurahan(e.currentTarget.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Nomor Surat Kelurahan
            </label>
            <input
              placeholder="Contoh: 460/12-Kel/I/2027"
              value={letterNumber}
              onChange={(e) => setLetterNumber(e.currentTarget.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Tanggal Surat
            </label>
            <input
              type="date"
              value={letterDate}
              onChange={(e) => setLetterDate(e.currentTarget.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Perihal Permohonan *
          </label>
          <input
            required
            minLength={4}
            placeholder="Contoh: Permohonan Bantuan Pangan Warga Terdampak Banjir"
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            className="w-full px-3 py-2 border border-slate-300 text-sm"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Rincian Kebutuhan Logistik (Opsional)
          </label>
          <textarea
            rows={3}
            placeholder="Misal: 10 dus air mineral, 5 karung beras, 15 lembar selimut..."
            value={description}
            onChange={(e) => setDescription(e.currentTarget.value)}
            className="w-full px-3 py-2 border border-slate-300 text-sm"
          />
        </div>

        {assessmentOptions.length > 0 && (
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Tautkan Laporan Assessment Saya (Opsional)
            </label>
            <select
              value={relatedReportId}
              onChange={(e) => setRelatedReportId(e.currentTarget.value)}
              className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
            >
              <option value="">Tidak ditautkan</option>
              {assessmentOptions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reportCode} — {r.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
            Berkas Surat Resmi (PDF / JPG / PNG, Maks. 5 MB) *
          </label>
          <input
            ref={fileInputRef}
            type="file"
            required
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={handleFileChange}
            className="w-full text-xs text-slate-700 file:mr-3 file:py-2 file:px-3 file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-semibold file:text-navy hover:file:border-navy"
          />
          {selectedFile && (
            <p className="mt-1.5 text-[11px] font-mono text-slate-600 flex items-center gap-1.5 truncate">
              <FileText className="w-3.5 h-3.5 text-rescue shrink-0" />
              <span className="truncate">{selectedFile.name}</span>
              <span className="shrink-0 text-slate-400">({formatFileSize(selectedFile.size)})</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 bg-navy hover:bg-navy-700 disabled:bg-slate-400 text-white text-sm font-semibold py-2.5 border border-gold/50 transition-colors"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Mengunggah Berkas...</span>
            </>
          ) : (
            <>
              <FileUp className="w-4 h-4 text-gold-light" />
              <span>Kirim Surat Permohonan</span>
            </>
          )}
        </button>
      </form>

      {/* Riwayat Surat Permohonan */}
      <section className="lg:col-span-7 bg-white border border-slate-200 overflow-x-auto h-fit">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-navy">Riwayat Surat Permohonan Logistik Saya</h2>
            <p className="text-xs text-slate-500 font-mono">
              Diteruskan otomatis ke Admin Logistik Mako
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-600">
            {requests.length} Berkas
          </span>
        </div>

        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Kode / Surat</th>
              <th className="px-4 py-3">Wilayah</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tanggal WIB</th>
              <th className="px-4 py-3 text-right">Berkas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Memuat daftar surat...
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Belum ada surat permohonan logistik yang diunggah.
                </td>
              </tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-navy">{r.requestCode}</p>
                    <p className="font-semibold text-slate-800 mt-0.5">{r.title}</p>
                    {r.letterNumber && (
                      <p className="font-mono text-[11px] text-slate-500">
                        No: {r.letterNumber}
                      </p>
                    )}
                    {r.adminNote && (
                      <p className="mt-1 text-[11px] text-slate-600 bg-slate-100 border border-slate-200 px-2 py-1">
                        Catatan Admin: {r.adminNote}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                    Kel. {r.kelurahan}
                    <span className="block text-[11px] text-slate-500">Kec. {r.kecamatan}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                        STATUS_BADGE_CLASS[r.status] || 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                    {formatWIB(r.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={`/api/logistics/requests/${r.id}/file`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 border border-slate-300 text-navy font-semibold hover:border-navy"
                        title={`Lihat ${r.fileName}`}
                      >
                        <ExternalLink className="w-3 h-3" />
                        Lihat
                      </a>
                      {r.status === 'SUBMITTED' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          className="p-1 border border-slate-300 text-red-600 hover:bg-red-50"
                          title="Hapus surat"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
