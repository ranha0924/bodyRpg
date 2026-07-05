/**
 * vision ↔ game 사이의 유일한 통신 채널 (CLAUDE.md 규칙 1).
 * BLOCK은 유지형이라 START/END 쌍으로 발행된다.
 */
export type GestureEventType = 'SWING' | 'BLOCK_START' | 'BLOCK_END' | 'POTION' | 'DODGE';

export interface GestureEvent {
  type: GestureEventType;
  confidence: number;
  /** 초 단위 */
  t: number;
  /** DODGE 방향 (+1 = 화면 기준 오른쪽) */
  dir?: -1 | 1;
  source: 'pose' | 'debug';
}

type Handler = (e: GestureEvent) => void;

class GestureBus {
  private handlers = new Set<Handler>();

  /** 구독. 반환값을 호출하면 해제. */
  on(h: Handler): () => void {
    this.handlers.add(h);
    return () => {
      this.handlers.delete(h);
    };
  }

  emit(e: GestureEvent): void {
    for (const h of [...this.handlers]) h(e);
  }
}

export const gestureBus = new GestureBus();
