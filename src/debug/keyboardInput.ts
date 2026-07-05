import { gestureBus, type GestureEvent, type GestureEventType } from '../vision/gestureBus';

/**
 * 키보드 디버그 입력 — 항상 동작 (CLAUDE.md 규칙 4).
 * 1=SWING, 2=BLOCK(누르는 동안), 3=POTION, 4=DODGE(Shift=왼쪽), F1=패널 토글.
 * 웹캠 없이도 게임 전체를 플레이/테스트할 수 있게 한다.
 */
export function installKeyboardDebug(): void {
  const w = window as Window & { __bkKeyboardDebug?: boolean };
  if (w.__bkKeyboardDebug) return;
  w.__bkKeyboardDebug = true;

  const HELP = '[디버그] 1=SWING  2=BLOCK(hold)  3=POTION  4=DODGE(Shift=←)  F1=패널';
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;left:8px;bottom:8px;z-index:1000;background:rgba(0,0,0,.75);color:#8f8;' +
    'font:12px/1.6 monospace;padding:8px 10px;border-radius:6px;pointer-events:none;white-space:pre;display:none;';
  panel.textContent = HELP;
  document.body.appendChild(panel);

  let visible = false;
  const log: string[] = [];

  const emit = (type: GestureEventType, dir?: -1 | 1) => {
    const ev: GestureEvent = { type, confidence: 1, t: performance.now() / 1000, source: 'debug' };
    if (dir) ev.dir = dir;
    gestureBus.emit(ev);
    log.push(`${ev.t.toFixed(1)}s ${type}${dir ? (dir > 0 ? ' →' : ' ←') : ''}`);
    if (log.length > 6) log.shift();
    panel.textContent = HELP + '\n' + log.join('\n');
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    switch (e.code) {
      case 'Digit1':
        emit('SWING');
        break;
      case 'Digit2':
        emit('BLOCK_START');
        break;
      case 'Digit3':
        emit('POTION');
        break;
      case 'Digit4':
        emit('DODGE', e.shiftKey ? -1 : 1);
        break;
      case 'F1':
        e.preventDefault();
        visible = !visible;
        panel.style.display = visible ? 'block' : 'none';
        break;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Digit2') emit('BLOCK_END');
  });
}
