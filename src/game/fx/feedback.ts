import Phaser from 'phaser';

/** 판정 피드백 유틸 — 플래시/셰이크/플로팅 텍스트 (M3에서 슬로모/사운드 추가) */

export function flash(scene: Phaser.Scene, color = 0xffffff, duration = 120): void {
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  scene.cameras.main.flash(duration, r, g, b);
}

export function shake(scene: Phaser.Scene, intensity = 0.012, duration = 180): void {
  scene.cameras.main.shake(duration, intensity);
}

export function floatText(scene: Phaser.Scene, x: number, y: number, msg: string, color = '#ffffff'): void {
  const t = scene.add
    .text(x, y, msg, {
      fontFamily: 'monospace',
      fontSize: '30px',
      color,
      stroke: '#000000',
      strokeThickness: 5,
    })
    .setOrigin(0.5)
    .setDepth(50);
  scene.tweens.add({
    targets: t,
    y: y - 64,
    alpha: 0,
    duration: 750,
    ease: 'Cubic.easeOut',
    onComplete: () => t.destroy(),
  });
}
