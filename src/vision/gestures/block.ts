import type { NormFrame } from '../types';
import type { GestureThresholds } from '../../config/gestureThresholds';

/**
 * BLOCK 자세: 양 손목 x가 교차(어깨 좌우 부호 기준 반전) + 두 손목 모두 얼굴~가슴 높이 밴드.
 * 유지형 판정(START/END, 유지 시간)은 GestureEngine이 담당 — 이 함수는 단일 프레임 자세만 본다.
 */
export function isBlockPose(f: NormFrame, cfg: GestureThresholds): boolean {
  const shoulderSign = Math.sign(f.leftShoulder.x - f.rightShoulder.x);
  if (shoulderSign === 0) return false;
  const crossed = Math.sign(f.leftWrist.x - f.rightWrist.x) === -shoulderSign;
  const inBand = (y: number) => y >= cfg.blockYMin && y <= cfg.blockYMax;
  return crossed && inBand(f.leftWrist.y) && inBand(f.rightWrist.y);
}
