/**
 * 합성 랜드마크 fixture 생성기 (30fps).
 * 실제 녹화 시퀀스로 교체할 때도 같은 포맷 유지: { fps, frames: [33개 {x,y}][] }
 * 기준 자세: 어깨 (0.6, 0.5)/(0.4, 0.5) — 어깨폭 0.2, 입 (0.5, 0.42), 손목 (0.66/0.34, 0.75)
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../tests/fixtures/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const FPS = 30;

function baseLm() {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 }));
  lm[9] = { x: 0.48, y: 0.42 };  // mouth L
  lm[10] = { x: 0.52, y: 0.42 }; // mouth R
  lm[11] = { x: 0.6, y: 0.5 };   // shoulder L
  lm[12] = { x: 0.4, y: 0.5 };   // shoulder R
  lm[15] = { x: 0.66, y: 0.75 }; // wrist L
  lm[16] = { x: 0.34, y: 0.75 }; // wrist R
  return lm;
}

function seq(n, fn) {
  const frames = [];
  for (let i = 0; i < n; i++) {
    const lm = baseLm();
    fn(lm, i);
    frames.push(lm);
  }
  return { fps: FPS, frames };
}

function write(name, data) {
  writeFileSync(new URL(name, OUT), JSON.stringify(data));
  console.log('fixture:', name, data.frames.length + ' frames');
}

/** 몸통 전체(어깨/입/손목/전 랜드마크)를 x로 이동 */
function shiftBody(lm, dx) {
  for (const p of lm) p.x += dx;
}

// ── 정지 상태
write('idle.json', seq(20, () => {}));

// ── SWING: 오른손목 프레임당 (0.06, -0.02) 이동 → 정규화 속도 ≈ 9.5 어깨폭/초 (임계 3.5)
write('swing_valid.json', seq(16, (lm, i) => {
  const k = Math.min(i, 10);
  lm[16] = { x: 0.34 + 0.06 * k, y: 0.75 - 0.02 * k };
}));

// ── SWING 실패: 프레임당 0.01 → 1.5 어깨폭/초
write('swing_slow.json', seq(16, (lm, i) => {
  lm[16] = { x: 0.34 + 0.01 * i, y: 0.75 };
}));

// ── SWING 연속(쿨다운 검증): 지그재그, 매 프레임 |dx|=0.06 → 9 어깨폭/초 유지
const ZIG = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
write('swing_continuous.json', seq(40, (lm, i) => {
  lm[16] = { x: 0.34 + 0.06 * ZIG[i % 10], y: 0.75 };
}));

// ── BLOCK: 3프레임 대기 → 17프레임 X자 교차(가슴 높이) → 5프레임 해제
write('block_hold.json', seq(25, (lm, i) => {
  if (i >= 3 && i < 20) {
    lm[15] = { x: 0.44, y: 0.46 }; // 왼손목이 오른쪽 어깨 방향으로
    lm[16] = { x: 0.56, y: 0.46 }; // 오른손목이 왼쪽 어깨 방향으로
  }
}));

// ── BLOCK 우선순위: 처음부터 교차 자세 + 손목 y 급진동(스윙 속도급) → SWING이 아니라 BLOCK
write('block_jitter.json', seq(25, (lm, i) => {
  const j = i % 2 ? 0.03 : -0.03;
  lm[15] = { x: 0.44, y: 0.46 + j };
  lm[16] = { x: 0.56, y: 0.46 - j };
}));

// ── POTION: 5프레임 대기 → 35프레임 오른손목이 입 (0.8초 유지 시 발동)
write('potion_hold.json', seq(40, (lm, i) => {
  if (i >= 5) lm[16] = { x: 0.5, y: 0.42 };
}));

// ── POTION 실패: 0.5초만 유지
write('potion_short.json', seq(20, (lm, i) => {
  if (i >= 5) lm[16] = { x: 0.5, y: 0.42 };
}));

// ── DODGE: 5프레임 대기 → 몸통 전체 x 이동 (프레임당 0.015, 최대 0.08 = 0.4 어깨폭 사이드스텝)
write('dodge_right.json', seq(20, (lm, i) => {
  if (i >= 5) shiftBody(lm, Math.min(0.015 * (i - 4), 0.08));
}));

// ── 우선순위 DODGE > SWING: 몸통 이동 + 동시에 오른손목 상대 이동(스윙 속도급)
write('dodge_swing_priority.json', seq(16, (lm, i) => {
  if (i >= 5) shiftBody(lm, Math.min(0.03 * (i - 4), 0.09));
  const rel = Math.max(-0.3, -0.06 * Math.max(0, i - 4));
  lm[16].x += rel;
}));
