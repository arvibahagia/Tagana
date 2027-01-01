'use client';

import type { BiometricEngineStatus, FaceDetectionFrameResult } from './types';
import { l2Normalize } from './types';

export const ARCFACE_MODEL_PATH = '/models/w600k_r50.onnx';
export const MINIFASNET_MODEL_PATH = '/models/minifasnet_v2.onnx';

type OrtModule = typeof import('onnxruntime-web');

interface OnnxSessions {
  ort: OrtModule;
  arcface: import('onnxruntime-web').InferenceSession;
  antispoof: import('onnxruntime-web').InferenceSession;
}

let cachedSessions: OnnxSessions | null = null;

async function checkModelAvailable(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) return false;
    const len = res.headers.get('content-length');
    // Hindari file placeholder kosong / HTML 404
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return false;
    if (len !== null && Number(len) < 1024) return false;
    return true;
  } catch {
    return false;
  }
}

export async function initOnnxEngine(): Promise<BiometricEngineStatus> {
  if (typeof window === 'undefined') {
    return {
      engineId: 'ONNX_ARCFACE_MINIFAS',
      badgeLabel: 'ONNX ArcFace + MiniFASNetV2',
      ready: false,
      reason: 'Tidak berjalan pada lingkungan browser.',
    };
  }

  const [hasArcface, hasMinifas] = await Promise.all([
    checkModelAvailable(ARCFACE_MODEL_PATH),
    checkModelAvailable(MINIFASNET_MODEL_PATH),
  ]);

  if (!hasArcface || !hasMinifas) {
    return {
      engineId: 'ONNX_ARCFACE_MINIFAS',
      badgeLabel: 'ONNX ArcFace + MiniFASNetV2',
      ready: false,
      reason: 'Bobot model .onnx belum tersedia di /public/models/. Mengalihkan otomatis ke fallback Human.',
    };
  }

  try {
    const ort = await import('onnxruntime-web');
    const providers = ['webgl', 'wasm'];

    const [arcface, antispoof] = await Promise.all([
      ort.InferenceSession.create(ARCFACE_MODEL_PATH, { executionProviders: providers }),
      ort.InferenceSession.create(MINIFASNET_MODEL_PATH, { executionProviders: providers }),
    ]);

    cachedSessions = { ort, arcface, antispoof };

    return {
      engineId: 'ONNX_ARCFACE_MINIFAS',
      badgeLabel: 'ONNX ArcFace + MiniFASNetV2',
      ready: true,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal inisialisasi ONNX Runtime Web.';
    return {
      engineId: 'ONNX_ARCFACE_MINIFAS',
      badgeLabel: 'ONNX ArcFace + MiniFASNetV2',
      ready: false,
      reason: message,
    };
  }
}

function preprocessCanvasToCHW(
  video: HTMLVideoElement,
  size: number,
  mean: [number, number, number],
  std: [number, number, number]
): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new Float32Array(3 * size * size);
  }

  // Crop square tengah frame video untuk input ArcFace/MiniFASNetV2
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const side = Math.min(vw, vh);
  const sx = (vw - side) / 2;
  const sy = (vh - side) / 2;

  ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const hw = size * size;
  const tensor = new Float32Array(3 * hw);
  for (let i = 0; i < hw; i += 1) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    tensor[i] = (r - mean[0]) / std[0];
    tensor[hw + i] = (g - mean[1]) / std[1];
    tensor[2 * hw + i] = (b - mean[2]) / std[2];
  }
  return tensor;
}

function softmax2(a: number, b: number): number {
  const maxVal = Math.max(a, b);
  const ea = Math.exp(a - maxVal);
  const eb = Math.exp(b - maxVal);
  return eb / (ea + eb);
}

/**
 * Ekstraksi embedding ArcFace (512-d) dan skor anti-spoofing MiniFASNetV2 (0–1).
 */
export async function runOnnxFrame(
  video: HTMLVideoElement
): Promise<FaceDetectionFrameResult> {
  if (!cachedSessions) {
    return {
      faceDetected: false,
      antispoofScore: 0,
      blinkDetected: false,
      yawAngle: 0,
      confidence: 0,
      engineId: 'ONNX_ARCFACE_MINIFAS',
      message: 'Sesi ONNX belum diinisialisasi.',
    };
  }

  try {
    const { ort, arcface, antispoof } = cachedSessions;

    // 1. ArcFace w600k_r50 (112x112, normalisasi [-1, 1])
    const arcInputData = preprocessCanvasToCHW(video, 112, [127.5, 127.5, 127.5], [127.5, 127.5, 127.5]);
    const arcTensor = new ort.Tensor('float32', arcInputData, [1, 3, 112, 112]);
    const arcInputName = arcface.inputNames[0];
    const arcOut = await arcface.run({ [arcInputName]: arcTensor });
    const rawEmbedding = Array.from(arcOut[arcface.outputNames[0]].data as Float32Array);
    const embedding = l2Normalize(rawEmbedding);

    // 2. MiniFASNetV2 (80x80, input range 0..255)
    const fasInputData = preprocessCanvasToCHW(video, 80, [0, 0, 0], [1, 1, 1]);
    const fasTensor = new ort.Tensor('float32', fasInputData, [1, 3, 80, 80]);
    const fasInputName = antispoof.inputNames[0];
    const fasOut = await antispoof.run({ [fasInputName]: fasTensor });
    const fasData = Array.from(fasOut[antispoof.outputNames[0]].data as Float32Array);
    const antispoofScore = fasData.length >= 2 ? softmax2(fasData[0], fasData[1]) : Math.max(0, Math.min(1, fasData[0] ?? 0));

    return {
      faceDetected: embedding.length > 0,
      embedding,
      antispoofScore: Number(antispoofScore.toFixed(4)),
      blinkDetected: false,
      yawAngle: 0,
      confidence: embedding.length > 0 ? 0.92 : 0,
      engineId: 'ONNX_ARCFACE_MINIFAS',
    };
  } catch (err) {
    return {
      faceDetected: false,
      antispoofScore: 0,
      blinkDetected: false,
      yawAngle: 0,
      confidence: 0,
      engineId: 'ONNX_ARCFACE_MINIFAS',
      message: err instanceof Error ? err.message : 'Inferensi ONNX gagal.',
    };
  }
}
