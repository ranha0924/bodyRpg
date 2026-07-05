/**
 * M0 제스처 프로토타입 — 웹캠 + 스켈레톤 렌더 + 4제스처 판정 로그만 있는 단일 페이지.
 * 게임 코드와 무관. vision 레이어 + gestureBus만 사용.
 */
import { startPoseTracker } from '../vision/poseTracker';
import { gestureBus } from '../vision/gestureBus';
import { installKeyboardDebug } from '../debug/keyboardInput';
import { thresholds } from '../config/gestureThresholds';
import type { RawLandmark } from '../vision/types';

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

function draw(lm: RawLandmark[] | null): void {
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
