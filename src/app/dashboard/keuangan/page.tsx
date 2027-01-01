'use client';

import { useEffect, useState, useCallback } from 'react';
import { Wallet, CheckCircle2, Banknote, Plus, Printer, AlertCircle } from 'lucide-react';
import { formatRupiah, formatWIB, STANDARD_DEPLOYMENT_ALLOWANCE } from '@/lib/format';

interface PayoutRow {
  id: string;
  sourceType: string;
  activityType: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'PAID';
  proofUrl: string | null;
  notes: string | null;
  createdAt: string;
  paidAt: string | null;
  recipient: { name: string; niat: string; kecamatan: string };
}

interface LedgerRow {
  id: string;
  txCode: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description: string;
  txDate: string;
  recordedBy?: { name: string; niat: string } | null;
}

export default function KeuanganPage() {
  const [tab, setTab] = useState<'PAYOUTS' | 'LEDGER'>('PAYOUTS');
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, balance: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form buku kas
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [txCategory, setTxCategory] = useState('Hibah Operasional');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    const [pRes, lRes] = await Promise.all([
      fetch(`/api/payouts${qs}`, { cache: 'no-store' }),
      fetch('/api/ledger', { cache: 'no-store' }),
    ]);
    if (pRes.ok) {
      const pd = await pRes.json();
      setPayouts(pd.payouts || []);
    }
    if (lRes.ok) {
      const ld = await lRes.json();
      setLedger(ld.entries || []);
      setSummary(ld.summary || { totalIncome: 0, totalExpense: 0, balance: 0 });
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updatePayoutStatus(id: string, nextStatus: 'APPROVED' | 'PAID') {
    setMessage(null);
    const proofUrl =
      nextStatus === 'PAID'
        ? window.prompt('Tautan/referensi bukti transfer pembayaran (opsional):', 'Transfer Bank BJB Mako') ?? ''
        : undefined;

    const res = await fetch(`/api/payouts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, proofUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage({ type: 'err', text: data.error || 'Gagal memperbarui status pencairan.' });
      return;
    }
    setMessage({
      type: 'ok',
      text:
        nextStatus === 'APPROVED'
          ? 'Pengajuan uang pengerahan disetujui (APPROVED).'
          : 'Pencairan berhasil dicatat (PAID) dan otomatis masuk Buku Kas.',
    });
    loadData();
  }

  async function handleAddLedger(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const amountNum = Number(txAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setMessage({ type: 'err', text: 'Nominal transaksi harus lebih dari 0.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: txType,
          category: txCategory,
          amount: Math.round(amountNum),
          description: txDesc,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'err', text: data.error || 'Gagal mencatat transaksi kas.' });
        return;
      }
      setTxAmount('');
      setTxDesc('');
      setMessage({ type: 'ok', text: 'Transaksi buku kas berhasil dicatat.' });
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  const paidTotal = payouts
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono font-semibold text-gold uppercase tracking-wider">
            Admin Bendahara • Keuangan Operasional
          </p>
          <h1 className="text-2xl font-bold text-navy mt-0.5">
            Keuangan & Uang Pengerahan ({formatRupiah(STANDARD_DEPLOYMENT_ALLOWANCE)}/sesi)
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60 self-start sm:self-auto"
        >
          <Printer className="w-3.5 h-3.5 text-gold-light" />
          <span>Cetak Rekap Kas</span>
        </button>
      </div>

      {message && (
        <div
          role="alert"
          className={`no-print p-3 text-sm border flex items-center gap-2 ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 border-t-2 border-t-navy p-4">
          <p className="text-xs text-slate-500 uppercase font-mono">Saldo Kas Saat Ini</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-navy mt-1">
            {formatRupiah(summary.balance)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 border-t-2 border-t-emerald-600 p-4">
          <p className="text-xs text-slate-500 uppercase font-mono">Total Pemasukan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatRupiah(summary.totalIncome)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 border-t-2 border-t-safety p-4">
          <p className="text-xs text-slate-500 uppercase font-mono">Realisasi Pengerahan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-safety mt-1">
            {formatRupiah(paidTotal)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('PAYOUTS')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            tab === 'PAYOUTS'
              ? 'border-navy text-navy bg-white'
              : 'border-transparent text-slate-500 hover:text-navy'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>Uang Pengerahan (Rp 150.000)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('LEDGER')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
            tab === 'LEDGER'
              ? 'border-navy text-navy bg-white'
              : 'border-transparent text-slate-500 hover:text-navy'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Buku Kas Operasional</span>
        </button>
      </div>

      {tab === 'PAYOUTS' && (
        <section className="bg-white border border-slate-200">
          <div className="no-print p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Proteksi anti-klaim ganda aktif (unique constraint per anggota, sumber, dan ID sesi).
            </p>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 text-xs bg-white"
            >
              <option value="">Semua Status</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PAID">PAID</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Personel</th>
                  <th className="px-4 py-3">Sumber / Aktivitas</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Waktu Pengajuan</th>
                  <th className="no-print px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Belum ada data pengajuan uang pengerahan.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy">{p.recipient.name}</p>
                        <p className="text-xs font-mono text-slate-500">{p.recipient.niat}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-xs text-slate-800">
                          {p.activityType}
                        </span>
                        <p className="text-xs font-mono text-slate-500">{p.sourceType}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-navy">
                        {formatRupiah(p.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                            p.status === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : p.status === 'APPROVED'
                              ? 'bg-blue-50 text-rescue border-blue-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-600 tabular-nums">
                        {formatWIB(p.createdAt)}
                      </td>
                      <td className="no-print px-4 py-3 text-right whitespace-nowrap">
                        {p.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(p.id, 'APPROVED')}
                            className="px-2.5 py-1 text-xs font-semibold bg-rescue text-white hover:bg-rescue-hover"
                          >
                            Setujui
                          </button>
                        )}
                        {p.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(p.id, 'PAID')}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800"
                          >
                            Cairkan (PAID)
                          </button>
                        )}
                        {p.status === 'PAID' && (
                          <span className="text-xs font-mono text-slate-400">Selesai</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'LEDGER' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Form Tambah Transaksi */}
          <form
            onSubmit={handleAddLedger}
            className="no-print lg:col-span-4 bg-white border border-slate-200 p-5 space-y-4 h-fit"
          >
            <h2 className="text-sm font-bold text-navy flex items-center gap-2 border-b border-slate-200 pb-2">
              <Plus className="w-4 h-4 text-rescue" />
              Catat Transaksi Kas Baru
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jenis</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as 'INCOME' | 'EXPENSE')}
                className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
              >
                <option value="INCOME">Pemasukan (INCOME)</option>
                <option value="EXPENSE">Pengeluaran (EXPENSE)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
              <input
                type="text"
                required
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                required
                min={1000}
                step={500}
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="150000"
                className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Uraian</label>
              <textarea
                required
                rows={3}
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="Keterangan singkat transaksi kas..."
                className="w-full px-3 py-2 border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-navy hover:bg-navy-700 text-white text-sm font-semibold py-2.5 border border-gold/50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Transaksi Kas'}
            </button>
          </form>

          {/* Tabel Buku Kas */}
          <div className="lg:col-span-8 bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Uraian & Kategori</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Tanggal WIB</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ledger.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {row.txCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-navy">{row.description}</p>
                      <p className="text-xs text-slate-500">{row.category}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[11px] font-mono font-semibold border ${
                          row.type === 'INCOME'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        row.type === 'INCOME' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.type === 'INCOME' ? '+' : '-'}
                      {formatRupiah(row.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                      {formatWIB(row.txDate, { dateOnly: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
