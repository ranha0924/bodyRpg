/**
 * 앱 엔트리 — 여기서만 vision과 game을 함께 안다.
 * game/ 내부는 vision을 import하지 않는다 (CLAUDE.md 규칙 1);
 * 웹캠 시작 함수는 registry를 통해 주입.
 */
import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';
import { BattleScene } from './game/scenes/BattleScene';
import { ResultScene } from './game/scenes/ResultScene';
import { installKeyboardDebug } from './debug/keyboardInput';
import { isPoseTrackerRunning, startPoseTracker } from './vision/poseTracker';

installKeyboardDebug();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  parent: 'app',
  backgroundColor: '#0e0b16',
  scene: [BootScene, BattleScene, ResultScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
});

game.registry.set('poseControl', {
  isRunning: () => isPoseTrackerRunning(),
  start: () => startPoseTracker(),
});
