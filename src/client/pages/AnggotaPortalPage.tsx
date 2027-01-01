import { useEffect, useState, useCallback } from 'preact/hooks';
import { ScanFace, FilePlus2, FileUp, History, CheckCircle2, AlertCircle, Navigation, Wallet } from 'lucide-preact';
import BiometricAttendancePanel from '@/components/BiometricAttendancePanel';
import LogisticsRequestPanel from '@/components/LogisticsRequestPanel';
import MiniLocationPicker from '@/components/MiniLocationPicker';
import { BANDUNG_CENTER, KECAMATAN_KOTA_BANDUNG, formatCoords, formatRupiah, formatWIB } from '@/lib/format';

interface ReportRow {
  id: string;
  reportCode: string;
  category: string;
  title: string;
  verificationStatus: string;
  reportedAt: string;
}

export default function AnggotaPortalPage() {
  const [tab, setTab] = useState<'ABSENSI' | 'LAPORAN' | 'PERMOHONAN' | 'RIWAYAT'>('ABSENSI');
  const [enrolledVector, setEnrolledVector] = useState<number[] | null>(null);
  const [attendances, setAttendances] = useState<Array<{ id: string; type: string; checkInAt: string; distanceMeters: number; engineUsed: string; verificationStatus: string }>>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [payouts, setPayouts] = useState<Array<{ id: string; activityType: string; amount: number; status: string; createdAt: string }>>([]);

  const [category, setCategory] = useState<'ASSESSMENT' | 'KEGIATAN' | 'PIKET'>('ASSESSMENT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('SEDANG');
  const [kecamatan, setKecamatan] = useState('Sumur Bandung');
  const [kelurahan, setKelurahan] = useState('');
  const [latitude, setLatitude] = useState(BANDUNG_CENTER[0]);
  const [longitude, setLongitude] = useState(BANDUNG_CENTER[1]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const [meRes, attRes, repRes, payRes] = await Promise.all([
      fetch('/api/auth/me', { cache: 'no-store' }),
      fetch('/api/attendances?mine=1', { cache: 'no-store' }),
      fetch('/api/reports?mine=1', { cache: 'no-store' }),
      fetch('/api/payouts?mine=1', { cache: 'no-store' }),
    ]);
    if (meRes.ok) {
      const vec = (await meRes.json())?.user?.faceProfile?.embeddingVector;
      setEnrolledVector(Array.isArray(vec) && vec.length > 0 ? vec : null);
    }
    if (attRes.ok) setAttendances((await attRes.json()).attendances || []);
    if (repRes.ok) setReports((await repRes.json()).reports || []);
    if (payRes.ok) setPayouts((await payRes.json()).payouts || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmitReport(e: Event) {
    e.preventDefault();
    const res = await fetch('/api/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category, title, description, severity: category === 'ASSESSMENT' ? severity : null, kecamatan, kelurahan, latitude, longitude }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ type: 'err', text: data.error || 'Gagal mengirim laporan.' });
    setTitle('');
    setDescription('');
    setKelurahan('');
    setMsg({ type: 'ok', text: `Laporan ${data.report.reportCode} berhasil dikirim.` });
    loadData();
  }

  return (
    <div class="space-y-5">
      <div class="border-b border-slate-200 pb-4">
        <p class="text-xs font-mono font-semibold text-rescue uppercase tracking-wider">Portal Operasional Lapangan</p>
        <h1 class="text-2xl font-bold text-navy mt-0.5">Dashboard Anggota TAGANA</h1>
      </div>

      <div class="flex items-center gap-1 sm:gap-2 border-b border-slate-200 overflow-x-auto">
        <button type="button" onClick={() => setTab('ABSENSI')} class={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${tab === 'ABSENSI' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><ScanFace class="w-4 h-4" /><span>Absensi Wajah</span></button>
        <button type="button" onClick={() => setTab('LAPORAN')} class={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${tab === 'LAPORAN' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><FilePlus2 class="w-4 h-4" /><span>Buat Laporan</span></button>
        <button type="button" onClick={() => setTab('PERMOHONAN')} class={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${tab === 'PERMOHONAN' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><FileUp class="w-4 h-4" /><span>Permohonan Logistik</span></button>
        <button type="button" onClick={() => setTab('RIWAYAT')} class={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-1.5 ${tab === 'RIWAYAT' ? 'border-navy text-navy bg-white' : 'border-transparent text-slate-500'}`}><History class="w-4 h-4" /><span>Riwayat</span></button>
      </div>

      {tab === 'ABSENSI' && <BiometricAttendancePanel enrolledVector={enrolledVector} onEnrolled={(vec) => setEnrolledVector(vec)} onAttendanceRecorded={loadData} />}
      {tab === 'PERMOHONAN' && <LogisticsRequestPanel myReports={reports} />}

      {tab === 'LAPORAN' && (
        <form onSubmit={handleSubmitReport} class="bg-white border border-slate-200 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-7 space-y-3">
            {msg && (
              <div role="alert" class={`p-3 text-xs border flex items-center gap-2 ${msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                {msg.type === 'ok' ? <CheckCircle2 class="w-4 h-4" /> : <AlertCircle class="w-4 h-4" />}<span>{msg.text}</span>
              </div>
            )}
            <div class="grid grid-cols-3 gap-2">
              {(['ASSESSMENT', 'KEGIATAN', 'PIKET'] as const).map((cat) => (
                <button key={cat} type="button" onClick={() => setCategory(cat)} class={`py-2 text-xs font-mono font-semibold border ${category === cat ? 'bg-navy text-white border-navy' : 'bg-white border-slate-300'}`}>{cat}</button>
              ))}
            </div>
            <input required placeholder="Judul Laporan" value={title} onInput={(e) => setTitle(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm" />
            <div class="grid grid-cols-2 gap-3">
              <select value={kecamatan} onChange={(e) => setKecamatan(e.currentTarget.value)} class="px-3 py-2 border border-slate-300 text-sm bg-white">{KECAMATAN_KOTA_BANDUNG.map((k) => <option key={k} value={k}>{k}</option>)}</select>
              <input required placeholder="Kelurahan" value={kelurahan} onInput={(e) => setKelurahan(e.currentTarget.value)} class="px-3 py-2 border border-slate-300 text-sm" />
            </div>
            {category === 'ASSESSMENT' && (
              <select value={severity} onChange={(e) => setSeverity(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm bg-white">
                <option value="RENDAH">RENDAH</option><option value="SEDANG">SEDANG</option><option value="TINGGI">TINGGI</option><option value="KRITIS">KRITIS</option>
              </select>
            )}
            <textarea required rows={4} placeholder="Kronologi / uraian laporan..." value={description} onInput={(e) => setDescription(e.currentTarget.value)} class="w-full px-3 py-2 border border-slate-300 text-sm" />
            <button type="submit" class="px-6 py-2.5 bg-navy text-white text-sm font-semibold border border-gold/50">Kirim Laporan</button>
          </div>
          <div class="lg:col-span-5 space-y-3">
            <div class="flex justify-between items-center">
              <span class="text-xs font-mono font-semibold text-navy uppercase">Titik Koordinat</span>
              <button type="button" onClick={() => navigator.geolocation?.getCurrentPosition((p) => { setLatitude(Number(p.coords.latitude.toFixed(6))); setLongitude(Number(p.coords.longitude.toFixed(6))); })} class="inline-flex items-center gap-1 text-xs font-semibold text-rescue"><Navigation class="w-3.5 h-3.5" />GPS</button>
            </div>
            <MiniLocationPicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }} heightClass="h-64" />
            <p class="text-xs font-mono text-slate-500">{formatCoords(latitude, longitude)}</p>
          </div>
        </form>
      )}

      {tab === 'RIWAYAT' && (
        <div class="space-y-5">
          <section class="bg-white border border-slate-200 p-4 space-y-2">
            <div class="flex items-center gap-2 border-b border-slate-200 pb-2"><Wallet class="w-4 h-4 text-gold" /><h2 class="text-sm font-bold text-navy">Status Uang Pengerahan Pribadi</h2></div>
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 font-mono uppercase"><tr><th class="px-3 py-2">Aktivitas</th><th class="px-3 py-2 text-right">Nominal</th><th class="px-3 py-2">Status</th><th class="px-3 py-2">Tanggal</th></tr></thead>
              <tbody class="divide-y divide-slate-200">{payouts.map((p) => <tr key={p.id}><td class="px-3 py-2 font-semibold">{p.activityType}</td><td class="px-3 py-2 text-right font-mono">{formatRupiah(p.amount)}</td><td class="px-3 py-2 font-mono">{p.status}</td><td class="px-3 py-2 font-mono text-slate-500">{formatWIB(p.createdAt, { dateOnly: true })}</td></tr>)}</tbody>
            </table>
          </section>
          <section class="bg-white border border-slate-200 p-4 space-y-2">
            <h2 class="text-sm font-bold text-navy border-b border-slate-200 pb-2">Riwayat Laporan &amp; Absensi</h2>
            <table class="w-full text-xs text-left">
              <tbody class="divide-y divide-slate-200">
                {reports.map((r) => <tr key={r.id}><td class="px-3 py-2 font-mono">{r.reportCode}</td><td class="px-3 py-2 font-semibold text-navy">{r.title}</td><td class="px-3 py-2 font-mono">{r.verificationStatus}</td></tr>)}
                {attendances.map((a) => <tr key={a.id}><td class="px-3 py-2 font-mono">{formatWIB(a.checkInAt)}</td><td class="px-3 py-2 font-semibold">{a.type} ({Math.round(a.distanceMeters)} m)</td><td class="px-3 py-2 font-mono">{a.verificationStatus}</td></tr>)}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
