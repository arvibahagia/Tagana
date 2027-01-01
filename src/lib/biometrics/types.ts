export type BiometricEngineId = 'ONNX_ARCFACE_MINIFAS' | 'HUMAN_FALLBACK';

export type LivenessChallengeType = 'BLINK' | 'TURN_LEFT' | 'TURN_RIGHT';

export interface LivenessChallenge {
  type: LivenessChallengeType;
  label: string;
  instruction: string;
}

export interface BiometricEngineStatus {
  engineId: BiometricEngineId;
  badgeLabel: string;
  ready: boolean;
  reason?: string;
}

export interface FaceDetectionFrameResult {
  faceDetected: boolean;
  embedding?: number[];
  antispoofScore: number;
  blinkDetected: boolean;
  yawAngle: number; // negatif = toleh kiri, positif = toleh kanan (dalam derajat perkiraan)
  confidence: number;
  engineId: BiometricEngineId;
  message?: string;
}

export const LIVENESS_CHALLENGES: LivenessChallenge[] = [
  {
    type: 'BLINK',
    label: 'Kedipkan Mata',
    instruction: 'Kedipkan kedua mata secara alami di depan kamera.',
  },
  {
    type: 'TURN_LEFT',
    label: 'Toleh Kiri',
    instruction: 'Putar kepala sedikit ke arah kiri lalu kembali menghadap depan.',
  },
  {
    type: 'TURN_RIGHT',
    label: 'Toleh Kanan',
    instruction: 'Putar kepala sedikit ke arah kanan lalu kembali menghadap depan.',
  },
];

export function pickRandomLivenessChallenges(count = 2): LivenessChallenge[] {
  const pool = [...LIVENESS_CHALLENGES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function l2Normalize(vec: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm < 1e-12) return vec.map(() => 0);
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length) return 0;
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom < 1e-12) return 0;
  return Number((dot / denom).toFixed(4));
}

export function getSimilarityThreshold(): number {
  const raw = Number(process.env.NEXT_PUBLIC_BIOMETRIC_SIMILARITY_THRESHOLD);
  return Number.isFinite(raw) && raw > 0 && raw < 1 ? raw : 0.55;
}

export function getAntispoofThreshold(): number {
  const raw = Number(process.env.NEXT_PUBLIC_BIOMETRIC_ANTISPOOF_THRESHOLD);
  return Number.isFinite(raw) && raw > 0 && raw < 1 ? raw : 0.5;
}
