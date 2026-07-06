import { describe, expect, it } from 'vitest';
import idle from './fixtures/idle.json';
import swingValid from './fixtures/swing_valid.json';
import swingSlow from './fixtures/swing_slow.json';
import blockHold from './fixtures/block_hold.json';
import potionHold from './fixtures/potion_hold.json';
import potionShort from './fixtures/potion_short.json';
import dodgeRight from './fixtures/dodge_right.json';
import { toNormFrames, runEngine, type Fixture } from './helpers';
import { detectSwing } from '../src/vision/gestures/swing';
import { isBlockPose } from '../src/vision/gestures/block';
import { detectDodge } from '../src/vision/gestures/dodge';
import { defaultThresholds as cfg } from '../src/config/gestureThresholds';

describe('SWING 판정 (swing.ts)', () => {
  it('빠른 스윙 시퀀스에서 검출된다', () => {
    const frames = toNormFrames(swingValid as Fixture);
    let hit = null;
    for (let i = 1; i <= frames.length && !hit; i++) hit = detectSwing(frames.slice(0, i), cfg);
    expect(hit).not.toBeNull();
    expect(hit!.hand).toBe('right');
    expect(hit!.confidence).toBeGreaterThan(0.5);
  });

  it('느린 이동은 무시한다', () => {
    const frames = toNormFrames(swingSlow as Fixture);
    for (let i = 1; i <= frames.length; i++) expect(detectSwing(frames.slice(0, i), cfg)).toBeNull();
  });

  it('정지 상태는 무시한다', () => {
    const frames = toNormFrames(idle as Fixture);
    expect(detectSwing(frames, cfg)).toBeNull();
  });
});

describe('BLOCK 판정 (block.ts)', () => {
  it('X자 교차 + 가슴 높이 자세를 인식한다', () => {
    const frames = toNormFrames(blockHold as Fixture);
    expect(isBlockPose(frames[10], cfg)).toBe(true);
    expect(isBlockPose(frames[0], cfg)).toBe(false); // 대기 자세
    expect(isBlockPose(frames[frames.length - 1], cfg)).toBe(false); // 해제 후
  });

  it('엔진에서 유지형 START/END 이벤트로 발행된다', () => {
    const events = runEngine(blockHold as Fixture);
    const types = events.map((e) => e.type);
    expect(types).toEqual(['BLOCK_START', 'BLOCK_END']);
    // 유지 시간(blockHoldMs) 이후에 START
    expect(events[0].t).toBeGreaterThanOrEqual(3 / 30 + cfg.blockHoldMs / 1000 - 1e-9);
  });
});

describe('POTION 판정 (potion.ts + 유지 시간)', () => {
  it('입가에 potionHoldMs 유지 시 정확히 1회 발동한다', () => {
    const events = runEngine(potionHold as Fixture);
    const potions = events.filter((e) => e.type === 'POTION');
    expect(potions).toHaveLength(1);
    expect(potions[0].t).toBeGreaterThanOrEqual(5 / 30 + cfg.potionHoldMs / 1000 - 1e-9);
    expect(events.every((e) => e.type === 'POTION')).toBe(true); // 다른 오발 없음
  });

  it('유지 시간 미달로는 발동하지 않는다', () => {
    const events = runEngine(potionShort as Fixture);
    expect(events.filter((e) => e.type === 'POTION')).toHaveLength(0);
  });
});

describe('DODGE 판정 (dodge.ts)', () => {
  it('어깨 중심 x 이동으로 방향 포함 검출된다', () => {
    const frames = toNormFrames(dodgeRight as Fixture);
    let hit = null;
    for (let i = 2; i <= frames.length && !hit; i++) hit = detectDodge(frames.slice(0, i), cfg);
    expect(hit).not.toBeNull();
    expect(hit!.dir).toBe(1);
  });

  it('이동 후 정지하면 재발동하지 않는다 (엔진)', () => {
    const events = runEngine(dodgeRight as Fixture);
    expect(events.filter((e) => e.type === 'DODGE')).toHaveLength(1);
  });

  it('정지 상태는 무시한다', () => {
    const frames = toNormFrames(idle as Fixture);
    expect(detectDodge(frames, cfg)).toBeNull();
  });
});
