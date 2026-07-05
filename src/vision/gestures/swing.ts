import type { NormFrame } from '../types';
import type { GestureThresholds } from '../../config/gestureThresholds';

export interface SwingHit {
  hand: 'left' | 'right';
  confidence: number;
}

/**
 * SWING: 손목(15/16) 정규화 속도 > swingSpeed 가 swingFrames 프레임(구간) 연속.
 * 순수 함수 — 마지막 swingFrames+1 프레임만 본다.
 */
export function detectSwing(frames: readonly NormFrame[], cfg: GestureThresholds): SwingHit | null {
  const need = cfg.swingFrames + 1;
  if (frames.length < need) return null;
  const win = frames.slice(-need);
  let best: SwingHit | null = null;

  for (const hand of ['left', 'right'] as const) {
    const key = hand === 'left' ? 'leftWrist' : 'rightWrist';
    let sum = 0;
    let ok = true;
    for (let i = 1; i < win.length; i++) {
      const dt = win[i].t - win[i - 1].t;
      if (dt <= 0) {
        ok = false;
        break;
      }
      const v = Math.hypot(win[i][key].x - win[i - 1][key].x, win[i][key].y - win[i - 1][key].y) / dt;
      if (v <= cfg.swingSpeed) {
        ok = false;
        break;
      }
      sum += v;
    }
    if (!ok) continue;
    const avg = sum / (win.length - 1);
    const confidence = Math.min(1, avg / (cfg.swingSpeed * 2));
    if (!best || confidence > best.confidence) best = { hand, confidence };
  }
  return best;
}
