import { describe, expect, it } from 'vitest';
import swingContinuous from './fixtures/swing_continuous.json';
import blockJitter from './fixtures/block_jitter.json';
import dodgeSwing from './fixtures/dodge_swing_priority.json';
import { runEngine, type Fixture } from './helpers';

describe('GestureEngine — 쿨다운/우선순위', () => {
  it('연속 스윙 동작에서도 300ms 쿨다운을 지킨다', () => {
    const events = runEngine(swingContinuous as Fixture);
    const swings = events.filter((e) => e.type === 'SWING');
    expect(swings.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < swings.length; i++) {
      expect(swings[i].t - swings[i - 1].t).toBeGreaterThanOrEqual(0.3 - 1e-9);
    }
  });

  it('BLOCK 자세 유지 중 빠른 손목 움직임은 SWING으로 오발되지 않는다 (BLOCK 우선)', () => {
    const events = runEngine(blockJitter as Fixture);
    expect(events.filter((e) => e.type === 'SWING')).toHaveLength(0);
    expect(events.filter((e) => e.type === 'BLOCK_START')).toHaveLength(1);
  });

  it('몸통 이동 + 손목 스윙 동시 발생 시 DODGE가 우선한다', () => {
    const events = runEngine(dodgeSwing as Fixture);
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].type).toBe('DODGE');
    expect(events.filter((e) => e.type === 'SWING')).toHaveLength(0);
  });
});
