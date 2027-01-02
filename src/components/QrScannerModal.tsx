import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import {
  Camera,
  CheckCircle2,
  ImageUp,
  Loader2,
  QrCode,
  ScanBarcode,
  Volume2,
  VolumeX,
  X,
  AlertCircle,
} from 'lucide-react';

export interface ScanFeedback {
  code: string;
  name?: string;
  status: 'added' | 'found' | 'lookup' | 'not_found';
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (code: string) => void;
  title?: string;
  mode?: 'patrol' | 'product';
  continuous?: boolean;
  cartSummary?: string;
  lastScanFeedback?: ScanFeedback | null;
}

const PRODUCT_BARCODE_FORMATS = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'codabar',
];

function extractScanCode(raw: string, mode: 'patrol' | 'product'): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (mode === 'patrol') {
    const match = clean.match(/PTR-[A-Z0-9]+-\d+/i);
    if (match) return match[0].toUpperCase();
    return clean.toUpperCase();
  }
  return clean;
}

function playCashierBeep(ok: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'square';
    osc.frequency.setValueAtTime(ok ? 1050 : 280, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (ok ? 0.11 : 0.22));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.12 : 0.23));
    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 300);
  } catch {
    // ignore audio errors on restricted devices
  }
}

function createZxingReader(mode: 'patrol' | 'product'): BrowserMultiFormatReader {
  const hints = new Map();
  hints.set(
    DecodeHintType.POSSIBLE_FORMATS,
    mode === 'product'
      ? [
          BarcodeFormat.QR_CODE,
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,
          BarcodeFormat.CODE_39,
          BarcodeFormat.ITF,
          BarcodeFormat.CODABAR,
        ]
      : [BarcodeFormat.QR_CODE]
  );
  hints.set(DecodeHintType.TRY_HARDER, true);
  return new BrowserMultiFormatReader(hints);
}

