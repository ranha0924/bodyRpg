import type { NormFrame } from '../types';
import type { GestureThresholds } from '../../config/gestureThresholds';
import { dist } from '../normalize';

/**
 * POTION 자세: 어느 한 손목이 입(9/10 중점) 반경 potionRadius 내.
 * 0.8초 유지 및 재장전(반경 이탈 필요)은 GestureEngine이 담당.
 */
export function isPotionPose(f: NormFrame, cfg: GestureThresholds): boolean {
  return dist(f.leftWrist, f.mouth) <= cfg.potionRadius || dist(f.rightWrist, f.mouth) <= cfg.potionRadius;
}
