/**
 * 제스처 임계값 — 전부 이 파일에 모은다 (CLAUDE.md 규칙).
 * 캘리브레이션(M2)이 setThresholds()로 덮어쓴다.
 * 단위: 좌표/거리 = 어깨폭, 속도 = 어깨폭/초, 시간 = ms.
 */
export interface GestureThresholds {
  /** SWING: 손목 정규화 속도 임계값 (어깨폭/초) */
  swingSpeed: number;
  /** SWING: 임계값 초과가 연속되어야 하는 프레임 수 */
  swingFrames: number;
  /** BLOCK: 손목 높이 밴드 (어깨 중심 기준 y, 아래가 +. 얼굴~가슴) */
  blockYMin: number;
  blockYMax: number;
  /** BLOCK: 자세 유지 인정 시간 */
  blockHoldMs: number;
  /** POTION: 입 반경 (어깨폭) */
  potionRadius: number;
  /** POTION: 유지 시간 */
  potionHoldMs: number;
  /** DODGE: 어깨 중심 x 이동량 (어깨폭) */
  dodgeDistance: number;
  /** DODGE: 이동량을 측정하는 윈도우 */
  dodgeWindowMs: number;
  /** 공통 쿨다운 */
  cooldownMs: number;
}

export const defaultThresholds: GestureThresholds = {
  swingSpeed: 3.5,
  swingFrames: 3,
  blockYMin: -1.0,
  blockYMax: 0.4,
  blockHoldMs: 100,
  potionRadius: 0.35,
  potionHoldMs: 800,
  dodgeDistance: 0.35,
  dodgeWindowMs: 250,
  cooldownMs: 300,
};

/** 현재 활성 임계값 */
export const thresholds: GestureThresholds = { ...defaultThresholds };

export function setThresholds(patch: Partial<GestureThresholds>): void {
  Object.assign(thresholds, patch);
}
