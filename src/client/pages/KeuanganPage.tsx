import { useEffect, useState, useCallback } from 'preact/hooks';
import { Wallet, CheckCircle2, Banknote, Plus, Printer, AlertCircle } from 'lucide-preact';
import { formatRupiah, formatWIB, STANDARD_DEPLOYMENT_ALLOWANCE } from '@/lib/format';

interface PayoutRow {
  id: string;
  sourceType: string;
  activityType: string;
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'PAID';
  createdAt: string;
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
}

export default function KeuanganPage() {
  const [tab, setTab] = useState<'PAYOUTS' | 'LEDGER'>('PAYOUTS');
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [summary, setSummary] = useState({ totalIncome: 0, totalExpense: 0, balance: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [txCategory, setTxCategory] = useState('Hibah Operasional');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');

  const loadData = useCallback(async () => {
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    const [pRes, lRes] = await Promise.all([
      fetch(`/api/payouts${qs}`, { cache: 'no-store' }),
      fetch('/api/ledger', { cache: 'no-store' }),
    ]);
    if (pRes.ok) setPayouts((await pRes.json()).payouts || []);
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
    const proofUrl = nextStatus === 'PAID' ? window.prompt('Bukti transfer (opsional):', 'Transfer Bank BJB') ?? '' : undefined;
    const res = await fetch(`/api/payouts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus, proofUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage({ type: 'err', text: data.error || 'Gagal memperbarui status.' });
    setMessage({ type: 'ok', text: `Status berhasil diubah ke ${nextStatus}.` });
    loadData();
  }

  async function handleAddLedger(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: txType, category: txCategory, amount: Number(txAmount), description: txDesc }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMessage({ type: 'err', text: data.error || 'Gagal mencatat kas.' });
    setTxAmount('');
    setTxDesc('');
    setMessage({ type: 'ok', text: 'Transaksi buku kas berhasil dicatat.' });
    loadData();
  }

  const paidTotal = payouts.filter((p) => p.status === 'PAID').reduce((s, p) => s + p.amount, 0);

  return (
    <div class="space-y-6">
      <div class="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p class="text-xs font-mono font-semibold text-gold uppercase tracking-wider">Admin Bendahara</p>
          <h1 class="text-2xl font-bold text-navy mt-0.5">
            Keuangan &amp; Uang Pengerahan ({formatRupiah(STANDARD_DEPLOYMENT_ALLOWANCE)}/sesi)
          </h1>
        </div>
        <button type="button" onClick={() => window.print()} class="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60">
          <Printer class="w-3.5 h-3.5 text-gold-light" /><span>Cetak Rekap Kas</span>
        </button>
      </div>

      {message && (
        <div role="alert" class={`no-print p-3 text-sm border flex items-center gap-2 ${message.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {message.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{message.text}</span>
        </div>
      )}

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="bg-white border border-slate-200 border-t-2 border-t-navy p-4">
          <p class="text-xs text-slate-500 font-mono uppercase">Saldo Kas Saat Ini</p>
          <p class="text-2xl font-bold font-mono tabular-nums text-navy mt-1">{formatRupiah(summary.balance)}</p>
        </div>
        <div class="bg-white border border-slate-200 border-t-2 border-t-emerald-600 p-4">
          <p class="text-xs text-slate-500 font-mono uppercase">Total Pemasukan</p>
          <p class="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">{formatRupiah(summary.totalIncome)}</p>
        </div>
        <div class="bg-white border border-slate-200 border-t-2 border-t-safety p-4">
          <p class="text-xs text-slate-500 font-mono uppercase">Realisasi Pengerahan</p>
          <p class="text-2xl font-bold font-mono tabular-nums text-safety mt-1">{formatRupiah(paidTotal)}</p>
        </div>
      </div>

      <div class="no-print flex items-center gap-2 border-b border-slate-200">
        <button type="button" onClick={() => setTab('PAYOUTS')} class={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 ${tab === 'PAYOUTS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}>
          <Banknote class="w-4 h-4" /><span>Uang Pengerahan (Rp 150.000)</span>
        </button>
        <button type="button" onClick={() => setTab('LEDGER')} class={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 ${tab === 'LEDGER' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}>
          <Wallet class="w-4 h-4" /><span>Buku Kas Operasional</span>
        </button>
      </div>

      {tab === 'PAYOUTS' && (
        <section class="bg-white border border-slate-200">
          <div class="no-print p-4 border-b border-slate-200 flex justify-between items-center gap-3">
            <span class="text-xs text-slate-600">Proteksi anti-klaim ganda aktif.</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.currentTarget.value)} class="px-3 py-1.5 border border-slate-300 text-xs bg-white">
              <option value="">Semua Status</option>
              <option value="PENDING">PENDING</option>
              <option value="APPROVED">APPROVED</option>
              <option value="PAID">PAID</option>
            </select>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr>
                  <th class="px-4 py-3">Personel</th><th class="px-4 py-3">Aktivitas</th><th class="px-4 py-3 text-right">Nominal</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Waktu WIB</th><th class="no-print px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                {payouts.map((p) => (
                  <tr key={p.id} class="hover:bg-slate-50">
                    <td class="px-4 py-3"><p class="font-semibold text-navy">{p.recipient.name}</p><p class="text-xs font-mono text-slate-500">{p.recipient.niat}</p></td>
                    <td class="px-4 py-3 text-xs"><span class="font-semibold">{p.activityType}</span><p class="font-mono text-slate-500">{p.sourceType}</p></td>
                    <td class="px-4 py-3 text-right font-mono tabular-nums font-semibold text-navy">{formatRupiah(p.amount)}</td>
                    <td class="px-4 py-3 font-mono text-xs font-semibold">{p.status}</td>
                    <td class="px-4 py-3 text-xs font-mono text-slate-600">{formatWIB(p.createdAt)}</td>
                    <td class="no-print px-4 py-3 text-right">
                      {p.status === 'PENDING' && <button type="button" onClick={() => updatePayoutStatus(p.id, 'APPROVED')} class="px-2.5 py-1 text-xs font-semibold bg-rescue text-white">Setujui</button>}
                      {p.status === 'APPROVED' && <button type="button" onClick={() => updatePayoutStatus(p.id, 'PAID')} class="px-2.5 py-1 text-xs font-semibold bg-emerald-700 text-white">Cairkan</button>}
                      {p.status === 'PAID' && <span class="text-xs font-mono text-slate-400">Selesai</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'LEDGER' && (
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleAddLedger} class="no-print lg:col-span-4 bg-white border border-slate-200 p-5 space-y-3 h-fit">
            <h2 class="text-sm font-bold text-navy flex items-center gap-2 border-b border-slate-200 pb-2"><Plus class="w-4 h-4 text-rescue" />Catat Transaksi Kas</h2>
            <select value={txType} onChange={(e) => setTxType(e.currentTarget.value as 'INCOME' | 'EXPENSE')} class="w-full px-3 py-2 border border-slate-300 text-sm bg-white">
              <option value="INCOME">Pemasukan (INCOME)</option><option value="EXPENSE">Pengeluaran (EXPENSE)</option>
            </select>
            <input required value={txCategory} onInput={(e) => setTxCategory(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm" />
            <input required type="number" min={1000} value={txAmount} onInput={(e) => setTxAmount(e.currentTarget.value)} placeholder="Nominal (Rp)" class="w-full px-3 py-2 border border-slate-300 text-sm font-mono" />
            <textarea required rows={3} value={txDesc} onInput={(e) => setTxDesc(e.currentTarget.value)} placeholder="Uraian..." class="w-full px-3 py-2 border border-slate-300 text-sm" />
            <button type="submit" class="w-full bg-navy text-white text-sm font-semibold py-2.5 border border-gold/50">Simpan Transaksi</button>
          </form>
          <div class="lg:col-span-8 bg-white border border-slate-200 overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr><th class="px-4 py-3">Kode</th><th class="px-4 py-3">Uraian</th><th class="px-4 py-3 text-right">Nominal</th><th class="px-4 py-3">Tanggal</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                {ledger.map((row) => (
                  <tr key={row.id} class="hover:bg-slate-50">
                    <td class="px-4 py-3 font-mono text-xs text-slate-600">{row.txCode}</td>
                    <td class="px-4 py-3"><p class="font-medium text-navy">{row.description}</p><p class="text-xs text-slate-500">{row.category}</p></td>
                    <td class={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${row.type === 'INCOME' ? 'text-emerald-700' : 'text-red-700'}`}>
                      {row.type === 'INCOME' ? '+' : '-'}{formatRupiah(row.amount)}
                    </td>
                    <td class="px-4 py-3 text-xs font-mono text-slate-500">{formatWIB(row.txDate, { dateOnly: true })}</td>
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
