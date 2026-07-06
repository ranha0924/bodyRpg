/**
 * M0 제스처 프로토타입 — 웹캠 + 스켈레톤 렌더 + 4제스처 판정 로그만 있는 단일 페이지.
 * 게임 코드와 무관. vision 레이어 + gestureBus만 사용.
 */
import { startPoseTracker } from '../vision/poseTracker';
import { gestureBus } from '../vision/gestureBus';
import { installKeyboardDebug } from '../debug/keyboardInput';
import { thresholds } from '../config/gestureThresholds';
import { dist } from '../vision/normalize';
import { isBlockPose } from '../vision/gestures/block';
import type { NormFrame, RawLandmark } from '../vision/types';

installKeyboardDebug();

const startBtn = document.getElementById('start') as HTMLButtonElement;
const stage = document.getElementById('stage')!;
const canvas = document.getElementById('overlay') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const logEl = document.getElementById('log')!;
const statusEl = document.getElementById('status')!;
document.getElementById('thresholds')!.textContent = JSON.stringify(thresholds, null, 2);

const EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [24, 26],
];
const DOTS = [0, 9, 10, 11, 12, 13, 14, 15, 16];

gestureBus.on((e) => {
  const div = document.createElement('div');
  div.className = 'evt ' + e.type;
  const dir = e.dir ? (e.dir > 0 ? ' →' : ' ←') : '';
  div.textContent = `${e.t.toFixed(2)}s  ${e.type}${dir}  conf ${e.confidence.toFixed(2)}  (${e.source})`;
  logEl.prepend(div);
  while (logEl.childElementCount > 60) logEl.lastElementChild!.remove();
});

startBtn.addEventListener('click', async () => {
  startBtn.disabled = true;
  statusEl.textContent = '초기화 중... (모델 다운로드에 수 초 걸릴 수 있음)';
  try {
    const tracker = await startPoseTracker({ onFrame: draw });
    stage.prepend(tracker.video);
    statusEl.textContent = '인식 중 — 4가지 제스처를 시험해 보세요 (SWING/BLOCK/POTION/DODGE)';
  } catch (err) {
    statusEl.textContent = '카메라/모델 초기화 실패: ' + String(err);
    startBtn.disabled = false;
  }
});

// ── 실시간 지표 HUD: 임계값 대비 현재 값 — 인식 튜닝용 ──
const metricsEl = document.getElementById('metrics')!;
const buf: NormFrame[] = [];

function updateMetrics(frame: NormFrame | null): void {
  if (!frame) return;
  buf.push(frame);
  while (buf.length > 2 && buf[0].t < frame.t - 1) buf.shift();
  const prev = buf.length >= 2 ? buf[buf.length - 2] : null;
  const dt = prev ? frame.t - prev.t : 0;
  const spd = (a: keyof NormFrame & ('leftWrist' | 'rightWrist')) =>
    prev && dt > 0 ? dist(frame[a], prev[a]) / dt : 0;
  const t0 = frame.t - thresholds.dodgeWindowMs / 1000;
  let start = frame;
  for (let i = buf.length - 1; i >= 0; i--) {
    if (buf[i].t < t0) break;
    start = buf[i];
  }
  const dx = frame.center.x - start.center.x;
  const mouthD = Math.min(dist(frame.leftWrist, frame.mouth), dist(frame.rightWrist, frame.mouth));
  const bar = (v: number, thr: number) => (v >= thr ? '◆ 충족' : '');
  metricsEl.textContent = [
    `SWING  손목속도 L ${spd('leftWrist').toFixed(1)} / R ${spd('rightWrist').toFixed(1)}  (임계 ${thresholds.swingSpeed}) ${bar(Math.max(spd('leftWrist'), spd('rightWrist')), thresholds.swingSpeed)}`,
    `BLOCK  교차자세 ${isBlockPose(frame, thresholds) ? 'YES ◆' : 'no'}  (유지 ${thresholds.blockHoldMs}ms)`,
    `POTION 입-손목 거리 ${mouthD.toFixed(2)}  (반경 ${thresholds.potionRadius}, ${thresholds.potionHoldMs}ms 유지) ${mouthD <= thresholds.potionRadius ? '◆ 반경 안' : ''}`,
    `DODGE  이동량 ${Math.abs(dx).toFixed(2)}  (임계 ${thresholds.dodgeDistance} / ${thresholds.dodgeWindowMs}ms) ${bar(Math.abs(dx), thresholds.dodgeDistance)}`,
  ].join('\n');
}

function draw(lm: RawLandmark[] | null, frame: NormFrame | null): void {
  updateMetrics(frame);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!lm) return;
  ctx.strokeStyle = '#39ff88';
  ctx.lineWidth = 3;
  for (const [a, b] of EDGES) {
    if (!lm[a] || !lm[b]) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
    ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd75e';
  for (const i of DOTS) {
    if (!lm[i]) continue;
    ctx.beginPath();
    ctx.arc(lm[i].x * canvas.width, lm[i].y * canvas.height, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
