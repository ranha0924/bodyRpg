import { describe, expect, it } from 'vitest';
import { CombatStateMachine } from '../src/game/combat/stateMachine';
import { boss1 } from '../src/game/combat/bosses';
import type { CombatEvent } from '../src/game/combat/types';

/** rng=0 → idle 900ms 고정, 항상 첫 공격(내려찍기, BLOCK, telegraph 1000/window 550/damage 16) */
const mk = () => new CombatStateMachine(boss1, { rng: () => 0 });
const types = (evs: CombatEvent[]) => evs.map((e) => e.type);

describe('전투 상태머신 — 텔레그래프→응답 윈도우 (헤드리스)', () => {
  it('idle → telegraph → window로 시간 경과에 따라 전이한다', () => {
    const sm = mk();
    expect(sm.phase).toBe('idle');
    expect(types(sm.update(900))).toContain('TELEGRAPH_START');
    expect(sm.phase).toBe('telegraph');
    expect(types(sm.update(1000))).toContain('WINDOW_START');
    expect(sm.phase).toBe('window');
  });

  it('한 번의 update가 여러 페이즈 경계를 넘어도 이벤트를 모두 발행한다', () => {
    const sm = mk();
    const evs = sm.update(900 + 1000 + 550); // idle+telegraph+window 전부 소진
    expect(types(evs)).toEqual(['TELEGRAPH_START', 'WINDOW_START', 'ATTACK_HIT']);
    expect(sm.playerHp).toBe(84); // 100 - 16
  });

  it('윈도우에서 올바른 반격 → OPENING, SWING이 보스에 유효 타격', () => {
    const sm = mk();
    sm.update(900);
    sm.update(1000);
    const evs = sm.input('BLOCK');
    expect(types(evs)).toEqual(['COUNTER_SUCCESS', 'OPENING_START']);
    expect(sm.phase).toBe('opening');
    const hit = sm.input('SWING');
    expect(types(hit)).toEqual(['PLAYER_SWING_HIT']);
    expect(sm.bossHp).toBe(boss1.hp - boss1.swingDamage);
    expect(types(sm.update(boss1.openingMs))).toContain('OPENING_END');
    expect(sm.phase).toBe('idle');
  });

  it('잘못된 반격(정답 BLOCK인데 DODGE)은 무효 → 만료 시 피격', () => {
    const sm = mk();
    sm.update(900);
    sm.update(1000);
    expect(sm.input('DODGE')).toHaveLength(0); // 정답은 BLOCK
    const evs = sm.update(550);
    expect(types(evs)).toContain('ATTACK_HIT');
  });

  it('OPENING 외 SWING은 무효(막힘), 윈도우 밖 반격도 무효', () => {
    const sm = mk();
    expect(types(sm.input('SWING'))).toEqual(['PLAYER_SWING_BLOCKED']);
    expect(sm.bossHp).toBe(boss1.hp);
    expect(sm.input('BLOCK')).toHaveLength(0); // idle 중
  });

  it('포션: 회복/최대치 상한/소진', () => {
    const sm = mk();
    sm.update(900 + 1000 + 550); // 피격 → 84
    let evs = sm.input('POTION');
    expect(types(evs)).toEqual(['POTION_USED']);
    expect(sm.playerHp).toBe(100); // 84+30은 100 상한
    expect(sm.potions).toBe(2);
    sm.input('POTION');
    sm.input('POTION');
    evs = sm.input('POTION');
    expect(types(evs)).toEqual(['POTION_EMPTY']);
  });

  it('무응답이 반복되면 패배한다', () => {
    const sm = mk();
    const all: CombatEvent[] = [];
    for (let i = 0; i < 60 && sm.phase !== 'defeat'; i++) all.push(...sm.update(3000));
    expect(sm.phase).toBe('defeat');
    expect(types(all)).toContain('PLAYER_DEFEATED');
    // 패배 후에는 아무 일도 일어나지 않는다
    expect(sm.update(5000)).toHaveLength(0);
    expect(sm.input('SWING')).toHaveLength(0);
  });

  it('반격→스윙 루프를 반복하면 승리한다', () => {
    const sm = mk();
    const all: CombatEvent[] = [];
    for (let i = 0; i < 20 && sm.phase !== 'victory'; i++) {
      all.push(...sm.update(900)); // idle
      all.push(...sm.update(1000)); // telegraph
      all.push(...sm.input('BLOCK'));
      all.push(...sm.input('SWING'));
      all.push(...sm.update(boss1.openingMs));
    }
    expect(sm.phase).toBe('victory');
    expect(types(all)).toContain('BOSS_DEFEATED');
    expect(sm.bossHp).toBe(0);
    expect(sm.playerHp).toBe(100); // 노히트
  });
});
