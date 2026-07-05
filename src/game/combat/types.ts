/**
 * 전투 코어 타입 — Phaser/vision 의존 없음 (헤드리스 테스트 대상).
 */
export type CombatInput = 'SWING' | 'BLOCK' | 'POTION' | 'DODGE';
export type CounterType = 'BLOCK' | 'DODGE';

export interface BossAttack {
  id: string;
  name: string;
  /** 공격 예고 시간 */
  telegraphMs: number;
  /** 응답 윈도우 */
  windowMs: number;
  /** 올바른 반격 제스처 */
  counter: CounterType;
  /** 응답 실패 시 플레이어 피해 */
  damage: number;
  /** 선택 가중치 */
  weight: number;
}

export interface BossDef {
  id: string;
  name: string;
  hp: number;
  attacks: BossAttack[];
  /** 반격 성공 후 약점 노출 시간 */
  openingMs: number;
  /** 약점 노출 중 SWING 피해 */
  swingDamage: number;
  idleMinMs: number;
  idleMaxMs: number;
}

export type CombatPhase = 'idle' | 'telegraph' | 'window' | 'opening' | 'victory' | 'defeat';

export type CombatEvent =
  | { type: 'TELEGRAPH_START'; attack: BossAttack }
  | { type: 'WINDOW_START'; attack: BossAttack }
  | { type: 'ATTACK_HIT'; attack: BossAttack; damage: number; playerHp: number }
  | { type: 'COUNTER_SUCCESS'; attack: BossAttack; input: CounterType }
  | { type: 'OPENING_START' }
  | { type: 'OPENING_END' }
  | { type: 'PLAYER_SWING_HIT'; damage: number; bossHp: number }
  | { type: 'PLAYER_SWING_BLOCKED' }
  | { type: 'POTION_USED'; playerHp: number; potions: number }
  | { type: 'POTION_EMPTY' }
  | { type: 'BOSS_DEFEATED' }
  | { type: 'PLAYER_DEFEATED' };
