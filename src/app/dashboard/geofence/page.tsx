'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, CheckCircle2, AlertCircle } from 'lucide-react';
import { BANDUNG_CENTER, formatCoords } from '@/lib/format';

const MiniLocationPicker = dynamic(() => import('@/components/MiniLocationPicker'), {
  ssr: false,
});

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
    if (res.ok) {
      const data = await res.json();
      setZones(data.zones || []);
    }
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  function startEdit(z: ZoneRow) {
    setEditingId(z.id);
    setName(z.name);
    setAddress(z.address || '');
    setLatitude(z.latitude);
    setLongitude(z.longitude);
    setRadiusMeters(z.radiusMeters);
    setIsActive(z.isActive);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const method = editingId ? 'PATCH' : 'POST';
    const res = await fetch('/api/geofences', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingId || undefined,
        name,
        address,
        latitude: Number(latitude),
        longitude: Number(longitude),
        radiusMeters: Number(radiusMeters),
        isActive,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: 'err', text: data.error || 'Gagal menyimpan zona geofence.' });
      return;
    }
    setMsg({ type: 'ok', text: 'Konfigurasi zona geofencing berhasil disimpan.' });
    setEditingId(null);
    setName('');
    setAddress('');
    loadZones();
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">
          Admin Utama • Konfigurasi GPS
        </p>
        <h1 className="text-2xl font-bold text-navy mt-0.5">Zona Geofencing Mako & Posko</h1>
      </div>

      {msg && (
        <div
          role="alert"
          className={`p-3 text-sm border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSave} className="lg:col-span-5 bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-sm font-bold text-navy border-b border-slate-200 pb-2">
            {editingId ? 'Ubah Zona Geofence' : 'Tambah Zona Geofence Baru'}
          </h2>
          <input
            required
            placeholder="Nama Mako / Posko"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 text-sm"
          />
          <input
            placeholder="Alamat Lengkap"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.000001"
              value={latitude}
              onChange={(e) => setLatitude(Number(e.target.value))}
              className="px-3 py-2 border border-slate-300 text-sm font-mono"
            />
            <input
              type="number"
              step="0.000001"
              value={longitude}
              onChange={(e) => setLongitude(Number(e.target.value))}
              className="px-3 py-2 border border-slate-300 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 items-center">
            <div>
              <label className="block text-[11px] font-mono text-slate-500 mb-1">
                Radius (meter)
              </label>
              <input
                type="number"
                min={20}
                max={5000}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 text-sm font-mono"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-4">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Aktifkan Zona
            </label>
          </div>
          <MiniLocationPicker
            latitude={latitude}
            longitude={longitude}
            radiusMeters={radiusMeters}
            onChange={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
          />
          <button
            type="submit"
            className="w-full bg-navy hover:bg-navy-700 text-white text-sm font-semibold py-2.5 border border-gold/50"
          >
            {editingId ? 'Perbarui Zona' : 'Simpan Zona Geofence'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {zones.map((z) => (
            <div
              key={z.id}
              className="bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-safety" />
                  <h3 className="font-bold text-navy text-sm">{z.name}</h3>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono font-semibold border ${
                      z.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                  >
                    {z.isActive ? 'AKTIF' : 'NONAKTIF'}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{z.address || '-'}</p>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {formatCoords(z.latitude, z.longitude)} &bull; Radius {z.radiusMeters} m
                </p>
              </div>
              <button
                type="button"
                onClick={() => startEdit(z)}
                className="px-3 py-1.5 border border-slate-300 text-xs font-semibold text-navy hover:border-navy self-start sm:self-center"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
