import Phaser from 'phaser';
import { gestureBus, type GestureEvent } from '../../vision/gestureBus';
import { CombatStateMachine } from '../combat/stateMachine';
import { boss1 } from '../combat/bosses';
import type { BossAttack, CombatEvent, CombatInput } from '../combat/types';
import { flash, shake, floatText } from '../fx/feedback';

const HP_BAR_W = 480;
const PLAYER_BAR_W = 260;

/**
 * 전투 씬 — 1인칭 뷰를 2D 레이어 합성으로 구현:
 * 배경 → 보스 스프라이트 → 1인칭 손/무기 오버레이 → UI.
 * 게임 로직은 CombatStateMachine(헤드리스), 입력은 gestureBus 구독만.
 */
export class BattleScene extends Phaser.Scene {
  private sm!: CombatStateMachine;
  private unsub: (() => void) | null = null;
  private blockHeld = false;

  private boss!: Phaser.GameObjects.Image;
  private bossBaseScale = 1;
  private bossHpFill!: Phaser.GameObjects.Rectangle;
  private playerHpFill!: Phaser.GameObjects.Rectangle;
  private potionLabel!: Phaser.GameObjects.Text;
  private telegraph!: Phaser.GameObjects.Container;
  private telegraphLabel!: Phaser.GameObjects.Text;
  private telegraphRing!: Phaser.GameObjects.Arc;
  private openingLabel!: Phaser.GameObjects.Text;
  private sword!: Phaser.GameObjects.Image;
  private shield!: Phaser.GameObjects.Image;
  private swordHome = { x: 0, y: 0, angle: 25 };
  private bossIdleKey = 'bk-boss';
  private swordRestKey = 'bk-sword';

  constructor() {
    super('Battle');
  }

