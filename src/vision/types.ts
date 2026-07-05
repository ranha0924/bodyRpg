export interface Pt {
  x: number;
  y: number;
}

/** MediaPipe PoseLandmarker가 주는 랜드마크 (이미지 정규화 좌표 0..1) */
export interface RawLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

/**
 * 어깨폭으로 정규화된 프레임 (CLAUDE.md 규칙 3 — 카메라 거리 불변성).
 * 원점 = 어깨 중심, 단위 = 어깨폭, y는 아래가 +.
 */
export interface NormFrame {
  /** 초 단위 타임스탬프 */
  t: number;
  leftShoulder: Pt;
  rightShoulder: Pt;
  leftWrist: Pt;
  rightWrist: Pt;
  /** 입(9/10) 중점 */
  mouth: Pt;
  /** 어깨 중심의 절대 위치를 어깨폭 단위로 나눈 값 — DODGE(몸통 이동) 판정용 */
  center: Pt;
}
