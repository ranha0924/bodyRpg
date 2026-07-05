import Phaser from 'phaser';

interface PoseControl {
  isRunning(): boolean;
  start(): Promise<unknown>;
}

/** 타이틀 씬. 웹캠 연결은 선택(W) — 키보드만으로도 전체 플레이 가능. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.add
      .text(W / 2, H * 0.2, 'BODY KNIGHT', {
        fontFamily: 'monospace',
        fontSize: '64px',
        color: '#ffd75e',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5);
    this.add
      .text(W / 2, H * 0.31, '웹캠 모션 1인칭 보스 러시', { fontFamily: 'monospace', fontSize: '22px', color: '#cccccc' })
      .setOrigin(0.5);

    const lines = [
      'SWING  공격   : 손을 빠르게 휘두르기        [1]',
      'BLOCK  막기   : 양팔 X자 교차 유지           [2 홀드]',
      'POTION 회복   : 손을 입가에 0.8초            [3]',
      'DODGE  회피   : 몸을 좌/우로 이동            [4]',
    ];
    this.add
      .text(W / 2, H * 0.52, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#9fd7ff',
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    const status = this.add
      .text(W / 2, H * 0.7, 'W : 웹캠 연결 (선택) — 미연결 시 키보드로 플레이', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#888888',
      })
      .setOrigin(0.5);

    const startText = this.add
      .text(W / 2, H * 0.84, '▶ SPACE : 전투 시작', { fontFamily: 'monospace', fontSize: '28px', color: '#ffffff' })
      .setOrigin(0.5);
    this.tweens.add({ targets: startText, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });

    this.input.keyboard!.on('keydown-SPACE', () => this.scene.start('Battle'));
    this.input.keyboard!.on('keydown-W', async () => {
      const pc = this.registry.get('poseControl') as PoseControl | undefined;
      if (!pc || pc.isRunning()) return;
      status.setText('웹캠 초기화 중... (모델 다운로드에 수 초)');
      try {
        await pc.start();
        status.setColor('#7cfc00').setText('웹캠 연결됨 — 동작으로 조작하세요');
      } catch (err) {
        status.setColor('#ff6b6b').setText('웹캠 연결 실패 — 키보드 모드로 진행');
        console.warn('[Boot] 웹캠 연결 실패:', err);
      }
    });
  }
}
