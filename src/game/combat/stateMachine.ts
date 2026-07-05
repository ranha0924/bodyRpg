import type { BossAttack, BossDef, CombatEvent, CombatInput, CombatPhase } from './types';

export interface CombatOptions {
  /** 테스트용 결정적 난수 */
  rng?: () => number;
  playerMaxHp?: number;
  potions?: number;
  potionHeal?: number;
}

/**
 * 텔레그래프 → 응답 윈도우 상태머신 (CLAUDE.md: 실시간 히트박스 금지).
 *
 *   idle --(시간)--> telegraph --(시간)--> window
 *   window + 올바른 반격  --> opening (SWING 유효) --(시간)--> idle
 *   window 만료(미응답/오응답) --> 플레이어 피격 --> idle
 *
 * Phaser 의존 없음 — update(dtMs)/input(g)이 CombatEvent[]를 반환하고
 * 렌더링/연출은 BattleScene이 이벤트를 소비해서 처리한다.
 */
export class CombatStateMachine {
  readonly def: BossDef;
  phase: CombatPhase = 'idle';
  playerMaxHp: number;
  playerHp: number;
  potions: number;
  potionHeal: number;
  bossHp: number;
  currentAttack: BossAttack | null = null;

  private rng: () => number;
  private phaseElapsed = 0;
  private phaseDuration: number;

  constructor(def: BossDef, opts: CombatOptions = {}) {
    this.def = def;
    this.rng = opts.rng ?? Math.random;
    this.playerMaxHp = opts.playerMaxHp ?? 100;
    this.playerHp = this.playerMaxHp;
    this.potions = opts.potions ?? 3;
    this.potionHeal = opts.potionHeal ?? 30;
    this.bossHp = def.hp;
    this.phaseDuration = this.idleDuration();
  }

  /** 현재 페이즈 진행률 0..1 (연출용) */
  get phaseProgress(): number {
    return this.phaseDuration > 0 ? Math.min(1, this.phaseElapsed / this.phaseDuration) : 1;
  }

  private idleDuration(): number {
    return this.def.idleMinMs + this.rng() * (this.def.idleMaxMs - this.def.idleMinMs);
  }

  private pickAttack(): BossAttack {
    const total = this.def.attacks.reduce((s, a) => s + a.weight, 0);
    let r = this.rng() * total;
    for (const a of this.def.attacks) {
      r -= a.weight;
      if (r < 0) return a;
    }
    return this.def.attacks[this.def.attacks.length - 1];
  }

  private setPhase(p: CombatPhase, durationMs: number, leftover = 0): void {
    this.phase = p;
    this.phaseDuration = durationMs;
    this.phaseElapsed = leftover;
  }

  update(dtMs: number): CombatEvent[] {
    const out: CombatEvent[] = [];
    if (this.phase === 'victory' || this.phase === 'defeat') return out;
    this.phaseElapsed += dtMs;

    while (this.phaseElapsed >= this.phaseDuration) {
      const leftover = this.phaseElapsed - this.phaseDuration;
      switch (this.phase) {
        case 'idle': {
          this.currentAttack = this.pickAttack();
          this.setPhase('telegraph', this.currentAttack.telegraphMs, leftover);
          out.push({ type: 'TELEGRAPH_START', attack: this.currentAttack });
          break;
        }
        case 'telegraph': {
          this.setPhase('window', this.currentAttack!.windowMs, leftover);
          out.push({ type: 'WINDOW_START', attack: this.currentAttack! });
          break;
        }
        case 'window': {
          const atk = this.currentAttack!;
          this.playerHp = Math.max(0, this.playerHp - atk.damage);
          out.push({ type: 'ATTACK_HIT', attack: atk, damage: atk.damage, playerHp: this.playerHp });
          this.currentAttack = null;
          if (this.playerHp <= 0) {
            this.phase = 'defeat';
            out.push({ type: 'PLAYER_DEFEATED' });
            return out;
          }
          this.setPhase('idle', this.idleDuration(), leftover);
          break;
        }
        case 'opening': {
          out.push({ type: 'OPENING_END' });
          this.setPhase('idle', this.idleDuration(), leftover);
          break;
        }
        default:
          return out;
      }
    }
    return out;
  }

  input(g: CombatInput): CombatEvent[] {
    const out: CombatEvent[] = [];
    if (this.phase === 'victory' || this.phase === 'defeat') return out;

    switch (g) {
      case 'BLOCK':
      case 'DODGE': {
        if (this.phase === 'window' && this.currentAttack?.counter === g) {
          const atk = this.currentAttack;
          this.currentAttack = null;
          out.push({ type: 'COUNTER_SUCCESS', attack: atk, input: g });
          this.setPhase('opening', this.def.openingMs);
          out.push({ type: 'OPENING_START' });
        }
        break;
      }
      case 'SWING': {
        if (this.phase === 'opening') {
          this.bossHp = Math.max(0, this.bossHp - this.def.swingDamage);
          out.push({ type: 'PLAYER_SWING_HIT', damage: this.def.swingDamage, bossHp: this.bossHp });
          if (this.bossHp <= 0) {
            this.phase = 'victory';
            out.push({ type: 'BOSS_DEFEATED' });
          }
        } else {
          out.push({ type: 'PLAYER_SWING_BLOCKED' });
        }
        break;
      }
      case 'POTION': {
        if (this.potions > 0) {
          this.potions--;
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.potionHeal);
          out.push({ type: 'POTION_USED', playerHp: this.playerHp, potions: this.potions });
        } else {
          out.push({ type: 'POTION_EMPTY' });
        }
        break;
      }
    }
    return out;
  }
}
