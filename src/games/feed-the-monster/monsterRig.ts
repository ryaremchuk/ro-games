import Phaser from 'phaser'
import { playTone } from '../../shared/audio'
import { DUO_GROW_STEPS, GROW_STEPS, auraIntensity, duoScaleForStep, friendColor } from './journey'
import { friendArtKey, friendSpec } from './art'
import type { FriendPose } from './art'
import type { XY } from './layout'
import type FeedTheMonsterScene from './FeedTheMonsterScene'

/** The feedable friend's expression, movement, and growth glow. */
export class MonsterRig {
  private monster!: Phaser.GameObjects.Container
  private pose!: Phaser.GameObjects.Container
  private breathing!: Phaser.GameObjects.Container
  private body!: Phaser.GameObjects.Image
  private halo!: Phaser.GameObjects.Image
  private haloFull = 1
  private mouth!: Phaser.GameObjects.Zone
  private nose!: Phaser.GameObjects.Zone
  private art = ''
  private expression: FriendPose | null = null
  private expressionTimer?: Phaser.Time.TimerEvent
  private mouthState = { open: 0 }
  private mouthTween?: Phaser.Tweens.Tween
  private readonly scene: FeedTheMonsterScene

  /** The second friend uses its own position and growth during a duo round. */
  duo: { friendIndex: number; homeX: number; step: number } | null = null

  constructor(scene: FeedTheMonsterScene) {
    this.scene = scene
  }

  private px(css: number): number {
    return css * this.scene.dpr
  }

  private currentScale(): number {
    return this.duo ? duoScaleForStep(this.duo.step) : this.scene.growth
  }

  private auraStepAndTotal(): { step: number; steps: number } {
    return this.duo
      ? { step: this.duo.step, steps: DUO_GROW_STEPS }
      : { step: this.scene.journey.growthStep, steps: GROW_STEPS }
  }

  get container(): Phaser.GameObjects.Container {
    return this.monster
  }

  get growthScale(): number {
    return this.monster.scaleX
  }

  get mouthOpen(): number {
    return this.mouthState.open
  }

