import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  ImageDown,
  Loader2,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ScanBarcode,
  Search,
  ShieldAlert,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, getDashboardRouteForRole } from '../lib/api';
import { BANDUNG_KECAMATAN_KELURAHAN, BANDUNG_KECAMATAN_NAMES } from '../data/bandungKelurahan';
import QrScannerModal, { type ScanFeedback } from '../components/QrScannerModal';
import {
  downloadLogisticsReceiptImage,
  downloadLogisticsReceiptPdf,
  formatReceiptDate,
  printLogisticsReceipt,
} from '../lib/logisticsReceipt';

interface LogisticsItem {
  id: string;
  barcode: string;
  name: string;
  category: string;
  stock: number;
  unit: string;
  minStock: number;
  expiryDate?: string;
  location?: string;
  source?: string;
  noBarcode?: boolean;
  updatedAt: string;
  daysLeft?: number;
}

interface LogisticsTransaction {
  id: string;
  type: 'masuk' | 'keluar';
  refCode: string;
  destination: string;
  recipientName?: string;
  recipientPhone?: string;
  notes: string;
  items: Array<{ itemId: string; barcode: string; name: string; qty: number; unit: string }>;
  actorName: string;
  createdAt: string;
}

interface LogisticsResponse {
  items: LogisticsItem[];
  transactions: LogisticsTransaction[];
  alerts: {
    expired: Array<LogisticsItem & { daysLeft: number }>;
    expiringSoon: Array<LogisticsItem & { daysLeft: number }>;
    lowStock: LogisticsItem[];
  };
}

interface CartLine {
  item: LogisticsItem;
  qty: number;
}

interface LookupResponse {
  found: boolean;
  source: 'inventory' | 'openfoodfacts' | 'none';
  barcode: string;
  name?: string;
  brand?: string;
  category?: string;
  unit?: string;
  stock?: number;
  expiryDate?: string;
  location?: string;
  imageUrl?: string;
  item?: LogisticsItem;
}

function parseScannedPayload(raw: string): { barcode: string; name?: string; category?: string } {
  const clean = String(raw || '').trim();
  if (!clean) return { barcode: '' };
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const obj = JSON.parse(clean) as {
        barcode?: string;
        code?: string;
        kode?: string;
        name?: string;
        nama?: string;
        category?: string;
        kategori?: string;
      };
      const code = String(obj.barcode || obj.code || obj.kode || '').trim().toUpperCase();
      if (code) {
        return {
          barcode: code,
          name: String(obj.name || obj.nama || '').trim() || undefined,
          category: String(obj.category || obj.kategori || '').trim() || undefined,
        };
      }
    } catch {
      // fall through
    }
  }
  if (clean.includes('|')) {
    const parts = clean.split('|').map((p) => p.trim());
    if (parts[0]) {
      return {
        barcode: parts[0].toUpperCase(),
        name: parts[1] || undefined,
        category: parts[2] || undefined,
      };
    }
  }
  return { barcode: clean.toUpperCase() };
}

const CATEGORIES = ['Pangan', 'Sandang & Hygiene', 'Shelter', 'Medis', 'Peralatan SAR', 'Lainnya'];
const UNIT_OPTIONS = [
  'Pcs',
  'Kardus',
  'Dus',
  'Karung',
  'Paket',
  'Unit',
  'Kotak',
  'Botol',
  'Kaleng',
  'Roll',
  'Set',
  'Liter',
  'Kg',
];

