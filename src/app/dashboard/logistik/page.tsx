'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  Plus,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  X,
  FileText,
} from 'lucide-react';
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
  item: { sku: string; name: string; unit: string; category: string };
  relatedReport?: { reportCode: string; title: string; kecamatan: string } | null;
  createdBy?: { name: string; niat: string } | null;
}

interface AssessmentOption {
  id: string;
  reportCode: string;
  title: string;
  kecamatan: string;
}

export default function LogistikPage() {
  const [tab, setTab] = useState<'ITEMS' | 'MOVEMENTS' | 'REQUESTS'>('ITEMS');
  const [items, setItems] = useState<ItemRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [assessments, setAssessments] = useState<AssessmentOption[]>([]);
  const [showAddItem, setShowAddItem] = useState(false);
  const [bastRow, setBastRow] = useState<MovementRow | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [itemForm, setItemForm] = useState({
    name: '',
    category: 'PANGAN' as LogisticsCat,
    unit: 'Paket',
    currentStock: 0,
    minStock: 10,
    nearestExpiryDate: '',
    location: 'Gudang Utama Mako',
  });

  const [movForm, setMovForm] = useState({
    itemId: '',
    movementType: 'IN' as 'IN' | 'OUT',
    quantity: 1,
    sourceOrDestination: '',
    recipientName: '',
    documentNo: '',
    relatedReportId: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    const [iRes, mRes, rRes] = await Promise.all([
      fetch('/api/logistics/items', { cache: 'no-store' }),
      fetch('/api/logistics/movements', { cache: 'no-store' }),
      fetch('/api/reports?category=ASSESSMENT', { cache: 'no-store' }),
    ]);

    if (iRes.ok) {
      const idata = await iRes.json();
      setItems(idata.items || []);
      if (!movForm.itemId && idata.items?.length) {
        setMovForm((prev) => ({ ...prev, itemId: idata.items[0].id }));
      }
    }
    if (mRes.ok) {
      const mdata = await mRes.json();
      setMovements(mdata.movements || []);
    }
    if (rRes.ok) {
      const rdata = await rRes.json();
      setAssessments(rdata.reports || []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/logistics/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...itemForm,
        currentStock: Number(itemForm.currentStock),
        minStock: Number(itemForm.minStock),
        nearestExpiryDate: itemForm.nearestExpiryDate || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal menambah barang logistik.' });
      return;
    }
    setShowAddItem(false);
    setItemForm({
      name: '',
      category: 'PANGAN',
      unit: 'Paket',
      currentStock: 0,
      minStock: 10,
      nearestExpiryDate: '',
      location: 'Gudang Utama Mako',
    });
    setMsg({ type: 'ok', text: `SKU ${data.item.sku} berhasil ditambahkan.` });
    loadData();
  }

  async function handleMovement(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/logistics/movements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...movForm,
        quantity: Number(movForm.quantity),
        relatedReportId: movForm.relatedReportId || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Transaksi mutasi stok gagal.' });
      return;
    }
    setMsg({
      type: 'ok',
      text: `Mutasi ${movForm.movementType} dicatat (${data.movement.documentNo}).`,
    });
    setMovForm((prev) => ({
      ...prev,
      quantity: 1,
      sourceOrDestination: '',
      recipientName: '',
      documentNo: '',
      relatedReportId: '',
      notes: '',
    }));
    loadData();
  }

  const criticalCount = items.filter((i) => i.currentStock <= i.minStock).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-mono font-semibold text-safety uppercase tracking-wider">
            Admin Logistik • Gudang Buffer Stock
          </p>
          <h1 className="text-2xl font-bold text-navy mt-0.5">
            Inventaris, Mutasi Stok & Cetak BAST
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddItem((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5 text-gold-light" />
          <span>{showAddItem ? 'Tutup Form SKU' : 'Tambah Barang Baru'}</span>
        </button>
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

      {/* Printable BAST Modal / Sheet */}
      {bastRow && (
        <div className="bg-white border-2 border-navy p-6 sm:p-8 print-sheet space-y-6">
          <div className="no-print flex justify-end gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-navy text-white text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak BAST (A4)
            </button>
            <button
              type="button"
              onClick={() => setBastRow(null)}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 text-xs"
            >
              <X className="w-3.5 h-3.5" />
              Tutup
            </button>
          </div>

          <div className="border-b-2 border-navy pb-4 text-center space-y-1">
            <p className="text-xs font-semibold tracking-widest uppercase">
              Pemerintah Kota Bandung &bull; Dinas Sosial Kota Bandung
            </p>
            <h2 className="text-lg font-bold text-navy uppercase tracking-wide">
              Taruna Siaga Bencana (TAGANA) Kota Bandung
            </h2>
            <p className="text-[11px] text-slate-600">
              Jl. Sindang Sirna No. 40, Gegerkalong, Kec. Sukasari, Kota Bandung 40153
            </p>
          </div>

          <div className="text-center">
            <h3 className="text-base font-bold underline uppercase">
              Berita Acara Serah Terima (BAST) Logistik
            </h3>
            <p className="text-xs font-mono mt-1">Nomor: {bastRow.documentNo || '-'}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 p-4">
            <div>
              <p className="text-slate-500">Jenis Mutasi</p>
              <p className="font-bold font-mono">{bastRow.movementType === 'IN' ? 'BARANG MASUK' : 'BARANG KELUAR / DISTRIBUSI'}</p>
            </div>
            <div>
              <p className="text-slate-500">Tanggal & Waktu</p>
              <p className="font-bold font-mono">{formatWIB(bastRow.createdAt)}</p>
            </div>
            <div>
              <p className="text-slate-500">Asal / Tujuan Distribusi</p>
              <p className="font-semibold">{bastRow.sourceOrDestination}</p>
            </div>
            <div>
              <p className="text-slate-500">Nama Penerima / Penyerah</p>
              <p className="font-semibold">{bastRow.recipientName || '-'}</p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-3 py-2 text-left">SKU</th>
                <th className="border border-slate-400 px-3 py-2 text-left">Nama Barang</th>
                <th className="border border-slate-400 px-3 py-2 text-center">Jumlah</th>
                <th className="border border-slate-400 px-3 py-2 text-left">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-400 px-3 py-2 font-mono">{bastRow.item.sku}</td>
                <td className="border border-slate-400 px-3 py-2 font-semibold">{bastRow.item.name}</td>
                <td className="border border-slate-400 px-3 py-2 text-center font-mono font-bold">
                  {bastRow.quantity} {bastRow.item.unit}
                </td>
                <td className="border border-slate-400 px-3 py-2">
                  {bastRow.notes || '-'}
                  {bastRow.relatedReport ? ` (Ref: ${bastRow.relatedReport.reportCode})` : ''}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs print-break-avoid">
            <div className="space-y-14">
              <p>Pihak Yang Menyerahkan,<br />Admin Logistik Mako</p>
              <p className="font-bold underline">{bastRow.createdBy?.name || 'Petugas Logistik'}</p>
            </div>
            <div className="space-y-14">
              <p>Pihak Yang Menerima,<br />Koordinator / Penerima</p>
              <p className="font-bold underline">{bastRow.recipientName || '(________________)'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Add Item Form */}
      {showAddItem && (
        <form
          onSubmit={handleAddItem}
          className="no-print bg-white border border-slate-200 border-t-2 border-t-gold p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Nama Barang Logistik"
            value={itemForm.name}
            onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <select
            value={itemForm.category}
            onChange={(e) => setItemForm({ ...itemForm, category: e.target.value as LogisticsCat })}
            className="px-3 py-2 border border-slate-300 text-sm bg-white"
          >
            <option value="PANGAN">Pangan</option>
            <option value="SANDANG">Sandang</option>
            <option value="SHELTER">Shelter / Tenda</option>
            <option value="FAMILY_KIT">Family Kit</option>
            <option value="ALAT_RESCUE">Alat Rescue</option>
          </select>
          <input
            required
            placeholder="Satuan (Karung/Dus/Paket/Unit)"
            value={itemForm.unit}
            onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm"
          />
          <input
            type="number"
            min={0}
            placeholder="Stok Awal"
            value={itemForm.currentStock}
            onChange={(e) => setItemForm({ ...itemForm, currentStock: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-300 text-sm font-mono"
          />
          <input
            type="number"
            min={0}
            placeholder="Batas Stok Minimum"
            value={itemForm.minStock}
            onChange={(e) => setItemForm({ ...itemForm, minStock: Number(e.target.value) })}
            className="px-3 py-2 border border-slate-300 text-sm font-mono"
          />
          <input
            type="date"
            value={itemForm.nearestExpiryDate}
            onChange={(e) => setItemForm({ ...itemForm, nearestExpiryDate: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm font-mono"
          />
          <input
            placeholder="Lokasi Rak / Gudang"
            value={itemForm.location}
            onChange={(e) => setItemForm({ ...itemForm, location: e.target.value })}
            className="px-3 py-2 border border-slate-300 text-sm md:col-span-2"
          />
          <button
            type="submit"
            className="bg-rescue hover:bg-rescue-hover text-white text-sm font-semibold py-2 px-4"
          >
            Simpan Barang (SKU Otomatis)
          </button>
        </form>
      )}

      {/* Tabs */}
      <div className="no-print flex items-center justify-between gap-2 border-b border-slate-200 flex-wrap">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('ITEMS')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 ${
              tab === 'ITEMS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Master Inventaris ({items.length} SKU)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('MOVEMENTS')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 ${
              tab === 'MOVEMENTS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Transaksi Masuk/Keluar & Kartu Stok</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('REQUESTS')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 flex items-center gap-2 ${
              tab === 'REQUESTS' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Surat Permohonan Kelurahan</span>
          </button>
        </div>
        {criticalCount > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-safety px-2.5 py-1 bg-orange-50 border border-orange-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            {criticalCount} Stok Kritis
          </span>
        )}
      </div>

      {tab === 'REQUESTS' && (
        <div className="no-print">
          <LogisticsRequestsAdminTable />
        </div>
      )}

      {tab === 'ITEMS' && (
        <div className="no-print bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3 text-right">Min</th>
                <th className="px-4 py-3">Kedaluwarsa</th>
                <th className="px-4 py-3">Lokasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item) => {
                const isCritical = item.currentStock <= item.minStock;
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.sku}
                    </td>
                    <td className="px-4 py-3 font-semibold text-navy">{item.name}</td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600">{item.category}</td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-bold ${
                        isCritical ? 'text-safety' : 'text-navy'
                      }`}
                    >
                      {item.currentStock} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-500">
                      {item.minStock}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-600 whitespace-nowrap">
                      {item.nearestExpiryDate
                        ? formatWIB(item.nearestExpiryDate, { dateOnly: true })
                        : 'Non-Pangan'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{item.location || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'MOVEMENTS' && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Form Mutasi */}
          <form onSubmit={handleMovement} className="lg:col-span-4 bg-white border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-navy border-b border-slate-200 pb-2">
              Catat Barang Masuk / Keluar
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMovForm({ ...movForm, movementType: 'IN' })}
                className={`py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                  movForm.movementType === 'IN'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5" />
                MASUK
              </button>
              <button
                type="button"
                onClick={() => setMovForm({ ...movForm, movementType: 'OUT' })}
                className={`py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                  movForm.movementType === 'OUT'
                    ? 'bg-safety text-white border-safety'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                KELUAR
              </button>
            </div>

            <select
              required
              value={movForm.itemId}
              onChange={(e) => setMovForm({ ...movForm, itemId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sku} — {item.name} (Sisa: {item.currentStock})
                </option>
              ))}
            </select>

            <input
              required
              type="number"
              min={1}
              value={movForm.quantity}
              onChange={(e) => setMovForm({ ...movForm, quantity: Number(e.target.value) })}
              placeholder="Jumlah"
              className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
            />

            <input
              required
              placeholder={
                movForm.movementType === 'IN'
                  ? 'Sumber (misal: Dinsos Provinsi)'
                  : 'Tujuan Posko / Lokasi Bencana'
              }
              value={movForm.sourceOrDestination}
              onChange={(e) => setMovForm({ ...movForm, sourceOrDestination: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 text-sm"
            />

            <input
              placeholder="Nama Penerima / Penyerah"
              value={movForm.recipientName}
              onChange={(e) => setMovForm({ ...movForm, recipientName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 text-sm"
            />

            {movForm.movementType === 'OUT' && (
              <select
                value={movForm.relatedReportId}
                onChange={(e) => setMovForm({ ...movForm, relatedReportId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 text-xs bg-white"
              >
                <option value="">Tautkan ke Laporan Assessment (Opsional)</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.reportCode} — {a.kecamatan}
                  </option>
                ))}
              </select>
            )}

            <input
              placeholder="Nomor Dokumen / BAST (opsional otomatis)"
              value={movForm.documentNo}
              onChange={(e) => setMovForm({ ...movForm, documentNo: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
            />

            <button
              type="submit"
              className="w-full bg-navy hover:bg-navy-700 text-white text-sm font-semibold py-2.5 border border-gold/50"
            >
              Simpan Mutasi Stok
            </button>
          </form>

          {/* Kartu Mutasi Immutable */}
          <div className="lg:col-span-8 bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-mono uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Dokumen / Waktu</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3 text-right">Qty / Sisa</th>
                  <th className="px-4 py-3 text-right">BAST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {movements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-navy">{m.documentNo}</p>
                      <p className="text-[11px] font-mono text-slate-500">{formatWIB(m.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy text-xs">{m.item.name}</p>
                      <p className="text-[11px] text-slate-500">{m.sourceOrDestination}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                          m.movementType === 'IN'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-orange-50 text-safety border-orange-200'
                        }`}
                      >
                        {m.movementType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                      <span className="font-bold">
                        {m.movementType === 'IN' ? '+' : '-'}
                        {m.quantity}
                      </span>
                      <span className="block text-[10px] text-slate-500">
                        {m.stockBefore} &rarr; {m.stockAfter}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setBastRow(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 text-xs font-semibold text-navy hover:border-navy"
                      >
                        <Printer className="w-3 h-3" />
                        BAST
                      </button>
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
