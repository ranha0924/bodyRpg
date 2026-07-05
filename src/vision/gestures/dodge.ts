import type { NormFrame } from '../types';
import type { GestureThresholds } from '../../config/gestureThresholds';

export interface DodgeHit {
  dir: -1 | 1;
  confidence: number;
}

/**
 * DODGE: dodgeWindowMs 내 어깨 중심(11/12)의 x 이동량 > dodgeDistance (어깨폭 단위).
 * 순수 함수 — frames는 시간순 정렬 가정.
 */
export function detectDodge(frames: readonly NormFrame[], cfg: GestureThresholds): DodgeHit | null {
  if (frames.length < 2) return null;
  const last = frames[frames.length - 1];
  const t0 = last.t - cfg.dodgeWindowMs / 1000;
  let start = last;
  for (let i = frames.length - 1; i >= 0; i--) {
    if (frames[i].t < t0) break;
    start = frames[i];
  }
  const dx = last.center.x - start.center.x;
  if (Math.abs(dx) < cfg.dodgeDistance) return null;
  return {
    dir: dx > 0 ? 1 : -1,
    confidence: Math.min(1, Math.abs(dx) / (cfg.dodgeDistance * 2)),
  };
}