function getExpiryStatus(expiryDate?: string): {
  kind: 'none' | 'ok' | 'soon' | 'expired';
  label: string;
  badgeClass: string;
} {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return { kind: 'none', label: 'Non-expired', badgeClass: 'border-slate-200 bg-slate-50 text-slate-600' };
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate}T00:00:00`);
  const diff = Math.ceil((exp.getTime() - now.getTime()) / 86400_000);
  if (diff < 0) {
    return {
      kind: 'expired',
      label: `Kadaluwarsa (${Math.abs(diff)} hr lalu)`,
      badgeClass: 'border-red-300 bg-red-50 text-red-800',
    };
  }
  if (diff <= 30) {
    return {
      kind: 'soon',
      label: `Exp ${diff} hr lagi`,
      badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }
  return {
    kind: 'ok',
    label: expiryDate,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };
}

export function LogistikDashboardPage() {
  const { user, loading: authLoading, showAuthToast } = useAuth();
  const [data, setData] = useState<LogisticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'dorong' | 'input' | 'stok' | 'riwayat'>('dorong');

  // Scanner modal target & POS feedback
  const [scannerMode, setScannerMode] = useState<'dorong' | 'input' | null>(null);
  const [lastScanFeedback, setLastScanFeedback] = useState<ScanFeedback | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Dorong Logistik (POS keluar)
  const [scanInput, setScanInput] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [destKecamatan, setDestKecamatan] = useState('');
  const [destKelurahan, setDestKelurahan] = useState('');
  const [destRt, setDestRt] = useState('');
  const [destRw, setDestRw] = useState('');
  const [destAddress, setDestAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [officerName, setOfficerName] = useState('');
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [dispatching, setDispatching] = useState(false);

  // Input Data Barang (POS masuk)
  const [newBarcode, setNewBarcode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Pangan');
  const [newStock, setNewStock] = useState('10');
  const [newUnit, setNewUnit] = useState('Pcs');
  const [newMinStock, setNewMinStock] = useState('5');
  const [newExpiry, setNewExpiry] = useState('');
  const [newLocation, setNewLocation] = useState('Gudang Mako');
  const [newSource, setNewSource] = useState('Dinas Sosial Kota Bandung');
  const [newNoBarcode, setNewNoBarcode] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  // Filter pilih cepat di Tab Dorong Logistik
  const [quickSearch, setQuickSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<string>('Semua');

  // Edit barang modal
  const [editingItem, setEditingItem] = useState<LogisticsItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Bukti / Surat Jalan (Print, PNG, PDF)
  const [receiptTrx, setReceiptTrx] = useState<LogisticsTransaction | null>(null);
  const [exportingImage, setExportingImage] = useState(false);
  const receiptRef = useRef<HTMLDivElement | null>(null);

  // Search stok
  const [search, setSearch] = useState('');

  const canAccess =
    user?.role === 'super_admin' || user?.role === 'admin_logistik' || user?.role === 'cs';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<LogisticsResponse>('/api/logistik/data');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data logistik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && canAccess) {
      loadData();
    }
  }, [user, canAccess, loadData]);

  useEffect(() => {
    if (!editingItem && !receiptTrx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingItem) setEditingItem(null);
        else if (receiptTrx) setReceiptTrx(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingItem, receiptTrx]);

  const jumpToRegisterItem = useCallback(
    (barcode: string, name?: string, category?: string) => {
      setScannerMode(null);
      setActiveTab('input');
      setNewBarcode(barcode.toUpperCase());
      if (name) setNewName(name);
      if (category && CATEGORIES.includes(category)) setNewCategory(category);
      setNotice(
        name
          ? `Kode "${barcode}" & nama "${name}" siap didaftarkan ke gudang.`
          : `Kode "${barcode}" siap didaftarkan. Silakan lengkapi nama barang.`
      );
      setTimeout(() => nameInputRef.current?.focus(), 120);
    },
    []
  );

  const lookupBarcodeProduct = useCallback(
    async (
      rawCode: string,
      target: 'dorong' | 'input'
    ): Promise<LookupResponse | null> => {
      const parsed = parseScannedPayload(rawCode);
      if (!parsed.barcode) return null;

      // 1. Cek payload QR terstruktur (JSON / KODE|NAMA) lebih dulu jika belum ada di gudang
      const localExisting = data?.items.find(
        (it) => it.barcode.toUpperCase() === parsed.barcode.toUpperCase()
      );
      if (localExisting) {
        return {
          found: true,
          source: 'inventory',
          barcode: localExisting.barcode,
          name: localExisting.name,
          category: localExisting.category,
          unit: localExisting.unit,
          stock: localExisting.stock,
          expiryDate: localExisting.expiryDate || '',
          location: localExisting.location || '',
          item: localExisting,
        };
      }

      if (target === 'input') {
        setLookupLoading(true);
      }
      setLastScanFeedback({
        code: parsed.barcode,
        name: parsed.name,
        status: 'lookup',
        detail: 'Mencari nama produk dari katalog...',
      });

      try {
        const res = await apiFetch<LookupResponse>(
          `/api/logistik/lookup/${encodeURIComponent(parsed.barcode)}`
        );
        if (res.found && res.name) {
          return res;
        }
        if (parsed.name) {
          return {
            found: true,
            source: 'openfoodfacts',
            barcode: parsed.barcode,
            name: parsed.name,
            category: parsed.category || 'Pangan',
          };
        }
        return res;
      } catch {
        if (parsed.name) {
          return {
            found: true,
            source: 'openfoodfacts',
            barcode: parsed.barcode,
            name: parsed.name,
            category: parsed.category || 'Pangan',
          };
        }
        return { found: false, source: 'none', barcode: parsed.barcode };
      } finally {
        if (target === 'input') {
          setLookupLoading(false);
        }
      }
    },
    [data]
  );

  const addCodeToCart = useCallback(
    async (rawCode: string) => {
      const parsed = parseScannedPayload(rawCode);
      const code = parsed.barcode;
      if (!code || !data) return;
      setError('');

      const found = data.items.find((it) => it.barcode.toUpperCase() === code);
      if (!found) {
        // Lookup nama produk dari katalog publik agar petugas tahu barang apa yang di-scan
        const lookup = await lookupBarcodeProduct(rawCode, 'dorong');
        if (lookup?.found && lookup.name) {
          setLastScanFeedback({
            code,
            name: lookup.name,
            status: 'not_found',
            detail: 'Produk ditemukan di katalog, belum terdaftar di gudang.',
            actionLabel: 'Daftarkan Barang Ini',
            onAction: () => jumpToRegisterItem(code, lookup.name, lookup.category),
          });
          setError(
            `Produk "${lookup.name}" (${code}) belum ada di stok gudang. Klik tab Input Data Barang untuk mendaftarkan.`
          );
        } else {
          setLastScanFeedback({
            code,
            status: 'not_found',
            detail: 'Belum terdaftar di inventaris gudang.',
            actionLabel: 'Daftarkan Baru',
            onAction: () => jumpToRegisterItem(code),
          });
          setError(`Kode "${code}" tidak ditemukan di inventaris. Tambahkan dulu di tab Input Barang.`);
        }
        return;
      }

      if (found.stock <= 0) {
        setLastScanFeedback({
          code: found.barcode,
          name: found.name,
          status: 'not_found',
          detail: `Stok habis (0 ${found.unit}).`,
        });
        setError(`Stok "${found.name}" sudah habis (0 ${found.unit}).`);
        return;
      }

      let nextQtyInCart = 1;
      setCart((prev) => {
        const idx = prev.findIndex((c) => c.item.id === found.id);
        if (idx >= 0) {
          const next = [...prev];
          nextQtyInCart = Math.min(found.stock, next[idx].qty + 1);
          next[idx] = { ...next[idx], qty: nextQtyInCart };
          return next;
        }
        return [...prev, { item: found, qty: 1 }];
      });

      const exp = getExpiryStatus(found.expiryDate);
      const expNote =
        exp.kind === 'expired'
          ? ' · PERINGATAN: KADALUWARSA'
          : exp.kind === 'soon'
            ? ` · ${exp.label}`
            : '';

      setLastScanFeedback({
        code: found.barcode,
        name: found.name,
        status: 'added',
        detail: `Masuk keranjang (x${nextQtyInCart}) · Sisa stok ${found.stock} ${found.unit}${expNote}`,
      });
      setNotice(`Ditambahkan: ${found.name} (${found.barcode})`);
      setScanInput('');
    },
    [data, lookupBarcodeProduct, jumpToRegisterItem]
  );

  const handleScanResult = useCallback(
    async (rawCode: string) => {
      const mode = scannerMode;
      if (mode === 'dorong') {
        await addCodeToCart(rawCode);
        return;
      }

      if (mode === 'input') {
        setScannerMode(null);
        const parsed = parseScannedPayload(rawCode);
        setNewBarcode(parsed.barcode);
        setError('');

        const lookup = await lookupBarcodeProduct(rawCode, 'input');
        if (lookup?.found && lookup.source === 'inventory' && lookup.item) {
          const existing = lookup.item;
          setNewName(existing.name);
          setNewCategory(existing.category);
          setNewUnit(existing.unit);
          setNewMinStock(String(existing.minStock));
          setNewExpiry(existing.expiryDate || '');
          setNewLocation(existing.location || '');
          setLastScanFeedback({
            code: existing.barcode,
            name: existing.name,
            status: 'found',
            detail: `Stok saat ini: ${existing.stock} ${existing.unit}`,
          });
          setNotice(
            `Barang ditemukan di gudang: "${existing.name}". Simpan untuk menambah stok otomatis.`
          );
        } else if (lookup?.found && lookup.name) {
          setNewName(lookup.name);
          if (lookup.category && CATEGORIES.includes(lookup.category)) {
            setNewCategory(lookup.category);
          }
          setLastScanFeedback({
            code: parsed.barcode,
            name: lookup.name,
            status: 'found',
            detail: 'Ditemukan dari katalog produk (Open Food Facts)',
          });
          setNotice(
            `Nama produk terdeteksi otomatis: "${lookup.name}". Lengkapi jumlah & tanggal kadaluwarsa lalu simpan.`
          );
        } else {
          setNotice(
            `Kode "${parsed.barcode}" terbaca, nama produk belum ditemukan di katalog. Silakan ketik nama barang.`
          );
          setTimeout(() => nameInputRef.current?.focus(), 120);
        }
      }
    },
    [scannerMode, addCodeToCart, lookupBarcodeProduct]
  );

  if (authLoading) {
    return (
      <div className="container-shell py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
      </div>
    );
  }
  if (!user) return <Navigate to="/masuk" replace />;
  if (!canAccess) return <Navigate to={getDashboardRouteForRole(user.role)} replace />;

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!newName.trim()) {
      const msg = 'Nama barang wajib diisi.';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Input Barang Gagal', message: msg });
      return;
    }
    if (!newNoBarcode && !newBarcode.trim()) {
      const msg = 'Kode barcode/QR wajib diisi, atau centang "Barang tanpa barcode/QR".';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Input Barang Gagal', message: msg });
      return;
    }
    setSavingItem(true);
    try {
      const res = await apiFetch<{ item: LogisticsItem; merged: boolean }>('/api/logistik/items', {
        method: 'POST',
        body: JSON.stringify({
          barcode: newNoBarcode ? '' : newBarcode.trim().toUpperCase(),
          noBarcode: newNoBarcode,
          name: newName.trim(),
          category: newCategory,
          stock: Number(newStock || 0),
          unit: newUnit.trim() || 'Pcs',
          minStock: Number(newMinStock || 5),
          expiryDate: newExpiry,
          location: newLocation.trim(),
          source: newSource.trim(),
        }),
      });
      const msg = res.merged
        ? `Stok "${res.item.name}" berhasil ditambahkan! Total stok kini ${res.item.stock} ${res.item.unit}.`
        : `Barang baru "${res.item.name}" berhasil disimpan${res.item.noBarcode ? ' (tersedia di Pilih Cepat).' : ` (${res.item.barcode}).`}`;
      setNotice(msg);
      showAuthToast({
        type: 'success',
        title: res.merged ? 'Stok Berhasil Ditambah' : 'Barang Berhasil Disimpan',
        message: msg,
      });
      setNewBarcode('');
      setNewName('');
      setNewStock('10');
      setNewExpiry('');
      setNewNoBarcode(false);
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan data barang.';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Gagal Menyimpan Barang', message: msg });
    } finally {
      setSavingItem(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setError('');
    setNotice('');
    setSavingEdit(true);
    try {
      await apiFetch(`/api/logistik/items/${encodeURIComponent(editingItem.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          barcode: editingItem.barcode.trim().toUpperCase(),
          name: editingItem.name.trim(),
          category: editingItem.category,
          stock: Number(editingItem.stock || 0),
          unit: editingItem.unit.trim() || 'Pcs',
          minStock: Number(editingItem.minStock || 0),
          expiryDate: editingItem.expiryDate || '',
          location: editingItem.location || '',
          source: editingItem.source || '',
        }),
      });
      const msg = `Data barang "${editingItem.name}" berhasil diperbarui.`;
      setNotice(msg);
      showAuthToast({ type: 'success', title: 'Barang Diperbarui', message: msg });
      setEditingItem(null);
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui data barang.';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Gagal Memperbarui Barang', message: msg });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (cart.length === 0) {
      const msg = 'Scan atau input minimal 1 barang untuk didorong keluar.';
      setError(msg);
      showAuthToast({ type: 'warning', title: 'Daftar Barang Kosong', message: msg });
      return;
    }
    if (!destKecamatan) {
      const msg = 'Pilih Kecamatan tujuan dorong logistik terlebih dahulu.';
      setError(msg);
      showAuthToast({ type: 'warning', title: 'Kecamatan Belum Dipilih', message: msg });
      return;
    }
    if (!destKelurahan) {
      const msg = 'Pilih Kelurahan tujuan dorong logistik terlebih dahulu.';
      setError(msg);
      showAuthToast({ type: 'warning', title: 'Kelurahan Belum Dipilih', message: msg });
      return;
    }
    if (!destAddress.trim()) {
      const msg = 'Alamat lengkap lokasi tujuan wajib diisi.';
      setError(msg);
      showAuthToast({ type: 'warning', title: 'Alamat Belum Diisi', message: msg });
      return;
    }
    const cleanOfficer = officerName.trim();
    if (!cleanOfficer) {
      const msg = 'Nama Petugas Logistik / Piket yang membawa barang wajib diisi.';
      setError(msg);
      showAuthToast({ type: 'warning', title: 'Petugas Logistik Belum Diisi', message: msg });
      return;
    }
    const rtRwPart =
      destRt.trim() || destRw.trim()
        ? `RT ${destRt.trim() || '-'} / RW ${destRw.trim() || '-'}`
        : '';
    const fullDestination = [
      `Kel. ${destKelurahan}`,
      `Kec. ${destKecamatan}`,
      rtRwPart,
      destAddress.trim(),
    ]
      .filter(Boolean)
      .join(', ');
    const finalRecipient = recipientName.trim() || `Kasi Kesos Kel. ${destKelurahan}`;

    setDispatching(true);
    try {
      const res = await apiFetch<{ transaction: LogisticsTransaction }>('/api/logistik/dispatch', {
        method: 'POST',
        body: JSON.stringify({
          destination: fullDestination,
          recipientName: finalRecipient,
          recipientPhone: recipientPhone.trim(),
          actorName: cleanOfficer,
          notes: dispatchNotes.trim(),
          items: cart.map((c) => ({ barcode: c.item.barcode, qty: c.qty })),
        }),
      });
      const msg = `Dorong logistik ${res.transaction.refCode} ke "${res.transaction.destination}" berhasil! Stok otomatis berkurang.`;
      setNotice(msg);
      showAuthToast({ type: 'success', title: 'Dorong Logistik Berhasil', message: msg });
      setReceiptTrx(res.transaction);
      setCart([]);
      setDestKecamatan('');
      setDestKelurahan('');
      setDestRt('');
      setDestRw('');
      setDestAddress('');
      setRecipientName('');
      setRecipientPhone('');
      setOfficerName('');
      setDispatchNotes('');
      setLastScanFeedback(null);
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses dorong logistik.';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Dorong Logistik Gagal', message: msg });
    } finally {
      setDispatching(false);
    }
  };

  const handleDeleteItem = async (item: LogisticsItem) => {
    if (!window.confirm(`Hapus barang "${item.name}"?`)) return;
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/logistik/items/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      const msg = `Barang "${item.name}" berhasil dihapus dari gudang.`;
      setNotice(msg);
      showAuthToast({ type: 'success', title: 'Barang Dihapus', message: msg });
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus barang.';
      setError(msg);
      showAuthToast({ type: 'error', title: 'Gagal Menghapus Barang', message: msg });
    }
  };

  const alerts = data?.alerts;
  const expiredCount = alerts?.expired.length || 0;
  const soonCount = alerts?.expiringSoon.length || 0;
  const lowCount = alerts?.lowStock.length || 0;
  const totalUnits = (data?.items || []).reduce((acc, it) => acc + it.stock, 0);
  const isNonQrItem = (it: LogisticsItem) =>
    Boolean(it.noBarcode) || String(it.barcode || '').toUpperCase().startsWith('NONQR-');

  const filteredItems = (data?.items || []).filter((it) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      it.name.toLowerCase().includes(q) ||
      it.barcode.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q)
    );
  });

  const quickPickItems = (data?.items || [])
    .filter((it) => {
      if (quickFilter === 'Tanpa QR' && !isNonQrItem(it)) return false;
      if (quickFilter !== 'Semua' && quickFilter !== 'Tanpa QR' && it.category !== quickFilter) {
        return false;
      }
      const q = quickSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.barcode.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => Number(isNonQrItem(b)) - Number(isNonQrItem(a)));

  return (
    <div className="theme-page-bg min-h-screen pb-14">
      <div className="bg-ink-900 border-b-2 border-lime-glow/70 text-white">
        <div className="container-shell py-7">
          {user.role === 'super_admin' && (
            <Link
              to="/admin"
              className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Kembali ke Command Center
            </Link>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-[0.14em] text-mint-300 uppercase">
                Divisi Logistik &amp; Gudang Sosial · TAGANA Kota Bandung
              </p>
              <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                Dashboard Logistik (Kasir &amp; Inventaris)
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Scan QR/barcode atau input kode manual untuk keluar-masuk barang bencana &amp;
                pemantauan kadaluwarsa otomatis.
              </p>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Segarkan Stok
            </button>
          </div>
        </div>
      </div>

      <div className="container-shell mt-6 space-y-5">
        {/* Expiry Alerts */}
        {(expiredCount > 0 || soonCount > 0) && (
          <div
            role="alert"
            className={`rounded-xl border p-4 ${
              expiredCount > 0
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  expiredCount > 0 ? 'text-red-700' : 'text-amber-700'
                }`}
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-extrabold">
                  Peringatan Kadaluwarsa Barang Logistik!
                </p>
                {expiredCount > 0 && (
                  <p className="text-xs font-semibold text-red-800">
                    {expiredCount} barang SUDAH KADALUWARSA:{' '}
                    {alerts!.expired.map((it) => `${it.name} (${it.barcode})`).join(', ')}
                  </p>
                )}
                {soonCount > 0 && (
                  <p className="text-xs font-medium">
                    {soonCount} barang menuju kadaluwarsa (≤ 30 hari):{' '}
                    {alerts!.expiringSoon
                      .map((it) => `${it.name} [${it.daysLeft} hari lagi]`)
                      .join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{notice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-ink-900 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Jenis Barang</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-ink-950 tabular-nums">
              {data?.items.length ?? '—'}
            </p>
            <p className="text-[11px] text-slate-500">SKU aktif gudang</p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Total Unit</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-emerald-800 tabular-nums">
              {data ? totalUnits : '—'}
            </p>
            <p className="text-[11px] text-slate-500">Stok tersedia</p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">
              Mendekati Exp
            </p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
              {soonCount + expiredCount}
            </p>
            <p className="text-[11px] text-slate-500">
              {expiredCount} exp · {soonCount} ≤30 hr
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-4 border-t-mint-500 bg-white p-4">
            <p className="font-mono text-[10px] font-bold text-slate-500 uppercase">Stok Menipis</p>
            <p className="font-mono mt-1 text-2xl font-extrabold text-mint-600 tabular-nums">
              {lowCount}
            </p>
            <p className="text-[11px] text-slate-500">Di bawah batas min</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {activeTab !== 'dorong' && (
            <button
              type="button"
              onClick={() => setActiveTab('dorong')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-ink-950 transition-colors hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Kembali
            </button>
          )}
          {[
            { id: 'dorong', label: 'Dorong Logistik (Scan Keluar)', icon: Truck },
            { id: 'input', label: 'Input Data Barang', icon: Plus },
            { id: 'stok', label: `Stok Gudang (${data?.items.length || 0})`, icon: PackageCheck },
            { id: 'riwayat', label: `Riwayat (${data?.transactions.length || 0})`, icon: ArrowUpRight },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id as typeof activeTab)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                activeTab === id
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: DORONG LOGISTIK (POS KELUAR) */}
        {activeTab === 'dorong' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-ink-950">
                  Scan Barcode / Input Kode Manual
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setLastScanFeedback(null);
                    setScannerMode('dorong');
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-mint-500 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-mint-600"
                >
                  <ScanBarcode className="h-4 w-4" />
                  Scan Logistik
                </button>
              </div>

              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void addCodeToCart(scanInput);
                    }
                  }}
                  placeholder="Scan gun USB / ketik kode produk (mis. TGN-8990001) lalu Enter..."
                  className="font-mono flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-ink-950 uppercase focus:border-mint-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void addCodeToCart(scanInput)}
                  className="cursor-pointer rounded-xl bg-ink-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-ink-800"
                >
                  Tambah
                </button>
              </div>

              {lastScanFeedback && (
                <div
                  className={`mt-3 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                    lastScanFeedback.status === 'added' || lastScanFeedback.status === 'found'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : lastScanFeedback.status === 'lookup'
                        ? 'border-sky-200 bg-sky-50 text-sky-900'
                        : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">
                      {lastScanFeedback.status === 'lookup' && (
                        <Loader2 className="mr-1.5 inline h-3.5 w-3.5 animate-spin" />
                      )}
                      {lastScanFeedback.name || lastScanFeedback.code}
                    </p>
                    <p className="font-mono text-[10px] opacity-80">
                      {lastScanFeedback.code}
                      {lastScanFeedback.detail ? ` · ${lastScanFeedback.detail}` : ''}
                    </p>
                  </div>
                  {lastScanFeedback.actionLabel && lastScanFeedback.onAction && (
                    <button
                      type="button"
                      onClick={lastScanFeedback.onAction}
                      className="shrink-0 cursor-pointer rounded-lg bg-mint-500 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-mint-600"
                    >
                      {lastScanFeedback.actionLabel}
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-slate-600 uppercase">
                    Pilih Cepat Barang (Tanpa QR / Barcode) — {quickPickItems.length} item
                  </p>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="Cari nama barang (mis. seragam, tongkat, matras, tenda)..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-ink-950 focus:border-mint-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {['Semua', 'Tanpa QR', ...CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setQuickFilter(cat)}
                      className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-bold transition-colors ${
                        quickFilter === cat
                          ? cat === 'Tanpa QR'
                            ? 'border-mint-500 bg-mint-500 text-white'
                            : 'border-ink-900 bg-ink-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {quickPickItems.length === 0 ? (
                    <p className="col-span-full rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                      Tidak ada barang yang cocok dengan filter ini.
                    </p>
                  ) : (
                    quickPickItems.map((it) => {
                      const exp = getExpiryStatus(it.expiryDate);
                      const nonQr = isNonQrItem(it);
                      return (
                        <button
                          key={it.id}
                          type="button"
                          disabled={it.stock <= 0}
                          onClick={() => void addCodeToCart(it.barcode)}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 ${
                            nonQr
                              ? 'border-mint-200 bg-mint-50/40 hover:border-mint-400'
                              : 'border-slate-200 bg-slate-50 hover:border-emerald-700/50'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-xs font-bold text-ink-950">{it.name}</p>
                              {nonQr && (
                                <span className="shrink-0 rounded bg-mint-100 px-1.5 py-0.5 text-[9px] font-extrabold text-mint-800 uppercase">
                                  Tanpa QR
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-[10px] text-slate-500">
                              {nonQr ? it.category : it.barcode} · Stok: {it.stock} {it.unit}
                            </p>
                          </div>
                          {exp.kind === 'expired' || exp.kind === 'soon' ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-emerald-700" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Keranjang Dorong Logistik */}
            <form
              onSubmit={handleDispatch}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <ShoppingCart className="h-4 w-4 text-emerald-700" />
                <h2 className="font-display text-base font-bold text-ink-950">
                  Daftar Barang Keluar ({cart.reduce((s, c) => s + c.qty, 0)} unit)
                </h2>
              </div>

              <div className="mt-3 max-h-[260px] flex-1 space-y-2 overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                    Belum ada barang di daftar keluar. Scan QR/barcode atau ketik kode produk.
                  </p>
                ) : (
                  cart.map((line) => (
                    <div
                      key={line.item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink-950">{line.item.name}</p>
                        <p className="font-mono text-[10px] text-slate-500">
                          {line.item.barcode} · Maks {line.item.stock} {line.item.unit}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((c) =>
                                  c.item.id === line.item.id ? { ...c, qty: c.qty - 1 } : c
                                )
                                .filter((c) => c.qty > 0)
                            )
                          }
                          className="cursor-pointer rounded-lg border border-slate-300 bg-white p-1 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={line.item.stock}
                          aria-label={`Quantity ${line.item.name}`}
                          value={line.qty}
                          onChange={(e) => {
                            const raw = Math.floor(Number(e.target.value));
                            if (!Number.isFinite(raw)) return;
                            const clamped = Math.max(1, Math.min(line.item.stock, raw));
                            setCart((prev) =>
                              prev.map((c) =>
                                c.item.id === line.item.id ? { ...c, qty: clamped } : c
                              )
                            );
                          }}
                          className="font-mono w-12 rounded-lg border border-slate-300 bg-white px-1 py-1 text-center text-xs font-bold tabular-nums focus:border-mint-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) =>
                                c.item.id === line.item.id
                                  ? { ...c, qty: Math.min(line.item.stock, c.qty + 1) }
                                  : c
                              )
                            )
                          }
                          className="cursor-pointer rounded-lg border border-slate-300 bg-white p-1 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) => prev.filter((c) => c.item.id !== line.item.id))
                          }
                          className="ml-1 cursor-pointer rounded-lg border border-red-200 bg-red-50 p-1 text-red-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kecamatan Tujuan *
                    </label>
                    <select
                      required
                      value={destKecamatan}
                      onChange={(e) => {
                        setDestKecamatan(e.target.value);
                        setDestKelurahan('');
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    >
                      <option value="">-- Pilih Kecamatan --</option>
                      {BANDUNG_KECAMATAN_NAMES.map((k) => (
                        <option key={k} value={k}>
                          Kec. {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Kelurahan Tujuan *
                    </label>
                    <select
                      required
                      disabled={!destKecamatan}
                      value={destKelurahan}
                      onChange={(e) => {
                        const kel = e.target.value;
                        setDestKelurahan(kel);
                        if (kel && (!recipientName.trim() || recipientName.startsWith('Kasi Kesos Kel.'))) {
                          setRecipientName(`Kasi Kesos Kel. ${kel}`);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="">
                        {destKecamatan ? '-- Pilih Kelurahan --' : 'Pilih Kecamatan dulu'}
                      </option>
                      {(destKecamatan ? BANDUNG_KECAMATAN_KELURAHAN[destKecamatan] || [] : []).map(
                        (kel) => (
                          <option key={kel} value={kel}>
                            Kel. {kel}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      RT
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={destRt}
                      onChange={(e) => setDestRt(e.target.value.replace(/\D/g, ''))}
                      placeholder="Contoh: 03"
                      className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      RW
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={destRw}
                      onChange={(e) => setDestRw(e.target.value.replace(/\D/g, ''))}
                      placeholder="Contoh: 07"
                      className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Alamat Lengkap Lokasi *
                  </label>
                  <input
                    type="text"
                    required
                    value={destAddress}
                    onChange={(e) => setDestAddress(e.target.value)}
                    placeholder="Jalan, nomor rumah, atau patokan lokasi..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Penerima (Kasi Kesos Kelurahan setempat)
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder={
                        destKelurahan
                          ? `Kasi Kesos Kel. ${destKelurahan}`
                          : 'Kasi Kesos Kelurahan setempat'
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      No. HP Penerima
                    </label>
                    <input
                      type="tel"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="08xx..."
                      className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Petugas Logistik / Piket Pengantar *
                  </label>
                  <input
                    type="text"
                    required
                    value={officerName}
                    onChange={(e) => setOfficerName(e.target.value)}
                    placeholder="Isi nama petugas piket yang membawa logistik dari gudang"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Catatan / Keperluan (opsional)
                  </label>
                  <input
                    type="text"
                    value={dispatchNotes}
                    onChange={(e) => setDispatchNotes(e.target.value)}
                    placeholder="Mis. Bantuan darurat banjir / DUL"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-ink-950 focus:border-mint-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={dispatching || cart.length === 0}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-mint-500 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-mint-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Truck className="h-4 w-4" />
                  {dispatching ? 'Memproses...' : 'Proses Dorong Logistik & Buat Bukti'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: INPUT DATA BARANG */}
        {activeTab === 'input' && (
          <form
            onSubmit={handleAddItem}
            className="max-w-3xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-ink-950">
                  Input Data Barang / Tambah Stok
                </h2>
                <p className="text-xs text-slate-500">
                  Jika kode barcode sudah ada di gudang, stok otomatis ditambahkan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScannerMode('input')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-ink-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-ink-800"
              >
                <QrCode className="h-4 w-4 text-mint-300" />
                Scan QR / Barcode Produk
              </button>
            </div>

            <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-mint-200 bg-mint-50/50 px-3.5 py-2.5 text-xs font-semibold text-ink-950">
              <input
                type="checkbox"
                checked={newNoBarcode}
                onChange={(e) => {
                  setNewNoBarcode(e.target.checked);
                  if (e.target.checked) setNewBarcode('');
                }}
                className="h-4 w-4 accent-mint-600"
              />
              Barang tanpa barcode / QR di kemasan (contoh: seragam, tongkat, matras, tenda)
            </label>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {!newNoBarcode && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Produk / Barcode / QR *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required={!newNoBarcode}
                    value={newBarcode}
                    onChange={(e) => setNewBarcode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newBarcode.trim()) {
                        e.preventDefault();
                        void lookupBarcodeProduct(newBarcode, 'input').then((res) => {
                          if (res?.found && res.name) {
                            setNewName(res.name);
                            if (res.category && CATEGORIES.includes(res.category)) {
                              setNewCategory(res.category);
                            }
                            if (res.source === 'inventory' && res.item) {
                              setNewUnit(res.item.unit);
                              setNewMinStock(String(res.item.minStock));
                              setNewExpiry(res.item.expiryDate || '');
                              setNewLocation(res.item.location || '');
                              setNotice(`Barang ditemukan di gudang: "${res.item.name}".`);
                            } else {
                              setNotice(`Nama produk ditemukan otomatis: "${res.name}".`);
                            }
                          } else {
                            setNotice(`Kode "${newBarcode}" belum ditemukan di katalog. Silakan ketik nama barang.`);
                            nameInputRef.current?.focus();
                          }
                        });
                      }
                    }}
                    placeholder="Contoh: 8996001301014 / TGN-8990007"
                    className="font-mono flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm uppercase focus:border-mint-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={lookupLoading || !newBarcode.trim()}
                    onClick={() => {
                      void lookupBarcodeProduct(newBarcode, 'input').then((res) => {
                        if (res?.found && res.name) {
                          setNewName(res.name);
                          if (res.category && CATEGORIES.includes(res.category)) {
                            setNewCategory(res.category);
                          }
                          if (res.source === 'inventory' && res.item) {
                            setNewUnit(res.item.unit);
                            setNewMinStock(String(res.item.minStock));
                            setNewExpiry(res.item.expiryDate || '');
                            setNewLocation(res.item.location || '');
                            setNotice(`Barang ditemukan di gudang: "${res.item.name}".`);
                          } else {
                            setNotice(`Nama produk ditemukan otomatis: "${res.name}".`);
                          }
                        } else {
                          setNotice(`Kode "${newBarcode}" belum ditemukan di katalog. Silakan ketik nama barang.`);
                          nameInputRef.current?.focus();
                        }
                      });
                    }}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-ink-900 px-3 py-2 text-xs font-bold text-white hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {lookupLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                    Cek Nama
                  </button>
                </div>
              </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Barang *
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Sarden Kaleng 425gr"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jumlah Masuk
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Satuan</label>
                  <input
                    list="tagana-unit-list"
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="Kardus / Pcs"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                  <datalist id="tagana-unit-list">
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Kadaluwarsa (opsional)
                </label>
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Batas Min Stok
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={newMinStock}
                    onChange={(e) => setNewMinStock(e.target.value)}
                    className="font-mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Lokasi Rak
                  </label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="Rak A1"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Asal / Sumber Barang (opsional)
                </label>
                <input
                  type="text"
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  placeholder="Contoh: Dinas Sosial Kota Bandung / BNPB / Kemensos / Donasi"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-mint-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingItem}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingItem ? 'Menyimpan...' : 'Simpan Data Barang'}
            </button>
          </form>
        )}

        {/* TAB 3: STOK GUDANG */}
        {activeTab === 'stok' && (
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama barang / kode barcode..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs focus:border-mint-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Barang</th>
                    <th className="px-4 py-3">Kategori</th>
                    <th className="px-4 py-3 text-right">Stok</th>
                    <th className="px-4 py-3">Kadaluwarsa</th>
                    <th className="px-4 py-3">Lokasi</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((it) => {
                    const exp = getExpiryStatus(it.expiryDate);
                    const isLow = it.stock <= it.minStock;
                    return (
                      <tr key={it.id} className="hover:bg-slate-50/70">
                        <td className="font-mono px-4 py-3 font-bold text-ink-950">
                          {isNonQrItem(it) ? (
                            <span className="rounded bg-mint-100 px-2 py-0.5 text-[10px] font-extrabold text-mint-800 uppercase">
                              Tanpa QR
                            </span>
                          ) : (
                            it.barcode
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink-950">{it.name}</td>
                        <td className="px-4 py-3 text-slate-600">{it.category}</td>
                        <td className="font-mono px-4 py-3 text-right tabular-nums">
                          <span className={isLow ? 'font-bold text-red-700' : 'font-bold text-ink-950'}>
                            {it.stock} {it.unit}
                          </span>
                          {isLow && (
                            <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-red-800 uppercase">
                              Tipis
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono inline-block rounded border px-2 py-0.5 text-[10px] font-bold ${exp.badgeClass}`}
                          >
                            {exp.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{it.location || '—'}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingItem({ ...it })}
                              aria-label="Edit barang"
                              title="Edit Data Barang"
                              className="inline-flex cursor-pointer rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-800 hover:bg-sky-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(it)}
                              aria-label="Hapus barang"
                              className="inline-flex cursor-pointer rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: RIWAYAT KELUAR MASUK */}
        {activeTab === 'riwayat' && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Referensi &amp; Waktu</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Tujuan / Asal</th>
                    <th className="px-4 py-3">Rincian Barang (Qty)</th>
                    <th className="px-4 py-3">Petugas</th>
                    <th className="px-4 py-3 text-right">Bukti</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.transactions || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Belum ada transaksi keluar/masuk barang.
                      </td>
                    </tr>
                  ) : (
                    (data?.transactions || []).map((trx) => (
                      <tr key={trx.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-mono font-bold text-ink-950">{trx.refCode}</p>
                          <p className="text-[10px] text-slate-500">
                            {formatReceiptDate(trx.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                              trx.type === 'masuk'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-orange-200 bg-orange-50 text-orange-800'
                            }`}
                          >
                            {trx.type === 'masuk' ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )}
                            {trx.type}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-950">{trx.destination}</p>
                          {(trx.recipientName || trx.recipientPhone) && (
                            <p className="text-[11px] text-slate-600">
                              PJ: {trx.recipientName || '-'}
                              {trx.recipientPhone ? ` (${trx.recipientPhone})` : ''}
                            </p>
                          )}
                          {trx.notes && <p className="text-[11px] text-slate-500">{trx.notes}</p>}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {trx.items
                            .map((l) => `${l.name} (${l.qty} ${l.unit})`)
                            .join(', ')}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{trx.actorName}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setReceiptTrx(trx)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-ink-900 hover:bg-slate-100"
                          >
                            <FileText className="h-3.5 w-3.5 text-mint-600" />
                            Print / PDF
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <QrScannerModal
        open={scannerMode !== null}
        onClose={() => setScannerMode(null)}
        onScan={(code) => {
          void handleScanResult(code);
        }}
        mode="product"
        continuous={scannerMode === 'dorong'}
        cartSummary={
          scannerMode === 'dorong'
            ? `${cart.length} jenis · ${cart.reduce((s, c) => s + c.qty, 0)} unit`
            : ''
        }
        lastScanFeedback={lastScanFeedback}
        title={
          scannerMode === 'dorong'
            ? 'Scan Kasir: Dorong Logistik'
            : 'Scan Barcode / QR Produk Baru'
        }
      />

      {/* Modal: Edit Data Barang */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Data Barang"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-4"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-ink-950">Edit Data Barang</h3>
                <p className="font-mono text-[11px] text-slate-500">{editingItem.barcode}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kode / Barcode</label>
                <input
                  type="text"
                  required
                  value={editingItem.barcode}
                  onChange={(e) => setEditingItem({ ...editingItem, barcode: e.target.value.toUpperCase() })}
                  className="font-mono w-full rounded-xl border border-slate-300 px-3 py-2 text-xs uppercase focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Barang</label>
                <input
                  type="text"
                  required
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                <select
                  value={editingItem.category}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Stok</label>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.stock}
                    onChange={(e) => setEditingItem({ ...editingItem, stock: Number(e.target.value) })}
                    className="font-mono w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Satuan</label>
                  <input
                    list="tagana-unit-list"
                    type="text"
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Kadaluwarsa</label>
                <input
                  type="date"
                  value={editingItem.expiryDate || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, expiryDate: e.target.value })}
                  className="font-mono w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Min Stok</label>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.minStock}
                    onChange={(e) => setEditingItem({ ...editingItem, minStock: Number(e.target.value) })}
                    className="font-mono w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Lokasi Rak</label>
                  <input
                    type="text"
                    value={editingItem.location || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, location: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">Asal / Sumber Barang</label>
                <input
                  type="text"
                  value={editingItem.source || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, source: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-mint-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="cursor-pointer rounded-xl bg-ink-900 px-4 py-2 text-xs font-bold text-white hover:bg-ink-800 disabled:opacity-60"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Bukti / Surat Jalan (Print, Gambar PNG, PDF) */}
      {receiptTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bukti Transaksi Logistik"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-3 sm:p-4"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Bukti Transaksi Logistik
              </span>
              <button
                type="button"
                onClick={() => setReceiptTrx(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Tutup bukti"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Area yang di-capture menjadi Gambar PNG */}
            <div ref={receiptRef} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b-4 border-mint-500 bg-ink-900 px-5 py-4 text-white">
                <p className="font-display text-base font-extrabold tracking-tight">
                  TAGANA KOTA BANDUNG
                </p>
                <p className="text-[11px] text-slate-300">
                  Taruna Siaga Bencana - Dinas Sosial Kota Bandung
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Belakang Rusunawa Rancacili, Jl. Babakan Karet, Derwati, Kec. Rancasari, Kota Bandung 40292
                </p>
              </div>
              <div className="space-y-4 p-5 text-xs text-slate-800">
                <h3 className="text-center font-display text-sm font-extrabold text-ink-950 uppercase">
                  {receiptTrx.type === 'keluar'
                    ? 'Surat Jalan / Bukti Pengeluaran Logistik'
                    : 'Bukti Penerimaan Barang Logistik'}
                </h3>
                <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">No. Referensi: </span>
                    <strong className="font-mono text-ink-950">{receiptTrx.refCode}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tanggal: </span>
                    <strong>{formatReceiptDate(receiptTrx.createdAt)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {receiptTrx.type === 'keluar' ? 'Tujuan: ' : 'Asal / Sumber: '}
                    </span>
                    <strong>{receiptTrx.destination}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">
                      {receiptTrx.type === 'keluar' ? 'Petugas Logistik: ' : 'Petugas Gudang: '}
                    </span>
                    <strong>{receiptTrx.actorName}</strong>
                  </div>
                  {receiptTrx.type === 'keluar' &&
                    (receiptTrx.recipientName || receiptTrx.recipientPhone) && (
                      <>
                        <div>
                          <span className="text-slate-500">Penerima (Kasi Kesos): </span>
                          <strong>{receiptTrx.recipientName || '-'}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">No. HP: </span>
                          <strong className="font-mono">{receiptTrx.recipientPhone || '-'}</strong>
                        </div>
                      </>
                    )}
                  {receiptTrx.notes && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">Catatan: </span>
                      <strong>{receiptTrx.notes}</strong>
                    </div>
                  )}
                </div>

                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-ink-900 text-white">
                      <th className="border border-slate-300 px-2 py-1.5 text-center">No</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Kode</th>
                      <th className="border border-slate-300 px-2.5 py-1.5 text-left">Nama Produk</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-right">Qty</th>
                      <th className="border border-slate-300 px-2 py-1.5 text-center">Satuan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptTrx.items.map((it, idx) => (
                      <tr key={`${it.barcode}-${idx}`}>
                        <td className="border border-slate-200 px-2 py-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-mono font-bold">
                          {it.barcode}
                        </td>
                        <td className="border border-slate-200 px-2.5 py-1.5 font-semibold">
                          {it.name}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-right font-mono font-bold">
                          {it.qty}
                        </td>
                        <td className="border border-slate-200 px-2 py-1.5 text-center">{it.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100 font-bold">
                      <td colSpan={3} className="border border-slate-200 px-2.5 py-1.5 text-right">
                        TOTAL KESELURUHAN
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-right font-mono">
                        {receiptTrx.items.reduce((s, it) => s + Number(it.qty || 0), 0)}
                      </td>
                      <td className="border border-slate-200 px-2 py-1.5 text-center">
                        {receiptTrx.items.length} jenis
                      </td>
                    </tr>
                  </tfoot>
                </table>

                <div className="grid grid-cols-3 gap-2 pt-3 text-center text-[10px]">
                  <div>
                    <p>{receiptTrx.type === 'keluar' ? 'Petugas Logistik / Pengantar,' : 'Petugas Gudang,'}</p>
                    <p className="mt-10 font-bold">( {receiptTrx.actorName || 'Petugas Logistik'} )</p>
                  </div>
                  <div>
                    <p>{receiptTrx.type === 'keluar' ? 'Penerima (Kasi Kesos),' : 'Pengirim / Penyerah,'}</p>
                    <p className="mt-10 font-bold">
                      ( {receiptTrx.recipientName || 'Kasi Kesos Kel.'} )
                    </p>
                  </div>
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-bold">KETUA FK.TAGANA KOTA BANDUNG</p>
                    <p className="mt-7 font-bold">ROMLAH</p>
                    <p className="font-mono text-[9px] text-slate-600">NIAT : 13.06.0421</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => printLogisticsReceipt(receiptTrx)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-ink-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
              <button
                type="button"
                disabled={exportingImage}
                onClick={async () => {
                  if (!receiptRef.current) return;
                  setExportingImage(true);
                  try {
                    await downloadLogisticsReceiptImage(receiptRef.current, receiptTrx.refCode);
                  } finally {
                    setExportingImage(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {exportingImage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageDown className="h-3.5 w-3.5" />
                )}
                Gambar PNG
              </button>
              <button
                type="button"
                onClick={() => downloadLogisticsReceiptPdf(receiptTrx)}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-mint-500 px-3 py-2.5 text-xs font-bold text-white hover:bg-mint-600"
              >
                <FileText className="h-3.5 w-3.5" />
                Unduh PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default LogistikDashboardPage;
