import type { BossDef } from './types';

/**
 * 보스 패턴은 코드가 아니라 데이터로 정의 (CLAUDE.md 규칙 5).
 * 밸런싱은 이 파일의 숫자만 수정한다. GAME_DESIGN.md §5 참조.
 */
export const boss1: BossDef = {
  id: 'gate-golem',
  name: '성문지기 골렘',
  hp: 96,
  openingMs: 1200,
  swingDamage: 12,
  idleMinMs: 900,
  idleMaxMs: 1800,
  attacks: [
    { id: 'overhead', name: '내려찍기', telegraphMs: 1000, windowMs: 550, counter: 'BLOCK', damage: 16, weight: 3 },
    { id: 'sweep', name: '휩쓸기', telegraphMs: 900, windowMs: 500, counter: 'DODGE', damage: 14, weight: 3 },
    { id: 'quake', name: '대지 강타', telegraphMs: 1300, windowMs: 650, counter: 'DODGE', damage: 20, weight: 1 },
  ],
};

/** M2에서 보스2(심연의 궁수), 보스3(몰락한 기사왕) 추가 */
export const bosses: BossDef[] = [boss1];
