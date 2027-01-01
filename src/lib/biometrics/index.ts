'use client';

import { initOnnxEngine, runOnnxFrame } from './onnxEngine';
import { initHumanFallback, runHumanFrame } from './humanFallback';
import type { BiometricEngineStatus, FaceDetectionFrameResult } from './types';

export * from './types';

let activeEngine: BiometricEngineStatus | null = null;

/**
 * Menginisialisasi engine biometrik client-side dengan prioritas:
 * 1. Primary: ONNX Runtime Web (ArcFace w600k_r50 + MiniFASNetV2)
 * 2. Fallback Otomatis: @vladmandic/human
 */
export async function initializeBiometricEngine(): Promise<BiometricEngineStatus> {
  if (activeEngine?.ready) return activeEngine;

  const onnxStatus = await initOnnxEngine();
  if (onnxStatus.ready) {
    activeEngine = onnxStatus;
    return activeEngine;
  }

  const fallbackStatus = await initHumanFallback();
  activeEngine = {
    ...fallbackStatus,
    reason: onnxStatus.reason || fallbackStatus.reason,
  };
  return activeEngine;
}

export async function analyzeVideoFrame(
  video: HTMLVideoElement
): Promise<FaceDetectionFrameResult> {
  if (!activeEngine?.ready) {
    await initializeBiometricEngine();
  }

  if (activeEngine?.engineId === 'ONNX_ARCFACE_MINIFAS' && activeEngine.ready) {
    const onnxRes = await runOnnxFrame(video);
    // Gunakan Human fallback untuk sinyal pose/blink jika aktif
    return onnxRes;
  }

  return runHumanFrame(video);
}
