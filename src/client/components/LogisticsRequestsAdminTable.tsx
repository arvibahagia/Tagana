import { useEffect, useState, useCallback } from 'preact/hooks';
import { ExternalLink, CheckCircle2, AlertCircle } from 'lucide-preact';
import { formatWIB } from '@/lib/format';

type ReqStatus = 'SUBMITTED' | 'REVIEWED' | 'APPROVED' | 'FULFILLED' | 'REJECTED';

interface AdminRequestRow {
  id: string;
  requestCode: string;
  kecamatan: string;
  kelurahan: string;
  letterNumber: string | null;
  title: string;
  description: string | null;
  fileName: string;
  status: ReqStatus;
  adminNote: string | null;
  createdAt: string;
  submitter: { name: string; niat: string; kecamatan: string };
  relatedReport?: { reportCode: string; title: string } | null;
}

const STATUS_BADGE: Record<ReqStatus, string> = {
  SUBMITTED: 'bg-blue-50 text-rescue border-blue-200',
  REVIEWED: 'bg-amber-50 text-amber-800 border-amber-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FULFILLED: 'bg-navy text-gold-light border-gold/60',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
};

export default function LogisticsRequestsAdminTable() {
  const [rows, setRows] = useState<AdminRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/logistics/requests', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setRows(data.requests || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(row: AdminRequestRow, nextStatus: ReqStatus) {
    setMsg(null);
    const note = window.prompt(
      `Catatan admin untuk ${row.requestCode} (status: ${nextStatus}):`,
      row.adminNote || ''
    );
    if (note === null) return;

    const res = await fetch(`/api/logistics/requests/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, adminNote: note }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal memperbarui status surat.' });
      return;
    }
    setMsg({ type: 'ok', text: `Status surat ${row.requestCode} diperbarui ke ${nextStatus}.` });
    load();
  }

  return (
    <div className="space-y-3">
      {msg && (
        <div
          role="alert"
          className={`p-3 text-xs border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-slate-600">
            <tr>
              <th className="px-4 py-3">Kode / Perihal</th>
              <th className="px-4 py-3">Pengunggah</th>
              <th className="px-4 py-3">Kelurahan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Berkas</th>
              <th className="px-4 py-3 text-right">Ubah Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Memuat surat permohonan kelurahan...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada surat permohonan logistik masuk dari anggota.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-navy">{r.requestCode}</p>
                    <p className="font-semibold text-slate-800 mt-0.5">{r.title}</p>
                    {r.letterNumber && (
                      <p className="font-mono text-[11px] text-slate-500">No: {r.letterNumber}</p>
                    )}
                    <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                      {formatWIB(r.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-semibold text-navy">{r.submitter.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">{r.submitter.niat}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    Kel. {r.kelurahan}
                    <span className="block text-[11px] text-slate-500">Kec. {r.kecamatan}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-mono font-semibold border ${STATUS_BADGE[r.status]}`}
                    >
                      {r.status}
                    </span>
                    {r.adminNote && (
                      <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">{r.adminNote}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <a
                      href={`/api/logistics/requests/${r.id}/file`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 text-navy font-semibold hover:border-navy"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Lihat Surat
                    </a>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <select
                      value={r.status}
                      onChange={(e) => updateStatus(r, e.currentTarget.value as ReqStatus)}
                      className="px-2 py-1 border border-slate-300 bg-white text-xs font-mono"
                    >
                      <option value="SUBMITTED">SUBMITTED</option>
                      <option value="REVIEWED">REVIEWED</option>
                      <option value="APPROVED">APPROVED</option>
                      <option value="FULFILLED">FULFILLED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
