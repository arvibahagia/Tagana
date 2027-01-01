'use client';

import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  ScanFace,
  FilePlus2,
  History,
  CheckCircle2,
  AlertCircle,
  Navigation,
  Wallet,
  FileUp,
} from 'lucide-react';
import BiometricAttendancePanel from '@/components/BiometricAttendancePanel';
import LogisticsRequestPanel from '@/components/LogisticsRequestPanel';
import {
  BANDUNG_CENTER,
  KECAMATAN_KOTA_BANDUNG,
  formatCoords,
  formatRupiah,
  formatWIB,
} from '@/lib/format';

const MiniLocationPicker = dynamic(() => import('@/components/MiniLocationPicker'), {
  ssr: false,
});

interface AttendanceRow {
  id: string;
  type: string;
  activityType: string;
  checkInAt: string;
  distanceMeters: number;
  faceScore: number;
  engineUsed: string;
  verificationStatus: string;
}

interface ReportRow {
  id: string;
  reportCode: string;
  category: string;
  title: string;
  kecamatan: string;
  verificationStatus: string;
  reportedAt: string;
}

interface PayoutRow {
  id: string;
  activityType: string;
  amount: number;
  status: string;
  createdAt: string;
}

export default function AnggotaPortalPage() {
  const [tab, setTab] = useState<'ABSENSI' | 'LAPORAN' | 'PERMOHONAN' | 'RIWAYAT'>('ABSENSI');
  const [enrolledVector, setEnrolledVector] = useState<number[] | null>(null);
  const [attendances, setAttendances] = useState<AttendanceRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);

  // Report form
  const [category, setCategory] = useState<'ASSESSMENT' | 'KEGIATAN' | 'PIKET'>('ASSESSMENT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('SEDANG');
  const [kecamatan, setKecamatan] = useState('Sumur Bandung');
  const [kelurahan, setKelurahan] = useState('');
  const [latitude, setLatitude] = useState(BANDUNG_CENTER[0]);
  const [longitude, setLongitude] = useState(BANDUNG_CENTER[1]);
  const [affectedKK, setAffectedKK] = useState('');
  const [affectedPeople, setAffectedPeople] = useState('');
  const [urgentNeeds, setUrgentNeeds] = useState('');
  const [shift, setShift] = useState('PAGI (07.00–15.00 WIB)');
  const [weather, setWeather] = useState('Berawan');
  const [organizer, setOrganizer] = useState('TAGANA Kota Bandung');
  const [photos, setPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const [meRes, attRes, repRes, payRes] = await Promise.all([
      fetch('/api/auth/me', { cache: 'no-store' }),
      fetch('/api/attendances?mine=1', { cache: 'no-store' }),
      fetch('/api/reports?mine=1', { cache: 'no-store' }),
      fetch('/api/payouts?mine=1', { cache: 'no-store' }),
    ]);

    if (meRes.ok) {
      const md = await meRes.json();
      const vec = md?.user?.faceProfile?.embeddingVector;
      setEnrolledVector(Array.isArray(vec) ? (vec as number[]) : null);
    }
    if (attRes.ok) {
      const ad = await attRes.json();
      setAttendances(ad.attendances || []);
    }
    if (repRes.ok) {
      const rd = await repRes.json();
      setReports(rd.reports || []);
    }
    if (payRes.ok) {
      const pd = await payRes.json();
      setPayouts(pd.payouts || []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function useCurrentGpsForReport() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []).slice(0, 4);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [...prev.slice(0, 3), reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      const metadataJson =
        category === 'ASSESSMENT'
          ? {
              affectedKK: affectedKK ? Number(affectedKK) : undefined,
              affectedPeople: affectedPeople ? Number(affectedPeople) : undefined,
              urgentNeeds,
            }
          : category === 'PIKET'
          ? { shift, weather }
          : { organizer };

      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title,
          description,
          severity: category === 'ASSESSMENT' ? severity : null,
          kecamatan,
          kelurahan,
          latitude: Number(latitude),
          longitude: Number(longitude),
          metadataJson,
          photosJson: photos,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Gagal mengirim laporan.' });
        return;
      }
      setTitle('');
      setDescription('');
      setKelurahan('');
      setUrgentNeeds('');
      setPhotos([]);
      setMsg({
        type: 'ok',
        text: `Laporan ${data.report.reportCode} berhasil dikirim dan menunggu verifikasi.`,
      });
      loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-4">
        <p className="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">
          Portal Operasional Lapangan
        </p>
        <h1 className="text-2xl font-bold text-navy mt-0.5">Dashboard Anggota TAGANA</h1>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('ABSENSI')}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            tab === 'ABSENSI' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
          }`}
        >
          <ScanFace className="w-4 h-4" />
          <span>Absensi Wajah</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('LAPORAN')}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            tab === 'LAPORAN' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
          }`}
        >
          <FilePlus2 className="w-4 h-4" />
          <span>Buat Laporan</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('PERMOHONAN')}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            tab === 'PERMOHONAN' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
          }`}
        >
          <FileUp className="w-4 h-4" />
          <span>Permohonan Logistik</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('RIWAYAT')}
          className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            tab === 'RIWAYAT' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Riwayat & Pengerahan</span>
        </button>
      </div>

      {tab === 'ABSENSI' && (
        <BiometricAttendancePanel
          enrolledVector={enrolledVector}
          onEnrolled={(vec) => setEnrolledVector(vec)}
          onAttendanceRecorded={loadData}
        />
      )}

      {tab === 'PERMOHONAN' && <LogisticsRequestPanel myReports={reports} />}

      {tab === 'LAPORAN' && (
        <form
          onSubmit={handleSubmitReport}
          className="bg-white border border-slate-200 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-base font-bold text-navy border-b border-slate-200 pb-2">
              Formulir Pelaporan Personel
            </h2>

            {msg && (
              <div
                role="alert"
                className={`p-3 text-xs sm:text-sm border flex items-center gap-2 ${
                  msg.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span>{msg.text}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {(['ASSESSMENT', 'KEGIATAN', 'PIKET'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`py-2 text-xs font-mono font-semibold border ${
                    category === cat
                      ? cat === 'ASSESSMENT'
                        ? 'bg-safety text-white border-safety'
                        : cat === 'KEGIATAN'
                        ? 'bg-rescue text-white border-rescue'
                        : 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              required
              placeholder="Judul Laporan"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={kecamatan}
                onChange={(e) => setKecamatan(e.target.value)}
                className="px-3 py-2 border border-slate-300 text-sm bg-white"
              >
                {KECAMATAN_KOTA_BANDUNG.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Kelurahan"
                value={kelurahan}
                onChange={(e) => setKelurahan(e.target.value)}
                className="px-3 py-2 border border-slate-300 text-sm"
              />
            </div>

            {category === 'ASSESSMENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm bg-white"
                >
                  <option value="RENDAH">Keparahan: RENDAH</option>
                  <option value="SEDANG">Keparahan: SEDANG</option>
                  <option value="TINGGI">Keparahan: TINGGI</option>
                  <option value="KRITIS">Keparahan: KRITIS</option>
                </select>
                <input
                  type="number"
                  min={0}
                  placeholder="Estimasi KK Terdampak"
                  value={affectedKK}
                  onChange={(e) => setAffectedKK(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm font-mono"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Estimasi Jiwa"
                  value={affectedPeople}
                  onChange={(e) => setAffectedPeople(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm font-mono"
                />
                <input
                  placeholder="Kebutuhan Mendesak Logistik"
                  value={urgentNeeds}
                  onChange={(e) => setUrgentNeeds(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm sm:col-span-3"
                />
              </div>
            )}

            {category === 'PIKET' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  placeholder="Shift Piket"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm"
                />
                <input
                  placeholder="Kondisi Cuaca"
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  className="px-3 py-2 border border-slate-300 text-sm"
                />
              </div>
            )}

            {category === 'KEGIATAN' && (
              <input
                placeholder="Penyelenggara / Instansi Terkait"
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 text-sm"
              />
            )}

            <textarea
              required
              rows={4}
              placeholder="Uraian lengkap / kronologi kegiatan atau kejadian di lapangan..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 text-sm"
            />

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Foto Dokumentasi (Opsional, maks. 4 foto)
              </label>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="text-xs text-slate-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 bg-navy hover:bg-navy-700 text-white text-sm font-semibold border border-gold/50"
            >
              {submitting ? 'Mengirim...' : 'Kirim Laporan'}
            </button>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-semibold text-navy uppercase">
                Titik Koordinat Lokasi (Klik Peta)
              </h3>
              <button
                type="button"
                onClick={useCurrentGpsForReport}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rescue hover:underline"
              >
                <Navigation className="w-3.5 h-3.5" />
                Gunakan GPS
              </button>
            </div>
            <MiniLocationPicker
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
              heightClass="h-64"
            />
            <p className="text-xs font-mono text-slate-600 tabular-nums">
              Pin Terpilih: {formatCoords(latitude, longitude)}
            </p>
          </div>
        </form>
      )}

      {tab === 'RIWAYAT' && (
        <div className="space-y-5">
          {/* Uang Pengerahan Pribadi (Read-Only) */}
          <section className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <Wallet className="w-4 h-4 text-gold" />
              <h2 className="text-sm font-bold text-navy">
                Status Uang Pengerahan Pribadi (Read-Only)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Aktivitas</th>
                    <th className="px-3 py-2 text-right">Nominal</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {payouts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-500">
                        Belum ada data uang pengerahan.
                      </td>
                    </tr>
                  ) : (
                    payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-3 py-2 font-semibold">{p.activityType}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                          {formatRupiah(p.amount)}
                        </td>
                        <td className="px-3 py-2 font-mono">{p.status}</td>
                        <td className="px-3 py-2 font-mono text-slate-500">
                          {formatWIB(p.createdAt, { dateOnly: true })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Riwayat Laporan */}
          <section className="bg-white border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-bold text-navy border-b border-slate-200 pb-2">
              Riwayat Laporan Saya
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Kode</th>
                    <th className="px-3 py-2">Judul</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Waktu WIB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {reports.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-mono">{r.reportCode}</td>
                      <td className="px-3 py-2 font-semibold text-navy">{r.title}</td>
                      <td className="px-3 py-2 font-mono">{r.verificationStatus}</td>
                      <td className="px-3 py-2 font-mono text-slate-500">{formatWIB(r.reportedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Riwayat Absensi */}
          <section className="bg-white border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-bold text-navy border-b border-slate-200 pb-2">
              Riwayat Absensi Wajah
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Waktu WIB</th>
                    <th className="px-3 py-2">Jenis</th>
                    <th className="px-3 py-2">Jarak</th>
                    <th className="px-3 py-2">Engine</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {attendances.map((a) => (
                    <tr key={a.id}>
                      <td className="px-3 py-2 font-mono">{formatWIB(a.checkInAt)}</td>
                      <td className="px-3 py-2 font-semibold">{a.type}</td>
                      <td className="px-3 py-2 font-mono">{Math.round(a.distanceMeters)} m</td>
                      <td className="px-3 py-2 font-mono text-slate-600">{a.engineUsed}</td>
                      <td className="px-3 py-2 font-mono">{a.verificationStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
