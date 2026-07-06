import type { NormFrame, Pt, RawLandmark } from './types';

/** MediaPipe Pose 랜드마크 인덱스 */
export const LM = {
  mouthL: 9,
  mouthR: 10,
  shoulderL: 11,
  shoulderR: 12,
  wristL: 15,
  wristR: 16,
} as const;

/** 원시 랜드마크 → 어깨폭 정규화 프레임. 어깨가 안 보이면 null. */
export function normalizeLandmarks(lm: RawLandmark[], t: number): NormFrame | null {
  const ls = lm[LM.shoulderL];
  const rs = lm[LM.shoulderR];
  if (!ls || !rs) return null;
  // 어깨가 화면에서 신뢰도 낮게 잡히는 프레임은 버린다 (지터로 인한 오판정 방지)
  if ((ls.visibility !== undefined && ls.visibility < 0.3) || (rs.visibility !== undefined && rs.visibility < 0.3)) {
    return null;
  }
  const width = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  if (width < 1e-3) return null;
  const cx = (ls.x + rs.x) / 2;
  const cy = (ls.y + rs.y) / 2;
  const n = (p: RawLandmark): Pt => ({ x: (p.x - cx) / width, y: (p.y - cy) / width });
  const ml = n(lm[LM.mouthL]);
  const mr = n(lm[LM.mouthR]);
  return {
    t,
    leftShoulder: n(ls),
    rightShoulder: n(rs),
    leftWrist: n(lm[LM.wristL]),
    rightWrist: n(lm[LM.wristR]),
    mouth: { x: (ml.x + mr.x) / 2, y: (ml.y + mr.y) / 2 },
    center: { x: cx / width, y: cy / width },
  };
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
