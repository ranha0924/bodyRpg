import Phaser from 'phaser';

/** 승/패 결과 씬. SPACE = 재도전, M = 타이틀. */
export class ResultScene extends Phaser.Scene {
  private victory = false;

  constructor() {
    super('Result');
  }

  init(data: { victory?: boolean }): void {
    this.victory = !!data.victory;
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;

    this.add
      .text(W / 2, H * 0.35, this.victory ? 'VICTORY' : 'YOU DIED', {
        fontFamily: 'monospace',
        fontSize: '72px',
        color: this.victory ? '#ffd75e' : '#c0392b',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(
        W / 2,
        H * 0.5,
        this.victory ? '성문지기 골렘 격파! (보스2/3는 M2에서)' : '골렘의 공격에 쓰러졌다...',
        { fontFamily: 'monospace', fontSize: '20px', color: '#cccccc' },
      )
      .setOrigin(0.5);

    this.add
      .text(W / 2, H * 0.72, 'SPACE : 재도전     M : 타이틀', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.input.keyboard!.on('keydown-SPACE', () => this.scene.start('Battle'));
    this.input.keyboard!.on('keydown-M', () => this.scene.start('Boot'));
  }
}