  /**
   * AI 프리렌더 에셋(public/assets/)을 우선 로드 — 없으면 절차 생성 텍스처로 폴백.
   * (비주얼 방향: 2.5D — 보스/무기는 프리렌더 스프라이트, 맵은 3D 렌더 배경)
   */
  preload(): void {
    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.info(`[Battle] 외부 에셋 없음 → 절차 생성 폴백: ${file.key}`);
    });
    this.load.image('bk-bg-img', 'assets/arena_bg.png');
    this.load.image('bk-boss-img', 'assets/boss1.png');
    this.load.image('bk-sword-img', 'assets/sword_arm.png');
    this.load.image('bk-shield-img', 'assets/shield.png');
    // 보스 포즈 세트 (있는 것만 사용 — 없으면 idle 유지 + 틴트/트윈 연출로 폴백)
    this.load.image('bk-boss-tel-block', 'assets/boss1_tel_overhead.png');
    this.load.image('bk-boss-tel-dodge', 'assets/boss1_tel_sweep.png');
    this.load.image('bk-boss-attack', 'assets/boss1_attack.png');
    this.load.image('bk-boss-stagger', 'assets/boss1_stagger.png');
    this.load.image('bk-sword-swing', 'assets/sword_swing.png');
    this.load.image('bk-potion-hand', 'assets/potion_hand.png');
  }

  /** 포즈 텍스처가 있으면 교체, 없으면 idle 유지. key=null → idle 복귀. */
  private setBossPose(key: string | null): void {
    const target = key && this.textures.exists(key) ? key : this.bossIdleKey;
    if (this.boss.texture.key === target) return;
    this.boss.setTexture(target);
    this.bossBaseScale = (this.scale.height * 0.62) / this.boss.height;
    this.boss.setScale(this.bossBaseScale);
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.sm = new CombatStateMachine(boss1);
    this.blockHeld = false;

    // 배경: 3D 렌더 이미지 우선, 없으면 절차 생성
    if (this.textures.exists('bk-bg-img')) {
      const bg = this.add.image(W / 2, H / 2, 'bk-bg-img').setDepth(0);
      const s = Math.max(W / bg.width, H / bg.height);
      bg.setScale(s);
    } else {
      this.drawArena(W, H);
    }
    this.makeTextures();

    // 보스 (프리렌더 스프라이트 우선)
    const bossKey = this.textures.exists('bk-boss-img') ? 'bk-boss-img' : 'bk-boss';
    this.bossIdleKey = bossKey;
    this.boss = this.add.image(W / 2, H * 0.44, bossKey).setDepth(5);
    this.bossBaseScale = (H * 0.62) / this.boss.height;
    this.boss.setScale(this.bossBaseScale);
    this.tweens.add({
      targets: this.boss,
      y: this.boss.y - 12,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 1인칭 오버레이
    const swordKey = this.textures.exists('bk-sword-img') ? 'bk-sword-img' : 'bk-sword';
    this.swordRestKey = swordKey;
    this.swordHome = { x: W * 0.8, y: H * 0.94, angle: swordKey === 'bk-sword' ? 25 : 0 };
    this.sword = this.add.image(this.swordHome.x, this.swordHome.y, swordKey).setAngle(this.swordHome.angle).setDepth(20);
    if (swordKey === 'bk-sword-img') {
      this.sword.setScale((H * 0.7) / this.sword.height);
      this.swordHome.x = W * 0.76;
      this.swordHome.y = H * 0.82;
      this.sword.setPosition(this.swordHome.x, this.swordHome.y);
    }
    const shieldKey = this.textures.exists('bk-shield-img') ? 'bk-shield-img' : 'bk-shield';
    this.shield = this.add.image(W / 2, H + 170, shieldKey).setDepth(21);
    if (shieldKey === 'bk-shield-img') this.shield.setScale((W * 0.42) / this.shield.width);

    this.buildUI(W, H);

    this.unsub = gestureBus.on((e) => this.onGesture(e));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsub?.();
      this.unsub = null;
    });
  }

  update(_time: number, delta: number): void {
    this.handleEvents(this.sm.update(delta));
  }

  // ─── 입력 (gestureBus만 구독 — CLAUDE.md 규칙 1) ───

  private onGesture(e: GestureEvent): void {
    if (!this.scene.isActive()) return;
    switch (e.type) {
      case 'SWING':
        this.animSwing();
        this.applyInput('SWING');
        break;
      case 'BLOCK_START':
        this.blockHeld = true;
        this.animShield(true);
        this.applyInput('BLOCK');
        break;
      case 'BLOCK_END':
        this.blockHeld = false;
        this.animShield(false);
        break;
      case 'DODGE':
        this.animDodge(e.dir ?? 1);
        this.applyInput('DODGE');
        break;
      case 'POTION':
        this.animPotion();
        this.applyInput('POTION');
        break;
    }
  }

  private applyInput(g: CombatInput): void {
    this.handleEvents(this.sm.input(g));
  }

  // ─── 전투 이벤트 → 연출 ───

  private handleEvents(evs: CombatEvent[]): void {
    const W = this.scale.width;
    const H = this.scale.height;
    for (const ev of evs) {
      switch (ev.type) {
        case 'TELEGRAPH_START':
          this.showTelegraph(ev.attack);
          this.setBossPose(ev.attack.counter === 'BLOCK' ? 'bk-boss-tel-block' : 'bk-boss-tel-dodge');
          break;
        case 'WINDOW_START':
          this.telegraphRing.setStrokeStyle(7, 0xff4444);
          // 윈도우 시작 전부터 막고 있었다면 즉시 인정
          if (this.blockHeld) this.applyInput('BLOCK');
          break;
        case 'ATTACK_HIT':
          this.hideTelegraph();
          this.setBossPose('bk-boss-attack');
          this.time.delayedCall(450, () => {
            if (this.scene.isActive() && this.sm.phase !== 'opening') this.setBossPose(null);
          });
          this.bossLunge();
          flash(this, 0xff2222, 150);
          shake(this, 0.02, 260);
          floatText(this, W / 2, H * 0.62, `-${ev.damage}`, '#ff6b6b');
          this.refreshUI();
          break;
        case 'COUNTER_SUCCESS':
          this.hideTelegraph();
          this.setBossPose(null);
          flash(this, 0xffffff, 80);
          floatText(this, W / 2, H * 0.55, ev.input === 'BLOCK' ? '막기 성공!' : '회피 성공!', '#7cfc00');
          break;
        case 'OPENING_START':
          this.setOpening(true);
          this.setBossPose('bk-boss-stagger');
          break;
        case 'OPENING_END':
          this.setOpening(false);
          this.setBossPose(null);
          break;
        case 'PLAYER_SWING_HIT':
          this.bossHit(ev.damage);
          this.refreshUI();
          break;
        case 'PLAYER_SWING_BLOCKED':
          floatText(this, W / 2, H * 0.5, '막혔다!', '#999999');
          break;
        case 'POTION_USED':
          flash(this, 0x33ff66, 110);
          floatText(this, W * 0.5, H * 0.8, `+${this.sm.potionHeal}`, '#2ecc71');
          this.refreshUI();
          break;
        case 'POTION_EMPTY':
          floatText(this, W * 0.5, H * 0.8, '포션 없음', '#999999');
          break;
        case 'BOSS_DEFEATED':
          this.time.delayedCall(600, () => this.scene.start('Result', { victory: true }));
          break;
        case 'PLAYER_DEFEATED':
          this.time.delayedCall(600, () => this.scene.start('Result', { victory: false }));
          break;
      }
    }
  }

  // ─── 텔레그래프 연출 ───

  private showTelegraph(atk: BossAttack): void {
    const hint = atk.counter === 'BLOCK' ? '⊘ 막아라! [2]' : '» 피해라! [4]';
    this.telegraphLabel.setText(`${atk.name}\n${hint}`);
    this.tweens.killTweensOf(this.telegraphRing);
    this.telegraphRing.setStrokeStyle(6, 0xffa64d).setScale(1);
    this.telegraph.setVisible(true);
    this.tweens.add({ targets: this.telegraphRing, scale: 0.3, duration: atk.telegraphMs, ease: 'Linear' });
    this.tweens.add({ targets: this.boss, scale: this.bossBaseScale * 1.07, duration: atk.telegraphMs });
  }

  private hideTelegraph(): void {
    this.tweens.killTweensOf(this.telegraphRing);
    this.telegraph.setVisible(false);
    this.tweens.add({ targets: this.boss, scale: this.bossBaseScale, duration: 150 });
  }

  // ─── 보스 연출 ───

  private bossLunge(): void {
    const y = this.boss.y;
    this.tweens.add({ targets: this.boss, y: y + 46, duration: 90, yoyo: true, ease: 'Cubic.easeIn' });
  }

  private bossHit(damage: number): void {
    this.boss.setTintFill(0xffffff);
    this.time.delayedCall(90, () => {
      if (this.sm.phase === 'opening') this.boss.setTint(0xffe08a);
      else this.boss.clearTint();
    });
    floatText(this, this.boss.x + Phaser.Math.Between(-40, 40), this.boss.y - 60, `${damage}`, '#ffd75e');
    const x = this.boss.x;
    this.tweens.add({ targets: this.boss, x: x + 14, duration: 45, yoyo: true, repeat: 1, onComplete: () => this.boss.setX(x) });
  }

  private setOpening(on: boolean): void {
    if (on) {
      this.boss.setTint(0xffe08a);
      this.openingLabel.setVisible(true);
    } else {
      this.boss.clearTint();
      this.openingLabel.setVisible(false);
    }
  }

  // ─── 1인칭 손/무기 연출 ───

  private animSwing(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.tweens.killTweensOf(this.sword);
    const { x, y, angle } = this.swordHome;
    const hasSwingFrame = this.textures.exists('bk-sword-swing');
    if (hasSwingFrame) this.sword.setTexture('bk-sword-swing');
    this.sword.setPosition(x, y).setAngle(angle);
    this.tweens.chain({
      targets: this.sword,
      tweens: [
        { x: W * 0.3, y: H * 0.52, angle: hasSwingFrame ? -30 : -85, duration: 110, ease: 'Cubic.easeIn' },
        { x, y, angle, duration: 260, delay: 60, ease: 'Cubic.easeOut' },
      ],
      onComplete: () => this.sword.setTexture(this.swordRestKey),
    });
    const slash = this.add
      .line(0, 0, W * 0.74, H * 0.86, W * 0.3, H * 0.46, 0xffffff)
      .setOrigin(0, 0)
      .setLineWidth(4)
      .setAlpha(0.9)
      .setDepth(19);
    this.tweens.add({ targets: slash, alpha: 0, duration: 220, onComplete: () => slash.destroy() });
  }

  private animShield(up: boolean): void {
    const H = this.scale.height;
    this.tweens.killTweensOf(this.shield);
    this.tweens.add({
      targets: this.shield,
      y: up ? H * 0.8 : H + 170,
      duration: 140,
      ease: 'Cubic.easeOut',
    });
  }

  private animDodge(dir: number): void {
    const cam = this.cameras.main;
    this.tweens.add({
      targets: cam,
      scrollX: 70 * dir,
      duration: 130,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => cam.setScroll(0, 0),
    });
  }

  private animPotion(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    const potionKey = this.textures.exists('bk-potion-hand') ? 'bk-potion-hand' : 'bk-potion';
    const b = this.add.image(W * 0.5, H * 1.02, potionKey).setDepth(22);
    if (potionKey === 'bk-potion-hand') b.setScale((H * 0.5) / b.height);
    this.tweens.chain({
      targets: b,
      tweens: [
        { y: H * 0.82, angle: -35, duration: 220, ease: 'Cubic.easeOut' },
        { alpha: 0, y: H * 0.78, duration: 300, delay: 200 },
      ],
    });
    this.time.delayedCall(800, () => b.destroy());
  }

  // ─── UI ───

  private buildUI(W: number, H: number): void {
    // 보스 이름 + HP
    this.add
      .text(W / 2, 34, this.sm.def.name, { fontFamily: 'monospace', fontSize: '22px', color: '#ffd75e', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(30);
    this.add.rectangle(W / 2, 62, HP_BAR_W + 4, 18, 0x000000, 0.6).setDepth(30);
    this.bossHpFill = this.add.rectangle(W / 2 - HP_BAR_W / 2, 62, HP_BAR_W, 12, 0xc84b4b).setOrigin(0, 0.5).setDepth(31);

    // 플레이어 HP + 포션
    this.add
      .text(36, H - 66, '기사', { fontFamily: 'monospace', fontSize: '16px', color: '#9fd7ff' })
      .setDepth(30);
    this.add.rectangle(36 + PLAYER_BAR_W / 2, H - 40, PLAYER_BAR_W + 4, 20, 0x000000, 0.6).setDepth(30);
    this.playerHpFill = this.add.rectangle(36, H - 40, PLAYER_BAR_W, 14, 0x3fa34d).setOrigin(0, 0.5).setDepth(31);
    this.potionLabel = this.add
      .text(36 + PLAYER_BAR_W + 20, H - 48, '', { fontFamily: 'monospace', fontSize: '18px', color: '#2ecc71' })
      .setDepth(30);

    // 텔레그래프 (공격 예고)
    this.telegraphRing = this.add.circle(0, 74, 58).setStrokeStyle(6, 0xffa64d);
    this.telegraphLabel = this.add
      .text(0, -14, '', { fontFamily: 'monospace', fontSize: '24px', color: '#ffffff', align: 'center', stroke: '#000', strokeThickness: 5 })
      .setOrigin(0.5);
    this.telegraph = this.add.container(W / 2, H * 0.16, [this.telegraphRing, this.telegraphLabel]).setDepth(32).setVisible(false);

    // 약점 노출 라벨
    this.openingLabel = this.add
      .text(W / 2, H * 0.64, '약점 노출! 휘둘러라! [1]', {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#ffe08a',
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(32)
      .setVisible(false);

    // 조작 힌트
    this.add
      .text(W - 16, H - 14, '1 스윙 · 2 막기(홀드) · 3 포션 · 4 회피 · F1 디버그', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#666666',
      })
      .setOrigin(1, 1)
      .setDepth(30);

    this.refreshUI();
  }

  private refreshUI(): void {
    this.bossHpFill.displayWidth = Math.max(0, HP_BAR_W * (this.sm.bossHp / this.sm.def.hp));
    this.playerHpFill.displayWidth = Math.max(0, PLAYER_BAR_W * (this.sm.playerHp / this.sm.playerMaxHp));
    this.potionLabel.setText(`포션 x${this.sm.potions}`);
  }

  // ─── 배경/텍스처 (에셋 없이 절차 생성) ───

  private drawArena(W: number, H: number): void {
    const g = this.add.graphics().setDepth(0);
    // 하늘 그라데이션 (밴드로 근사)
    const top = Phaser.Display.Color.ValueToColor(0x1b1430);
    const bottom = Phaser.Display.Color.ValueToColor(0x3a2244);
    const bands = 24;
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, bands, i);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
      g.fillRect(0, (H * 0.62 * i) / bands, W, H * 0.62 / bands + 1);
    }
    // 바닥
    g.fillStyle(0x241a2e);
    g.fillRect(0, H * 0.62, W, H * 0.38);
    g.fillStyle(0x2e2138);
    g.fillTriangle(0, H, W, H, W / 2, H * 0.6);
    // 기둥 실루엣
    g.fillStyle(0x120d1c);
    g.fillRect(W * 0.04, H * 0.1, 46, H * 0.55);
    g.fillRect(W * 0.9, H * 0.1, 46, H * 0.55);
  }

  private makeTextures(): void {
    if (!this.textures.exists('bk-boss')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      // 몸통
      g.fillStyle(0x4a4458);
      g.fillEllipse(160, 210, 250, 210);
      // 팔
      g.fillStyle(0x3d3849);
      g.fillEllipse(48, 210, 70, 150);
      g.fillEllipse(272, 210, 70, 150);
      // 머리
      g.fillStyle(0x565064);
      g.fillEllipse(160, 100, 150, 125);
      // 뿔
      g.fillStyle(0x2c2735);
      g.fillTriangle(95, 70, 60, 8, 120, 48);
      g.fillTriangle(225, 70, 260, 8, 200, 48);
      // 눈
      g.fillStyle(0xffd75e);
      g.fillCircle(128, 96, 13);
      g.fillCircle(192, 96, 13);
      g.fillStyle(0xff5533);
      g.fillCircle(128, 96, 5);
      g.fillCircle(192, 96, 5);
      // 균열
      g.lineStyle(4, 0x2c2735);
      g.lineBetween(120, 180, 150, 240);
      g.lineBetween(150, 240, 130, 290);
      g.lineBetween(210, 170, 190, 230);
      g.generateTexture('bk-boss', 320, 330);
      g.destroy();
    }
    if (!this.textures.exists('bk-sword')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xd8dee9);
      g.fillRect(24, 16, 14, 140); // 칼날
      g.fillTriangle(24, 16, 38, 16, 31, 0); // 칼끝
      g.fillStyle(0xaab2c0);
      g.fillRect(29, 16, 4, 140); // 혈조
      g.fillStyle(0xc9a227);
      g.fillRect(6, 156, 50, 12); // 가드
      g.fillStyle(0x6b4a2b);
      g.fillRect(25, 168, 12, 46); // 손잡이
      g.fillStyle(0xc9a227);
      g.fillCircle(31, 222, 9); // 폼멜
      g.generateTexture('bk-sword', 62, 232);
      g.destroy();
    }
    if (!this.textures.exists('bk-shield')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x5a4632);
      g.fillEllipse(130, 100, 250, 190);
      g.lineStyle(10, 0xaab2c0);
      g.strokeEllipse(130, 100, 250, 190);
      g.fillStyle(0xc9a227);
      g.fillCircle(130, 100, 26);
      g.generateTexture('bk-shield', 260, 200);
      g.destroy();
    }
    if (!this.textures.exists('bk-potion')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0x2ecc71);
      g.fillEllipse(24, 42, 40, 34);
      g.fillRect(18, 8, 12, 22);
      g.fillStyle(0x8b5a2b);
      g.fillRect(16, 2, 16, 8);
      g.generateTexture('bk-potion', 48, 60);
      g.destroy();
    }
  }
}