export default function QrScannerModal({
  open,
  onClose,
  onScan,
  title = 'Scan Kamera QR Titik Patroli',
  mode = 'patrol',
  continuous = false,
  cartSummary = '',
  lastScanFeedback = null,
}: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handledRef = useRef(false);
  const lastScannedRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });
  const zxingReaderRef = useRef<BrowserMultiFormatReader | null>(null);

  const [camError, setCamError] = useState('');
  const [camActive, setCamActive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [flashOk, setFlashOk] = useState(false);
  const [decoderLabel, setDecoderLabel] = useState('');

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamActive(false);
  }, []);

  const emitScan = useCallback(
    (rawValue: string) => {
      const code = extractScanCode(rawValue, mode);
      if (!code) return;

      const now = Date.now();
      if (continuous) {
        if (lastScannedRef.current.code === code && now - lastScannedRef.current.ts < 1500) {
          return;
        }
        lastScannedRef.current = { code, ts: now };
        if (soundEnabledRef.current) playCashierBeep(true);
        if (navigator.vibrate) {
          try {
            navigator.vibrate(70);
          } catch {
            // ignore
          }
        }
        setFlashOk(true);
        setTimeout(() => setFlashOk(false), 320);
        onScan(code);
        return;
      }

      if (handledRef.current) return;
      handledRef.current = true;
      stopCamera();
      if (soundEnabledRef.current) playCashierBeep(true);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(100);
        } catch {
          // ignore
        }
      }
      onScan(code);
      onClose();
    },
    [continuous, mode, onClose, onScan, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    handledRef.current = false;
    lastScannedRef.current = { code: '', ts: 0 };
    setCamError('');

    let cancelled = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError(
          'Browser tidak mendukung akses kamera langsung (atau belum memakai HTTPS). Gunakan tombol "Foto Barcode/QR" di bawah atau ketik kode produk.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => null);
        }
        setCamActive(true);

        const WinWithBarcode = window as unknown as {
          BarcodeDetector?: {
            new (opts: { formats: string[] }): {
              detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
            };
            getSupportedFormats?: () => Promise<string[]>;
          };
        };

        let nativeDetector: {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
        } | null = null;

        if (WinWithBarcode.BarcodeDetector) {
          try {
            const supported = WinWithBarcode.BarcodeDetector.getSupportedFormats
              ? await WinWithBarcode.BarcodeDetector.getSupportedFormats()
              : ['qr_code'];
            const wanted = mode === 'product' ? PRODUCT_BARCODE_FORMATS : ['qr_code'];
            const usable = wanted.filter((f) => supported.includes(f));
            if (usable.length > 0) {
              nativeDetector = new WinWithBarcode.BarcodeDetector({ formats: usable });
            }
          } catch {
            nativeDetector = null;
          }
        }

        if (!zxingReaderRef.current) {
          zxingReaderRef.current = createZxingReader(mode);
        }
        const zxingReader = zxingReaderRef.current;

        setDecoderLabel(
          nativeDetector
            ? mode === 'product'
              ? 'Barcode 1D + QR (Native + ZXing)'
              : 'QR Scanner'
            : mode === 'product'
              ? 'Barcode 1D + QR (ZXing)'
              : 'QR Scanner (jsQR)'
        );

        let lastTick = 0;
        let tickCount = 0;
        const scanLoop = async (ts: number) => {
          if (cancelled || (!continuous && handledRef.current)) return;
          if (ts - lastTick >= 150 && videoRef.current && videoRef.current.readyState >= 2) {
            lastTick = ts;
            tickCount += 1;
            const v = videoRef.current;

            if (nativeDetector) {
              try {
                const hits = await nativeDetector.detect(v);
                if (hits.length > 0 && hits[0].rawValue) {
                  emitScan(hits[0].rawValue);
                  if (!continuous) return;
                }
              } catch {
                // fall through to software decoders
              }
            }

            // Fallback software decoding (supports 1D barcodes & QR on every browser)
            const runSoftware = !nativeDetector || tickCount % 2 === 0;
            const canvas = canvasRef.current;
            if (runSoftware && canvas && v.videoWidth > 0 && v.videoHeight > 0) {
              const targetW = Math.min(mode === 'product' ? 720 : 480, v.videoWidth);
              const scale = targetW / v.videoWidth;
              const targetH = Math.round(v.videoHeight * scale);
              canvas.width = targetW;
              canvas.height = targetH;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, targetW, targetH);

                let decoded = '';
                if (mode === 'product') {
                  try {
                    const res = zxingReader.decodeFromCanvas(canvas);
                    decoded = res?.getText?.() || '';
                  } catch {
                    decoded = '';
                  }
                }
                if (!decoded) {
                  const imgData = ctx.getImageData(0, 0, targetW, targetH);
                  const hit = jsQR(imgData.data, imgData.width, imgData.height, {
                    inversionAttempts: 'dontInvert',
                  });
                  if (hit?.data) decoded = hit.data;
                }
                if (decoded) {
                  emitScan(decoded);
                  if (!continuous) return;
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame((nextTs) => {
            void scanLoop(nextTs);
          });
        };

        rafRef.current = requestAnimationFrame((nextTs) => {
          void scanLoop(nextTs);
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (/denied|permission/i.test(msg)) {
          setCamError(
            'Izin kamera ditolak. Izinkan akses kamera di browser Anda, atau gunakan tombol "Foto Barcode/QR".'
          );
        } else {
          setCamError(
            'Tidak dapat membuka kamera. Pastikan perangkat memiliki kamera & memakai HTTPS, atau gunakan "Foto Barcode/QR".'
          );
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, mode, continuous, emitScan, stopCamera]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCamError('');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas tidak tersedia');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();

      let decoded = '';

      // 1. Native BarcodeDetector (1D + QR)
      const WinWithBarcode = window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>;
        };
      };
      if (WinWithBarcode.BarcodeDetector) {
        try {
          const det = new WinWithBarcode.BarcodeDetector({
            formats: mode === 'product' ? PRODUCT_BARCODE_FORMATS : ['qr_code'],
          });
          const hits = await det.detect(canvas);
          if (hits.length > 0 && hits[0].rawValue) decoded = hits[0].rawValue;
        } catch {
          // ignore and fallback
        }
      }

      // 2. ZXing multi-format (1D + QR)
      if (!decoded && mode === 'product') {
        try {
          const reader = zxingReaderRef.current || createZxingReader(mode);
          zxingReaderRef.current = reader;
          const res = reader.decodeFromCanvas(canvas);
          if (res?.getText?.()) decoded = res.getText();
        } catch {
          // ignore and fallback
        }
      }

      // 3. jsQR fallback
      if (!decoded) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(imgData.data, imgData.width, imgData.height);
        if (hit?.data) decoded = hit.data;
      }

      if (decoded) {
        emitScan(decoded);
      } else {
        if (soundEnabledRef.current) playCashierBeep(false);
        setCamError(
          mode === 'product'
            ? 'Barcode/QR tidak terbaca di foto. Pastikan garis barcode lurus, cukup cahaya, dan tidak blur.'
            : 'QR Code tidak terbaca di foto tersebut. Pastikan foto QR jelas dan tidak blur.'
        );
      }
    } catch {
      setCamError('Gagal membaca foto. Coba foto ulang dengan cahaya cukup.');
    }
  };

  if (!open) return null;

  const isProduct = mode === 'product';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/85 p-3 sm:p-4"
    >
      <div className="w-full max-w-md space-y-3 rounded-3xl border border-white/10 bg-ink-900 p-4 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-mint-400/40 bg-mint-500/15 text-mint-300">
              {isProduct ? <ScanBarcode className="h-5 w-5" /> : <QrCode className="h-4 w-4" />}
            </span>
            <div className="min-w-0">
              <h4 className="truncate text-sm font-extrabold text-white">{title}</h4>
              {decoderLabel && (
                <p className="truncate font-mono text-[10px] text-slate-400">{decoderLabel}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="cursor-pointer rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              title={soundEnabled ? 'Matikan bunyi beep' : 'Nyalakan bunyi beep'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="cursor-pointer rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              title="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Viewfinder */}
        <div
          className={`relative flex items-center justify-center overflow-hidden rounded-2xl border bg-slate-950 transition-colors ${
            flashOk ? 'border-emerald-400 ring-2 ring-emerald-400/60' : 'border-white/15'
          } ${isProduct ? 'aspect-[4/3]' : 'aspect-square'}`}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${camActive ? 'opacity-100' : 'opacity-0'}`}
          />
          <canvas ref={canvasRef} className="hidden" />
          {camActive && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className={`relative overflow-hidden rounded-2xl border-2 shadow-[0_0_0_9999px_rgba(7,17,31,0.52)] transition-colors ${
                  flashOk ? 'border-emerald-400' : 'border-mint-400'
                } ${isProduct ? 'h-36 w-[82%] max-w-[290px]' : 'h-52 w-52'}`}
              >
                <div
                  className={`absolute inset-x-0 top-1/2 h-0.5 ${
                    flashOk
                      ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]'
                      : 'bg-mint-400'
                  }`}
                />
              </div>
            </div>
          )}
          {!camActive && !camError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-slate-300">
              <Camera className="h-7 w-7 text-mint-300" />
              <span>Menyalakan kamera belakang...</span>
            </div>
          )}
          {continuous && camActive && (
            <span className="absolute top-2.5 left-2.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
              MODE KASIR · BERUNTUN
            </span>
          )}
          {continuous && cartSummary && (
            <span className="absolute top-2.5 right-2.5 rounded-full border border-mint-400/50 bg-mint-500/90 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow">
              {cartSummary}
            </span>
          )}
        </div>

        {/* Instant POS Feedback Banner inside Scanner */}
        {lastScanFeedback && (
          <div
            className={`rounded-xl border px-3 py-2.5 text-xs ${
              lastScanFeedback.status === 'added' || lastScanFeedback.status === 'found'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                : lastScanFeedback.status === 'lookup'
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-100'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-100'
            }`}
          >
            <div className="flex items-start gap-2">
              {lastScanFeedback.status === 'lookup' ? (
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-sky-300" />
              ) : lastScanFeedback.status === 'not_found' ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold text-white">
                  {lastScanFeedback.name || lastScanFeedback.code}
                </p>
                <p className="font-mono text-[10px] text-slate-300">
                  {lastScanFeedback.code}
                  {lastScanFeedback.detail ? ` · ${lastScanFeedback.detail}` : ''}
                </p>
                {lastScanFeedback.actionLabel && lastScanFeedback.onAction && (
                  <button
                    type="button"
                    onClick={lastScanFeedback.onAction}
                    className="mt-1.5 cursor-pointer rounded-lg bg-mint-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-mint-600"
                  >
                    {lastScanFeedback.actionLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {camError && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] leading-relaxed font-semibold text-amber-100">
            {camError}
          </div>
        )}

        <p className="text-center text-[11px] text-slate-400">
          {isProduct
            ? 'Arahkan kamera ke barcode garis (EAN-13/Code-128) atau QR produk. Nama barang langsung terbaca otomatis.'
            : 'Arahkan kamera ke stiker QR di pos patroli. Kode titik akan terisi otomatis.'}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-mint-400/35 bg-mint-500/15 px-3 py-2.5 text-xs font-bold text-mint-200 hover:bg-mint-500/25"
          >
            <ImageUp className="h-3.5 w-3.5" />
            {isProduct ? 'Foto Barcode/QR' : 'Foto QR'}
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {continuous ? 'Selesai Scan' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
}
