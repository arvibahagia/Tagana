'use client';

import type { BiometricEngineStatus, FaceDetectionFrameResult } from './types';
import { l2Normalize } from './types';

let humanInstance: any = null;
let initPromise: Promise<BiometricEngineStatus> | null = null;

export async function initHumanFallback(): Promise<BiometricEngineStatus> {
  if (typeof window === 'undefined') {
    return {
      engineId: 'HUMAN_FALLBACK',
      badgeLabel: 'Fallback: Human',
      ready: false,
      reason: 'Tidak berjalan pada lingkungan browser.',
    };
  }

  if (humanInstance) {
    return {
      engineId: 'HUMAN_FALLBACK',
      badgeLabel: 'Fallback: Human',
      ready: true,
    };
  }

  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const mod = await import('@vladmandic/human');
      const HumanCtor = mod.default || mod.Human;
      const human = new HumanCtor({
        backend: 'webgl',
        modelBasePath: 'https://cdn.jsdelivr.net/npm/@vladmandic/human/models/',
        cacheSensitivity: 0.25,
        filter: { enabled: true, equalization: false },
        face: {
          enabled: true,
          detector: { rotation: true, maxDetected: 1 },
          mesh: { enabled: true },
          description: { enabled: true },
          iris: { enabled: true },
          antispoof: { enabled: true },
          liveness: { enabled: true },
          emotion: { enabled: false },
        },
        body: { enabled: false },
        hand: { enabled: false },
        object: { enabled: false },
        gesture: { enabled: true },
      });

      await human.load();
      humanInstance = human;

      return {
        engineId: 'HUMAN_FALLBACK',
        badgeLabel: 'Fallback: Human',
        ready: true,
      };
    } catch (err) {
      initPromise = null;
      return {
        engineId: 'HUMAN_FALLBACK',
        badgeLabel: 'Fallback: Human',
        ready: false,
        reason:
          err instanceof Error
            ? err.message
            : 'Gagal memuat engine fallback @vladmandic/human.',
      };
    }
  })();

  return initPromise;
}

export async function runHumanFrame(
  video: HTMLVideoElement
): Promise<FaceDetectionFrameResult> {
  if (!humanInstance) {
    return {
      faceDetected: false,
      antispoofScore: 0,
      blinkDetected: false,
      yawAngle: 0,
      confidence: 0,
      engineId: 'HUMAN_FALLBACK',
      message: 'Engine fallback belum siap.',
    };
  }

  try {
    const res = await humanInstance.detect(video);
    const face = res?.face?.[0];

    if (!face) {
      return {
        faceDetected: false,
        antispoofScore: 0,
        blinkDetected: false,
        yawAngle: 0,
        confidence: 0,
        engineId: 'HUMAN_FALLBACK',
      };
    }

    const rawVec: number[] = Array.isArray(face.embedding)
      ? face.embedding
      : face.embedding
      ? Array.from(face.embedding)
      : [];

    const embedding = rawVec.length > 0 ? l2Normalize(rawVec) : undefined;
    const realScore = typeof face.real === 'number' ? face.real : 0.75;
    const liveScore = typeof face.live === 'number' ? face.live : 0.75;
    const antispoofScore = Number(((realScore + liveScore) / 2).toFixed(4));

    const gestures: Array<{ gesture?: string }> = Array.isArray(res?.gesture)
      ? res.gesture
      : [];
    const blinkDetected = gestures.some(
      (g) => typeof g.gesture === 'string' && g.gesture.toLowerCase().includes('blink')
    );

    const yawRad = face?.rotation?.angle?.yaw ?? 0;
    const yawAngle = Number(((yawRad * 180) / Math.PI).toFixed(1));

    return {
      faceDetected: true,
      embedding,
      antispoofScore,
      blinkDetected,
      yawAngle,
      confidence: Number((face.boxScore ?? face.score ?? 0.9).toFixed(3)),
      engineId: 'HUMAN_FALLBACK',
    };
  } catch (err) {
    return {
      faceDetected: false,
      antispoofScore: 0,
      blinkDetected: false,
      yawAngle: 0,
      confidence: 0,
      engineId: 'HUMAN_FALLBACK',
      message: err instanceof Error ? err.message : 'Deteksi wajah fallback gagal.',
    };
  }
}
