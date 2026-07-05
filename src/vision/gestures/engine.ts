import type { NormFrame } from '../types';
import type { GestureEvent } from '../gestureBus';
import { thresholds as globalThresholds, type GestureThresholds } from '../../config/gestureThresholds';
import { detectSwing } from './swing';
import { isBlockPose } from './block';
import { isPotionPose } from './potion';
import { detectDodge } from './dodge';

/**
 * 정규화 프레임 스트림 → 제스처 이벤트.
 * 규칙: 공통 쿨다운 cooldownMs, 우선순위 BLOCK > DODGE > SWING > POTION.
 * BLOCK 유지 중에는 다른 제스처 억제(BLOCK_END 제외).
 * DOM/Phaser 의존 없음 — Vitest로 fixture 회귀 테스트.
 */
export class GestureEngine {
  private history: NormFrame[] = [];
  private lastEmitT = -Infinity;
  private blockHeld = false;
  private blockSince: number | null = null;
  private potionSince: number | null = null;
  private potionArmed = true;

  constructor(private cfg: GestureThresholds = globalThresholds) {}

  push(f: NormFrame): GestureEvent[] {
    this.history.push(f);
    while (this.history.length > 2 && this.history[0].t < f.t - 2) this.history.shift();

    const out: GestureEvent[] = [];
    const canEmit = f.t - this.lastEmitT >= this.cfg.cooldownMs / 1000;

    // --- BLOCK (유지형, 최우선) ---
    if (isBlockPose(f, this.cfg)) {
      if (this.blockSince === null) this.blockSince = f.t;
      if (!this.blockHeld && canEmit && f.t - this.blockSince >= this.cfg.blockHoldMs / 1000) {
        this.blockHeld = true;
        this.lastEmitT = f.t;
        out.push({ type: 'BLOCK_START', confidence: 1, t: f.t, source: 'pose' });
      }
    } else {
      this.blockSince = null;
      if (this.blockHeld) {
        this.blockHeld = false;
        out.push({ type: 'BLOCK_END', confidence: 1, t: f.t, source: 'pose' });
      }
    }
    if (this.blockHeld) {
      this.trackPotion(f, false);
      return out;
    }

    // --- DODGE > SWING > POTION ---
    if (canEmit && out.length === 0) {
      const dodge = detectDodge(this.history, this.cfg);
      if (dodge) {
        this.lastEmitT = f.t;
        out.push({ type: 'DODGE', confidence: dodge.confidence, t: f.t, dir: dodge.dir, source: 'pose' });
        this.trackPotion(f, false);
        return out;
      }
      const swing = detectSwing(this.history, this.cfg);
      if (swing) {
        this.lastEmitT = f.t;
        out.push({ type: 'SWING', confidence: swing.confidence, t: f.t, source: 'pose' });
        this.trackPotion(f, false);
        return out;
      }
      if (this.trackPotion(f, true)) {
        this.lastEmitT = f.t;
        out.push({ type: 'POTION', confidence: 1, t: f.t, source: 'pose' });
      }
    } else {
      this.trackPotion(f, false);
    }
    return out;
  }

  /**
   * 입가 유지 시간 추적. allowFire=true이고 potionHoldMs 충족 시 true(발동).
   * 발동 후엔 반경을 벗어나야 재장전.
   */
  private trackPotion(f: NormFrame, allowFire: boolean): boolean {
    if (isPotionPose(f, this.cfg)) {
      if (this.potionSince === null) this.potionSince = f.t;
      if (allowFire && this.potionArmed && f.t - this.potionSince >= this.cfg.potionHoldMs / 1000) {
        this.potionArmed = false;
        return true;
      }
    } else {
      this.potionSince = null;
      this.potionArmed = true;
    }
    return false;
  }
}
