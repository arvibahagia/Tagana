import { useEffect, useState, useCallback } from 'preact/hooks';
import { MapPin, CheckCircle2, AlertCircle } from 'lucide-preact';
import MiniLocationPicker from '@/components/MiniLocationPicker';
import { BANDUNG_CENTER, formatCoords } from '@/lib/format';

interface ZoneRow {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
}

export default function GeofencePage() {
  const [zones, setZones] = useState<ZoneRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(BANDUNG_CENTER[0]);
  const [longitude, setLongitude] = useState(BANDUNG_CENTER[1]);
  const [radiusMeters, setRadiusMeters] = useState(200);
  const [isActive, setIsActive] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadZones = useCallback(async () => {
    const res = await fetch('/api/geofences', { cache: 'no-store' });
    if (res.ok) setZones((await res.json()).zones || []);
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  async function handleSave(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/geofences', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editingId || undefined, name, address, latitude: Number(latitude), longitude: Number(longitude), radiusMeters: Number(radiusMeters), isActive }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Gagal menyimpan zona.' });
    setMsg({ type: 'ok', text: 'Zona geofencing berhasil disimpan.' });
    setEditingId(null);
    setName('');
    setAddress('');
    loadZones();
  }

  return (
    <div class="space-y-6">
      <div class="border-b border-slate-200 pb-4">
        <p class="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">Admin Utama • Konfigurasi GPS</p>
        <h1 class="text-2xl font-bold text-navy mt-0.5">Zona Geofencing Mako &amp; Posko</h1>
      </div>

      {msg && (
        <div role="alert" class={`p-3 text-sm border flex items-center gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
          {msg.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{msg.text}</span>
        </div>
      )}

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSave} class="lg:col-span-5 bg-white border border-slate-200 p-5 space-y-3">
          <input required placeholder="Nama Mako / Posko" value={name} onInput={(e) => setName(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm" />
          <input placeholder="Alamat" value={address} onInput={(e) => setAddress(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm" />
          <div class="grid grid-cols-2 gap-2">
            <input type="number" step="0.000001" value={latitude} onInput={(e) => setLatitude(Number(e.currentTarget.value))} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
            <input type="number" step="0.000001" value={longitude} onInput={(e) => setLongitude(Number(e.currentTarget.value))} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
          </div>
          <div class="grid grid-cols-2 gap-2 items-center">
            <input type="number" min={20} max={5000} value={radiusMeters} onInput={(e) => setRadiusMeters(Number(e.currentTarget.value))} class="px-3 py-2 border border-slate-300 text-sm font-mono" />
            <label class="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.currentTarget.checked)} />Aktif</label>
          </div>
          <MiniLocationPicker latitude={latitude} longitude={longitude} radiusMeters={radiusMeters} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }} />
          <button type="submit" class="w-full bg-navy text-white text-sm font-semibold py-2.5 border border-gold/50">Simpan Zona</button>
        </form>
        <div class="lg:col-span-7 space-y-3">
          {zones.map((z) => (
            <div key={z.id} class="bg-white border border-slate-200 p-4 flex justify-between items-center gap-3">
              <div>
                <div class="flex items-center gap-2"><MapPin class="w-4 h-4 text-safety" /><h3 class="font-bold text-navy text-sm">{z.name}</h3></div>
                <p class="text-xs font-mono text-slate-500 mt-1">{formatCoords(z.latitude, z.longitude)} &bull; {z.radiusMeters} m</p>
              </div>
              <button type="button" onClick={() => { setEditingId(z.id); setName(z.name); setAddress(z.address || ''); setLatitude(z.latitude); setLongitude(z.longitude); setRadiusMeters(z.radiusMeters); setIsActive(z.isActive); }} class="px-3 py-1.5 border border-slate-300 text-xs font-semibold">Edit</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
