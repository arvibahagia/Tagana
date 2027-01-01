import { useEffect, useState, useCallback } from 'preact/hooks';
import { Package, ArrowDownLeft, ArrowUpRight, Printer, Plus, AlertTriangle, CheckCircle2, AlertCircle, X, FileText } from 'lucide-preact';
import { formatWIB } from '@/lib/format';
import LogisticsRequestsAdminTable from '@/components/LogisticsRequestsAdminTable';

type LogisticsCat = 'PANGAN' | 'SANDANG' | 'SHELTER' | 'FAMILY_KIT' | 'ALAT_RESCUE';

interface ItemRow {
  id: string;
  sku: string;
  name: string;
  category: LogisticsCat;
  unit: string;
  currentStock: number;
  minStock: number;
  nearestExpiryDate: string | null;
  location: string | null;
}

interface MovementRow {
  id: string;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  sourceOrDestination: string;
  recipientName: string | null;
  documentNo: string | null;
  notes: string | null;
  createdAt: string;
  item: { sku: string; name: string; unit: string };
  relatedReport?: { reportCode: string } | null;
  createdBy?: { name: string } | null;
}

export default function LogistikPage() {
  const [tab, setTab] = useState<'ITEMS' | 'MOVEMENTS' | 'REQUESTS'>('ITEMS');
  const [items, setItems] = useState<ItemRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [assessments, setAssessments] = useState<Array<{ id: string; reportCode: string; kecamatan: string }>>([]);
  const [showAddItem, setShowAddItem] = useState(false);
  const [bastRow, setBastRow] = useState<MovementRow | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [itemForm, setItemForm] = useState({ name: '', category: 'PANGAN' as LogisticsCat, unit: 'Paket', currentStock: 0, minStock: 10, nearestExpiryDate: '', location: 'Gudang Utama Mako' });
  const [movForm, setMovForm] = useState({ itemId: '', movementType: 'IN' as 'IN' | 'OUT', quantity: 1, sourceOrDestination: '', recipientName: '', documentNo: '', relatedReportId: '' });

  const loadData = useCallback(async () => {
    const [iRes, mRes, rRes] = await Promise.all([
      fetch('/api/logistics/items', { cache: 'no-store' }),
      fetch('/api/logistics/movements', { cache: 'no-store' }),
      fetch('/api/reports?category=ASSESSMENT', { cache: 'no-store' }),
    ]);
    if (iRes.ok) {
      const idata = await iRes.json();
      setItems(idata.items || []);
      if (!movForm.itemId && idata.items?.length) setMovForm((p) => ({ ...p, itemId: idata.items[0].id }));
    }
    if (mRes.ok) setMovements((await mRes.json()).movements || []);
    if (rRes.ok) setAssessments((await rRes.json()).reports || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddItem(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/logistics/items', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...itemForm, currentStock: Number(itemForm.currentStock), minStock: Number(itemForm.minStock), nearestExpiryDate: itemForm.nearestExpiryDate || null }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Gagal menambah barang.' });
    setShowAddItem(false);
    setMsg({ type: 'ok', text: `SKU ${data.item.sku} ditambahkan.` });
    loadData();
  }

  async function handleMovement(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/logistics/movements', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...movForm, quantity: Number(movForm.quantity), relatedReportId: movForm.relatedReportId || null }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Mutasi gagal.' });
    setMsg({ type: 'ok', text: `Mutasi dicatat (${data.movement.documentNo}).` });
    setMovForm((p) => ({ ...p, quantity: 1, sourceOrDestination: '', recipientName: '', documentNo: '', relatedReportId: '' }));
    loadData();
  }

  const criticalCount = items.filter((i) => i.currentStock <= i.minStock).length;

  return (
    <div class="space-y-6">
      <div class="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p class="text-xs font-mono font-semibold text-safety uppercase tracking-wider">Admin Logistik • Buffer Stock</p>
          <h1 class="text-2xl font-bold text-navy mt-0.5">Inventaris, Mutasi, Permohonan &amp; BAST</h1>
        </div>
        <button type="button" onClick={() => setShowAddItem((v) => !v)} class="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60">
          <Plus class="w-3.5 h-3.5 text-gold-light" /><span>{showAddItem ? 'Tutup Form' : 'Tambah Barang'}</span>
        </button>
      </div>

      {msg && (
        <div role="alert" class={`no-print p-3 text-sm border flex items-center gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {msg.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{msg.text}</span>
        </div>
      )}

      {bastRow && (
        <div class="bg-white border-2 border-navy p-6 sm:p-8 print-sheet space-y-6">
          <div class="no-print flex justify-end gap-2">
            <button type="button" onClick={() => window.print()} class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-navy text-white text-xs font-semibold"><Printer class="w-3.5 h-3.5" />Cetak BAST</button>
            <button type="button" onClick={() => setBastRow(null)} class="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 text-xs"><X class="w-3.5 h-3.5" />Tutup</button>
          </div>
          <div class="border-b-2 border-navy pb-3 text-center">
            <p class="text-xs font-semibold uppercase">Dinas Sosial Kota Bandung</p>
            <h2 class="text-lg font-bold text-navy uppercase">TAGANA Kota Bandung — BAST Logistik</h2>
            <p class="text-xs font-mono">Nomor: {bastRow.documentNo}</p>
          </div>
          <table class="w-full text-xs border-collapse border border-slate-400">
            <thead><tr class="bg-slate-100"><th class="border border-slate-400 px-3 py-2 text-left">SKU</th><th class="border border-slate-400 px-3 py-2 text-left">Barang</th><th class="border border-slate-400 px-3 py-2">Qty</th><th class="border border-slate-400 px-3 py-2 text-left">Tujuan / Sumber</th></tr></thead>
            <tbody><tr><td class="border border-slate-400 px-3 py-2 font-mono">{bastRow.item.sku}</td><td class="border border-slate-400 px-3 py-2 font-semibold">{bastRow.item.name}</td><td class="border border-slate-400 px-3 py-2 text-center font-mono font-bold">{bastRow.quantity} {bastRow.item.unit}</td><td class="border border-slate-400 px-3 py-2">{bastRow.sourceOrDestination}</td></tr></tbody>
          </table>
          <div class="grid grid-cols-2 gap-8 pt-10 text-center text-xs print-break-avoid">
            <div class="space-y-12"><p>Yang Menyerahkan,</p><p class="font-bold underline">{bastRow.createdBy?.name || 'Admin Logistik'}</p></div>
            <div class="space-y-12"><p>Yang Menerima,</p><p class="font-bold underline">{bastRow.recipientName || '(________________)'}</p></div>
          </div>
        </div>
      )}

      {showAddItem && (
        <form onSubmit={handleAddItem} class="no-print bg-white border border-slate-200 border-t-2 border-t-gold p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Nama Barang" value={itemForm.name} onInput={(e) => setItemForm({ ...itemForm, name: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm" />
          <select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.currentTarget.value as LogisticsCat })} class="px-3 py-2 border border-slate-300 text-sm bg-white">
            <option value="PANGAN">Pangan</option><option value="SANDANG">Sandang</option><option value="SHELTER">Shelter</option><option value="FAMILY_KIT">Family Kit</option><option value="ALAT_RESCUE">Alat Rescue</option>
          </select>
          <input required placeholder="Satuan" value={itemForm.unit} onInput={(e) => setItemForm({ ...itemForm, unit: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm" />
          <input type="number" min={0} placeholder="Stok Awal" value={itemForm.currentStock} onInput={(e) => setItemForm({ ...itemForm, currentStock: Number(e.currentTarget.value) })} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
          <input type="number" min={0} placeholder="Min Stok" value={itemForm.minStock} onInput={(e) => setItemForm({ ...itemForm, minStock: Number(e.currentTarget.value) })} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
          <input type="date" value={itemForm.nearestExpiryDate} onInput={(e) => setItemForm({ ...itemForm, nearestExpiryDate: e.currentTarget.value })} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
          <button type="submit" class="md:col-span-3 bg-rescue text-white text-sm font-semibold py-2">Simpan Barang</button>
        </form>
      )}

      <div class="no-print flex items-center justify-between gap-2 border-b border-slate-200 flex-wrap">
        <div class="flex items-center gap-2 overflow-x-auto">
          <button type="button" onClick={() => setTab('ITEMS')} class={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 ${tab === 'ITEMS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><Package class="w-4 h-4" /><span>Inventaris ({items.length})</span></button>
          <button type="button" onClick={() => setTab('MOVEMENTS')} class={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 ${tab === 'MOVEMENTS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><ArrowUpRight class="w-4 h-4" /><span>Mutasi &amp; Kartu Stok</span></button>
          <button type="button" onClick={() => setTab('REQUESTS')} class={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 ${tab === 'REQUESTS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><FileText class="w-4 h-4" /><span>Surat Permohonan Kelurahan</span></button>
        </div>
        {criticalCount > 0 && <span class="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-safety px-2.5 py-1 bg-orange-50 border border-orange-200"><AlertTriangle class="w-3.5 h-3.5" />{criticalCount} Kritis</span>}
      </div>

      {tab === 'REQUESTS' && <div class="no-print"><LogisticsRequestsAdminTable /></div>}

      {tab === 'ITEMS' && (
        <div class="no-print bg-white border border-slate-200 overflow-x-auto">
          <table class="w-full text-sm text-left">
            <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
              <tr><th class="px-4 py-3">SKU</th><th class="px-4 py-3">Barang</th><th class="px-4 py-3">Kategori</th><th class="px-4 py-3 text-right">Stok</th><th class="px-4 py-3">Expired</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              {items.map((item) => (
                <tr key={item.id} class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-mono text-xs text-slate-600">{item.sku}</td>
                  <td class="px-4 py-3 font-semibold text-navy">{item.name}</td>
                  <td class="px-4 py-3 text-xs font-mono">{item.category}</td>
                  <td class={`px-4 py-3 text-right font-mono tabular-nums font-bold ${item.currentStock <= item.minStock ? 'text-safety' : 'text-navy'}`}>{item.currentStock} {item.unit}</td>
                  <td class="px-4 py-3 text-xs font-mono text-slate-500">{item.nearestExpiryDate ? formatWIB(item.nearestExpiryDate, { dateOnly: true }) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'MOVEMENTS' && (
        <div class="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleMovement} class="lg:col-span-4 bg-white border border-slate-200 p-5 space-y-3 h-fit">
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMovForm({ ...movForm, movementType: 'IN' })} class={`py-2 text-xs font-semibold border flex items-center justify-center gap-1 ${movForm.movementType === 'IN' ? 'bg-emerald-700 text-white' : 'bg-white'}`}><ArrowDownLeft class="w-3.5 h-3.5" />MASUK</button>
              <button type="button" onClick={() => setMovForm({ ...movForm, movementType: 'OUT' })} class={`py-2 text-xs font-semibold border flex items-center justify-center gap-1 ${movForm.movementType === 'OUT' ? 'bg-safety text-white' : 'bg-white'}`}><ArrowUpRight class="w-3.5 h-3.5" />KELUAR</button>
            </div>
            <select required value={movForm.itemId} onChange={(e) => setMovForm({ ...movForm, itemId: e.currentTarget.value })} class="w-full px-3 py-2 border border-slate-300 text-sm bg-white">
              {items.map((item) => <option key={item.id} value={item.id}>{item.sku} — {item.name} ({item.currentStock})</option>)}
            </select>
            <input required type="number" min={1} value={movForm.quantity} onInput={(e) => setMovForm({ ...movForm, quantity: Number(e.currentTarget.value) })} class="w-full px-3 py-2 border border-slate-300 text-sm font-mono" />
            <input required placeholder="Asal / Tujuan" value={movForm.sourceOrDestination} onInput={(e) => setMovForm({ ...movForm, sourceOrDestination: e.currentTarget.value })} class="w-full px-3 py-2 border border-slate-300 text-sm" />
            <input placeholder="Nama Penerima" value={movForm.recipientName} onInput={(e) => setMovForm({ ...movForm, recipientName: e.currentTarget.value })} class="w-full px-3 py-2 border border-slate-300 text-sm" />
            {movForm.movementType === 'OUT' && (
              <select value={movForm.relatedReportId} onChange={(e) => setMovForm({ ...movForm, relatedReportId: e.currentTarget.value })} class="w-full px-3 py-2 border border-slate-300 text-xs bg-white">
                <option value="">Tautkan Assessment (Opsional)</option>
                {assessments.map((a) => <option key={a.id} value={a.id}>{a.reportCode} — {a.kecamatan}</option>)}
              </select>
            )}
            <button type="submit" class="w-full bg-navy text-white text-sm font-semibold py-2.5 border border-gold/50">Simpan Mutasi</button>
          </form>
          <div class="lg:col-span-8 bg-white border border-slate-200 overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead class="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr><th class="px-4 py-3">Dokumen</th><th class="px-4 py-3">Barang</th><th class="px-4 py-3 text-right">Qty</th><th class="px-4 py-3 text-right">BAST</th></tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td class="px-4 py-3 font-mono text-xs">{m.documentNo}</td>
                    <td class="px-4 py-3 text-xs"><p class="font-semibold text-navy">{m.item.name}</p><p class="text-slate-500">{m.sourceOrDestination}</p></td>
                    <td class="px-4 py-3 text-right font-mono text-xs">{m.movementType === 'IN' ? '+' : '-'}{m.quantity} ({m.stockBefore}&rarr;{m.stockAfter})</td>
                    <td class="px-4 py-3 text-right"><button type="button" onClick={() => setBastRow(m)} class="px-2 py-1 border border-slate-300 text-xs font-semibold">BAST</button></td>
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
