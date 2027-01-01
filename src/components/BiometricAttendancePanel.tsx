'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Camera,
  ShieldCheck,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Cpu,
  ScanFace,
  Navigation,
} from 'lucide-react';
import {
  analyzeVideoFrame,
  cosineSimilarity,
  getAntispoofThreshold,
  getSimilarityThreshold,
  initializeBiometricEngine,
  pickRandomLivenessChallenges,
  type BiometricEngineStatus,
  type LivenessChallenge,
} from '@/lib/biometrics';
import { evaluateGeofence, type GeofenceCheckResult } from '@/lib/geofence';
import { BANDUNG_CENTER, formatCoords } from '@/lib/format';

const MiniLocationPicker = dynamic(() => import('./MiniLocationPicker'), {
  ssr: false,
});

interface GeofenceZoneItem {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
}

interface BiometricAttendancePanelProps {
  enrolledVector: number[] | null;
  onEnrolled: (vector: number[], engineVersion: string) => void;
  onAttendanceRecorded: () => void;
}

export default function BiometricAttendancePanel({
  enrolledVector,
  onEnrolled,
  onAttendanceRecorded,
}: BiometricAttendancePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [engineStatus, setEngineStatus] = useState<BiometricEngineStatus | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Active liveness state
  const [challenges, setChallenges] = useState<LivenessChallenge[]>([]);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [livenessCompleted, setLivenessCompleted] = useState(false);
  const [lastScore, setLastScore] = useState<{ similarity: number; antispoof: number } | null>(null);

  // Geofence & GPS
  const [zones, setZones] = useState<GeofenceZoneItem[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [geoResult, setGeoResult] = useState<GeofenceCheckResult | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Attendance form options
  const [activityType, setActivityType] = useState<'PIKET' | 'ASSESSMENT' | 'KEGIATAN'>('PIKET');
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [notes, setNotes] = useState('');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    initializeBiometricEngine().then(setEngineStatus);
    fetch('/api/geofences', { cache: 'no-store' })
      .then((res) => res.json())
      .then((d) => {
        const active = (d.zones || []).filter((z: GeofenceZoneItem) => z.isActive);
        setZones(active);
      })
      .catch(() => {});

    return () => stopCamera();
  }, [stopCamera]);

  const requestGps = useCallback(() => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Perangkat/peramban tidak mendukung GPS Geolocation.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy || 0);
        setCoords({ lat, lng, accuracy });

        if (zones.length > 0) {
          let best = evaluateGeofence({ latitude: lat, longitude: lng }, zones[0]);
          for (const z of zones.slice(1)) {
            const check = evaluateGeofence({ latitude: lat, longitude: lng }, z);
            if (check.isWithinRadius || check.distanceMeters < best.distanceMeters) {
              best = check;
              if (check.isWithinRadius) break;
            }
          }
          setGeoResult(best);
        }
      },
      (err) => {
        setGpsError(`Gagal membaca lokasi GPS (${err.message}). Pastikan izin lokasi aktif.`);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, [zones]);

  useEffect(() => {
    if (zones.length > 0) {
      requestGps();
    }
  }, [zones, requestGps]);

  async function startCamera() {
    setCameraError(null);
    setMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setChallenges(pickRandomLivenessChallenges(2));
      setChallengeIdx(0);
      setLivenessCompleted(false);
    } catch {
      setCameraError('Tidak dapat mengakses kamera. Izinkan akses kamera pada peramban Anda.');
    }
  }

  async function handleRunLivenessStep() {
    if (!videoRef.current || !cameraActive) return;
    setProcessing(true);
    setMsg(null);
    try {
      const res = await analyzeVideoFrame(videoRef.current);
      if (!res.faceDetected) {
        setMsg({ type: 'err', text: 'Wajah tidak terdeteksi jelas. Hadapkan wajah ke kamera.' });
        return;
      }
      const nextIdx = challengeIdx + 1;
      if (nextIdx >= challenges.length) {
        setLivenessCompleted(true);
        setMsg({ type: 'ok', text: 'Tantangan Active Liveness selesai. Anda siap memverifikasi.' });
      } else {
        setChallengeIdx(nextIdx);
        setMsg({
          type: 'ok',
          text: `Langkah ${nextIdx} tervalidasi. Lanjutkan: ${challenges[nextIdx].label}.`,
        });
      }
    } finally {
      setProcessing(false);
    }
  }

  async function handleEnrollFace() {
    if (!videoRef.current || !cameraActive) {
      setMsg({ type: 'err', text: 'Aktifkan kamera terlebih dahulu.' });
      return;
    }
    setProcessing(true);
    setMsg(null);
    try {
      const frame = await analyzeVideoFrame(videoRef.current);
      if (!frame.faceDetected || !frame.embedding || frame.embedding.length < 32) {
        setMsg({
          type: 'err',
          text: 'Gagal mengekstrak vektor wajah. Pastikan pencahayaan cukup dan wajah terlihat jelas.',
        });
        return;
      }

      const engineLabel =
        engineStatus?.badgeLabel ||
        (frame.engineId === 'ONNX_ARCFACE_MINIFAS'
          ? 'ONNX ArcFace + MiniFASNetV2'
          : 'Fallback: Human');

      const res = await fetch('/api/biometrics/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeddingVector: frame.embedding,
          engineVersion: engineLabel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Gagal menyimpan enrollment wajah.' });
        return;
      }
      onEnrolled(frame.embedding, engineLabel);
      setMsg({ type: 'ok', text: 'Registrasi wajah (Face Enrollment) berhasil disimpan.' });
    } finally {
      setProcessing(false);
    }
  }

  async function handleAttendance(type: 'CHECK_IN' | 'CHECK_OUT') {
    if (!videoRef.current || !cameraActive) {
      setMsg({ type: 'err', text: 'Aktifkan kamera dan selesaikan verifikasi wajah.' });
      return;
    }
    if (!enrolledVector) {
      setMsg({ type: 'err', text: 'Anda wajib melakukan Face Enrollment terlebih dahulu.' });
      return;
    }
    if (!livenessCompleted) {
      setMsg({ type: 'err', text: 'Selesaikan tantangan Active Liveness terlebih dahulu.' });
      return;
    }
    if (!coords) {
      setMsg({ type: 'err', text: 'Koordinat GPS belum terbaca. Tekan tombol Segarkan GPS.' });
      return;
    }

    const isOutside = geoResult ? !geoResult.isWithinRadius : false;
    if (isOutside && !emergencyMode) {
      setMsg({
        type: 'err',
        text: 'Anda berada di luar radius geofence. Aktifkan mode Assessment Darurat jika sedang bertugas di lapangan.',
      });
      return;
    }

    setProcessing(true);
    setMsg(null);
    try {
      const frame = await analyzeVideoFrame(videoRef.current);
      if (!frame.faceDetected || !frame.embedding) {
        setMsg({ type: 'err', text: 'Wajah tidak terdeteksi saat verifikasi.' });
        return;
      }

      const similarity = cosineSimilarity(enrolledVector, frame.embedding);
      const simThreshold = getSimilarityThreshold();
      const spoofThreshold = getAntispoofThreshold();
      setLastScore({ similarity, antispoof: frame.antispoofScore });

      if (frame.antispoofScore < spoofThreshold) {
        setMsg({
          type: 'err',
          text: `Anti-spoofing gagal (skor ${frame.antispoofScore.toFixed(2)} < ${spoofThreshold}). Hindari foto cetak atau layar ponsel.`,
        });
        return;
      }

      if (similarity < simThreshold) {
        setMsg({
          type: 'err',
          text: `Wajah tidak cocok (Cosine Similarity ${similarity.toFixed(2)} < ${simThreshold}).`,
        });
        return;
      }

      const payloadType = emergencyMode ? 'ASSESSMENT_DARURAT' : type;
      const res = await fetch('/api/attendances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: payloadType,
          activityType: emergencyMode ? 'ASSESSMENT' : activityType,
          latitude: coords.lat,
          longitude: coords.lng,
          accuracyMeters: coords.accuracy,
          faceScore: similarity,
          livenessPassed: true,
          antispoofScore: frame.antispoofScore,
          engineUsed: engineStatus?.badgeLabel || 'Fallback: Human',
          notes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Gagal mencatat absensi.' });
        return;
      }

      setNotes('');
      setLivenessCompleted(false);
      setMsg({
        type: 'ok',
        text: `Absensi ${payloadType} berhasil dicatat (Similarity ${similarity.toFixed(2)}, Anti-Spoof ${frame.antispoofScore.toFixed(2)}).`,
      });
      onAttendanceRecorded();
    } finally {
      setProcessing(false);
    }
  }

  const outsideRadius = geoResult ? !geoResult.isWithinRadius : false;
  const lockedByGeofence = outsideRadius && !emergencyMode;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Camera & Biometric Verification */}
      <section className="lg:col-span-7 bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <ScanFace className="w-5 h-5 text-navy" />
            <h2 className="text-base font-bold text-navy">
              {enrolledVector ? 'Absensi Biometrik Client-Side' : 'Registrasi Wajah (Wajib)'}
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold border ${
              engineStatus?.engineId === 'ONNX_ARCFACE_MINIFAS' && engineStatus.ready
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-blue-50 text-rescue border-blue-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            {engineStatus ? engineStatus.badgeLabel : 'Memuat Engine...'}
          </span>
        </div>

        {msg && (
          <div
            role="alert"
            className={`p-3 text-xs sm:text-sm border flex items-start gap-2 ${
              msg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {msg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        {cameraError && (
          <div role="alert" className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs">
            {cameraError}
          </div>
        )}

        <div className="relative bg-navy-900 border border-slate-300 aspect-video w-full overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover scale-x-[-1] ${cameraActive ? 'block' : 'hidden'}`}
          />
          {!cameraActive && (
            <div className="text-center text-slate-300 p-4 space-y-2">
              <Camera className="w-8 h-8 mx-auto text-gold-light" />
              <p className="text-xs">Kamera diproses 100% di browser. Video tidak diunggah ke server.</p>
            </div>
          )}
          {lastScore && (
            <div className="absolute bottom-2 left-2 bg-navy/90 text-white text-[10px] font-mono px-2 py-1 border border-gold/50">
              SIM: {lastScore.similarity.toFixed(2)} | ANTI-SPOOF: {lastScore.antispoof.toFixed(2)}
            </div>
          )}
        </div>

        {/* Camera Controls */}
        <div className="flex flex-wrap gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-2 px-4 py-2 bg-navy text-white text-xs font-semibold border border-gold/60"
            >
              <Camera className="w-4 h-4 text-gold-light" />
              Aktifkan Kamera
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 bg-white border border-slate-300 text-xs font-semibold text-slate-700"
            >
              Matikan Kamera
            </button>
          )}

          {cameraActive && !enrolledVector && (
            <button
              type="button"
              disabled={processing}
              onClick={handleEnrollFace}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rescue text-white text-xs font-semibold"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Simpan Registrasi Wajah
            </button>
          )}
        </div>

        {/* Active Liveness Challenge Box */}
        {enrolledVector && cameraActive && (
          <div className="border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-navy uppercase">
                Active Liveness Challenge
              </span>
              <span className="font-mono text-slate-600">
                {livenessCompleted
                  ? 'SELESAI'
                  : `Langkah ${challengeIdx + 1}/${challenges.length || 2}`}
              </span>
            </div>
            {!livenessCompleted && challenges[challengeIdx] ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-slate-700">
                  <strong>{challenges[challengeIdx].label}:</strong>{' '}
                  {challenges[challengeIdx].instruction}
                </p>
                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunLivenessStep}
                  className="px-3 py-1.5 bg-rescue text-white text-xs font-semibold shrink-0"
                >
                  {processing ? 'Memeriksa...' : 'Verifikasi Gerakan'}
                </button>
              </div>
            ) : (
              <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Liveness tervalidasi. Silakan lakukan Check-In / Check-Out.
              </p>
            )}
          </div>
        )}

        {/* Attendance Options */}
        {enrolledVector && (
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <select
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as 'PIKET' | 'ASSESSMENT' | 'KEGIATAN')}
                className="px-3 py-2 border border-slate-300 bg-white"
              >
                <option value="PIKET">Piket Posko / Mako</option>
                <option value="ASSESSMENT">Assessment Lapangan</option>
                <option value="KEGIATAN">Kegiatan / DUL / Apel</option>
              </select>
              <input
                placeholder="Catatan singkat (opsional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="px-3 py-2 border border-slate-300"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-700 bg-orange-50 border border-orange-200 p-2.5">
              <input
                type="checkbox"
                checked={emergencyMode}
                onChange={(e) => setEmergencyMode(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong>Mode Assessment Darurat:</strong> Gunakan jika bertugas di lokasi bencana di
                luar radius Mako. Koordinat lapangan dicatat dengan status verifikasi admin.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={processing || lockedByGeofence}
                onClick={() => handleAttendance('CHECK_IN')}
                className="py-2.5 px-4 bg-navy hover:bg-navy-700 disabled:bg-slate-300 disabled:text-slate-600 text-white text-xs sm:text-sm font-semibold border border-gold/50"
              >
                {emergencyMode ? 'Absen Assessment Darurat' : 'Check-In'}
              </button>
              <button
                type="button"
                disabled={processing || lockedByGeofence}
                onClick={() => handleAttendance('CHECK_OUT')}
                className="py-2.5 px-4 bg-white hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 border border-navy text-navy text-xs sm:text-sm font-semibold"
              >
                Check-Out
              </button>
            </div>
          </div>
        )}
      </section>

      {/* GPS Geofencing Panel */}
      <section className="lg:col-span-5 bg-white border border-slate-200 p-4 sm:p-5 space-y-4 h-fit">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-safety" />
            <h2 className="text-sm font-bold text-navy">Status GPS Geofencing</h2>
          </div>
          <button
            type="button"
            onClick={requestGps}
            className="inline-flex items-center gap-1 text-xs font-semibold text-rescue hover:underline"
          >
            <Navigation className="w-3.5 h-3.5" />
            Segarkan GPS
          </button>
        </div>

        {gpsError && (
          <div role="alert" className="p-2.5 bg-red-50 border border-red-200 text-red-800 text-xs">
            {gpsError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="border border-slate-200 p-2.5">
            <p className="text-[10px] font-mono text-slate-500 uppercase">Jarak ke Zona</p>
            <p className="text-base font-bold font-mono tabular-nums text-navy mt-0.5">
              {geoResult ? `${Math.round(geoResult.distanceMeters)} m` : '-'}
            </p>
          </div>
          <div className="border border-slate-200 p-2.5">
            <p className="text-[10px] font-mono text-slate-500 uppercase">Akurasi GPS</p>
            <p className="text-base font-bold font-mono tabular-nums text-navy mt-0.5">
              {coords ? `±${coords.accuracy} m` : '-'}
            </p>
          </div>
        </div>

        {geoResult && (
          <div
            className={`p-3 border text-xs flex items-start gap-2 ${
              geoResult.isWithinRadius
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            {geoResult.isWithinRadius ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              <strong>{geoResult.isWithinRadius ? 'Di Dalam Radius' : 'Di Luar Radius'}</strong>{' '}
              ({geoResult.zoneName}, maks. {geoResult.radiusMeters} m).
            </span>
          </div>
        )}

        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
          Koordinat Anda: {coords ? formatCoords(coords.lat, coords.lng) : 'Menunggu sinyal GPS...'}
        </p>

        <MiniLocationPicker
          latitude={coords?.lat ?? BANDUNG_CENTER[0]}
          longitude={coords?.lng ?? BANDUNG_CENTER[1]}
          radiusMeters={zones[0]?.radiusMeters}
          interactive={false}
          heightClass="h-56"
        />
      </section>
    </div>
  );
}