  build(): void {
    if (this.monster) {
      this.scene.tweens.killTweensOf([this.monster, this.pose, this.breathing, this.halo])
      this.monster.destroy()
    }
    this.mouthTween?.stop()
    this.mouthState.open = 0
    this.expressionTimer?.remove()
    this.expression = null

    const episode = this.scene.journey.episode
    const index = this.duo?.friendIndex ?? this.scene.journey.friendsFed
    const spec = friendSpec(episode, index)
    const color = friendColor(episode, index)
    const r = this.scene.bodyR
    this.art = spec.art
    this.monster = this.scene.add.container(0, 0).setDepth(2).setScale(this.currentScale())
    const shadow = this.scene.add.ellipse(0, r * 1.02, r * 1.5, r * 0.26, 0x493342, 0.13)

    this.halo = this.scene.add.image(0, -r * 0.1, 'ftm-halo').setTint(this.lighten(color, 0.55))
    this.haloFull = (r * 3.2) / this.halo.width
    this.body = this.scene.add.image(0, -r * 0.1, friendArtKey(this.art, 'rest'))
    const scale = (r * 2.3) / this.body.height
    this.body.setScale(scale)
    this.mouth = this.scene.add.zone((spec.faceX ?? 0) * r, spec.mouthY * r, 1, 1)
    this.nose = this.scene.add.zone(this.mouth.x, (spec.mouthY - 0.15) * r, r * 0.25, r * 0.19)

    this.breathing = this.scene.add.container(0, 0, [this.halo, this.body, this.mouth, this.nose])
    this.pose = this.scene.add.container(0, 0, [this.breathing])
    this.monster.add([shadow, this.pose])
    this.scene.tweens.add({
      targets: this.breathing,
      scaleX: 0.99,
      scaleY: 1.035,
      y: -r * 0.035,
      duration: 1620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })

    this.body.setInteractive(
      new Phaser.Geom.Circle(this.body.width / 2, this.body.height / 2, r / scale),
      Phaser.Geom.Circle.Contains,
    )
    this.body.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.getDistance() < this.px(10)) this.giggle()
    })
    this.nose.setInteractive().on('pointerdown', () => this.sneeze())
    this.applyAura(false)
  }

  lighten(color: number, amount: number): number {
    const mix = (channel: number): number => Math.round(channel + (255 - channel) * amount)
    return (mix((color >> 16) & 0xff) << 16) | (mix((color >> 8) & 0xff) << 8) | mix(color & 0xff)
  }

  applyAura(animated: boolean, step?: number, steps?: number): void {
    const current = this.auraStepAndTotal()
    const intensity = auraIntensity(step ?? current.step, steps ?? current.steps)
    const alpha = 0.2 + 0.55 * intensity
    const scale = this.haloFull * (0.85 + 0.3 * intensity)
    if (animated) {
      this.scene.tweens.add({
        targets: this.halo,
        alpha,
        scaleX: scale,
        scaleY: scale,
        duration: 420,
        ease: 'Sine.easeOut',
      })
    } else {
      this.halo.setAlpha(alpha).setScale(scale)
    }
  }

  tickAura(): void {
    if (!this.monster?.active) return
    const { step, steps } = this.auraStepAndTotal()
    const intensity = auraIntensity(step, steps)
    const count = Number(Math.random() < intensity) + Number(Math.random() < intensity * 0.6)
    const radius = this.scene.bodyR * this.monster.scaleX
    const centerY = this.monster.y - this.scene.bodyR * this.monster.scaleY * 0.12
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const distance = radius * (0.6 + Math.random() * 0.5)
      this.scene.auraSparkle.emitParticleAt(
        this.monster.x + Math.cos(angle) * distance,
        centerY + Math.sin(angle) * distance * 0.8,
        1,
      )
    }
  }

  mouthWorld(): XY {
    const { tx, ty } = this.mouth.getWorldTransformMatrix()
    return { x: tx, y: ty }
  }

  setMouthOpen(target: number, duration: number): void {
    this.mouthTween?.stop()
    this.mouthTween = this.scene.tweens.add({
      targets: this.mouthState,
      open: target,
      duration,
      ease: target > this.mouthState.open ? 'Sine.easeOut' : 'Quad.easeIn',
      onUpdate: () => this.drawExpression(),
    })
  }

  private drawExpression(): void {
    if (!this.body?.active) return
    const next = this.expression ?? (this.mouthOpen > 0.29 ? 'bite' : 'rest')
    const key = friendArtKey(this.art, next)
    if (this.body.texture.key !== key) this.body.setTexture(key)
  }

  private holdExpression(expression: FriendPose, duration: number): void {
    this.expressionTimer?.remove()
    this.expression = expression
    this.drawExpression()
    this.expressionTimer = this.scene.time.delayedCall(duration, () => {
      this.expression = null
      this.drawExpression()
    })
  }

  beHappy(duration: number): void {
    this.holdExpression('joy', duration)
    this.animatePose(0.97, 1.06, 0.08, 135, 1)
  }

  chew(): void {
    this.setMouthOpen(0, 85)
    this.holdExpression('joy', 195)
    this.animatePose(1.095, 0.91, -0.06, 76, 1)
    const mouth = this.mouthWorld()
    this.scene.puffs.explode(5, mouth.x, mouth.y)
  }

  private animatePose(x: number, y: number, rise: number, duration: number, repeat = 0): void {
    const pose = this.pose
    this.scene.tweens.killTweensOf(pose)
    pose.setScale(1).setY(0)
    this.scene.tweens.add({
      targets: pose,
      scaleX: x,
      scaleY: y,
      y: -this.scene.bodyR * rise,
      duration,
      repeat,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => pose.setScale(1).setY(0),
    })
  }

  shakeHead(): void {
    const baseX = this.duo?.homeX ?? this.scene.monsterPos().x
    this.scene.tweens.killTweensOf(this.monster)
    this.monster.setScale(this.currentScale())
    this.scene.tweens.add({
      targets: this.monster,
      x: baseX + this.px(8),
      duration: 50,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onComplete: () => this.monster.setX(baseX),
    })
  }

  squintEyes(): void {
    this.holdExpression('joy', 115)
    this.animatePose(1.035, 0.96, -0.02, 125)
  }

  lickLips(): void {
    if (this.scene.transitioning) return
    const body = this.body
    const beats = [
      { at: 0, open: 0.9, ms: 150 },
      { at: 190, open: 0.15, ms: 120 },
      { at: 340, open: 0.8, ms: 130 },
      { at: 510, open: 0, ms: 170 },
    ]
    for (const { at, open, ms } of beats) {
      this.scene.time.delayedCall(at, () => {
        if (body.active && !this.scene.transitioning) this.setMouthOpen(open, ms)
      })
    }
    this.animatePose(0.98, 1.04, 0.04, 160, 1)
    playTone(104, 260, 'sawtooth', 0.06)
    this.scene.time.delayedCall(200, () => playTone(82, 300, 'sawtooth', 0.05))
  }

  private giggle(): void {
    if (this.scene.transitioning || this.scene.sneezing) return
    this.beHappy(700)
    playTone(784, 60, 'sine', 0.07)
    this.scene.time.delayedCall(80, () => playTone(880, 70, 'sine', 0.07))
  }

  private sneeze(): void {
    if (this.scene.sneezing || this.scene.transitioning) return
    this.scene.sneezing = true
    this.holdExpression('joy', 330)
    this.animatePose(0.96, 1.08, 0.08, 156)
    playTone(660, 130, 'triangle', 0.07)
    const nose = this.nose
    this.scene.time.delayedCall(310, () => {
      this.scene.sneezing = false
      if (!nose.active) return
      this.animatePose(1.09, 0.94, -0.035, 90)
      const { tx, ty } = nose.getWorldTransformMatrix()
      this.scene.puffs.explode(12, tx, ty)
      playTone(880, 60, 'triangle', 0.07)
    })
  }

  scheduleBlink(): void {
    this.scene.time.delayedCall(2400 + Math.random() * 2900, () => {
      if (
        this.monster?.active &&
        !this.scene.sneezing &&
        !this.expression &&
        this.mouthOpen < 0.2
      ) {
        this.holdExpression('joy', 125)
      }
      this.scheduleBlink()
    })
  }

  update(): void {
    if (!this.breathing?.active) return
    const dragged = this.scene.tray.dragged
    const distance = dragged ? (dragged.x - this.monster.x) / this.scene.bodyR : 0
    const tilt = Phaser.Math.Clamp(distance * 3, -5, 5)
    this.breathing.angle = Phaser.Math.Linear(this.breathing.angle, tilt, 0.12)
  }
}
