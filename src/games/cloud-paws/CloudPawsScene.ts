import Phaser from 'phaser'
import { onViewportResize, safeAreaInset, viewportSize } from '../../shared/viewport'
import { stageArtUrls } from './art'
import type { ArtKey, StageArt } from './art'
import { createPainter } from './painter'
import { createPaperPainter } from './paperPainter'
import { createDrummerPainter } from './drummerPainter'
import type { CloudPawsRun } from './run'

export default class CloudPawsScene extends Phaser.Scene {
  private readonly run: CloudPawsRun
  private readonly onReady: () => void
  private paint: ReturnType<typeof createPainter> | null = null
  private safeTop = 0
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2)

  constructor(run: CloudPawsRun, onReady: () => void) {
    super('cloud-paws-run')
    this.run = run
    this.onReady = onReady
  }

  preload() {
    for (const [name, url] of Object.entries(
      stageArtUrls(this.run.path.theme, this.run.course.encounter),
    ))
      this.load.image(name, url)
  }

  create() {
    // The stage is drawn and blitted every frame, with no pixel readback.
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false })
    if (!ctx) throw new Error('Unable to create the Cloud Paws drawing context')
    const texture = this.textures.addCanvas('cloud-paws-stage', canvas)
    if (!texture) throw new Error('Unable to create the Cloud Paws stage')
    const picture = this.add.image(0, 0, texture).setOrigin(0)
    const art = Object.fromEntries(
      (Object.keys(stageArtUrls(this.run.path.theme, this.run.course.encounter)) as ArtKey[]).map(
        (key) => [key, this.textures.get(key).getSourceImage()],
      ),
    ) as StageArt
    this.paint = this.run.drummer
      ? createDrummerPainter(ctx, this.run, this.run.drummer, art)
      : this.run.path.theme === 'paper'
        ? createPaperPainter(ctx, this.run)
        : createPainter(ctx, this.run, art)
    const resize = () => {
      if (!this.paint) return
      const { width, height } = viewportSize()
      this.safeTop = safeAreaInset('top')
      this.scale.resize(width, height)
      texture.setSize(Math.ceil(width * this.dpr), Math.ceil(height * this.dpr))
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      picture.setSizeToFrame().setDisplaySize(width, height)
      this.paint(width, height, this.motion.matches, this.safeTop)
    }
    resize()
    this.onReady()
    const stopResize = onViewportResize(resize)
    const gameCanvas = this.game.canvas
    gameCanvas.addEventListener('pointerdown', this.handlePointerDown)
    gameCanvas.addEventListener('pointerup', this.handlePointerUp)
    gameCanvas.addEventListener('pointercancel', this.handlePointerUp)
    gameCanvas.addEventListener('lostpointercapture', this.handlePointerUp)
    this.input.keyboard?.on('keydown-SPACE', this.handleKey)
    this.input.keyboard?.on('keydown-UP', this.handleKey)
    this.input.keyboard?.on('keyup-SPACE', this.handleJumpUp)
    this.input.keyboard?.on('keyup-UP', this.handleJumpUp)
    this.input.keyboard?.on('keydown-LEFT', this.handleDirectionDown)
    this.input.keyboard?.on('keydown-RIGHT', this.handleDirectionDown)
    this.input.keyboard?.on('keyup-LEFT', this.handleDirectionUp)
    this.input.keyboard?.on('keyup-RIGHT', this.handleDirectionUp)
    window.addEventListener('blur', this.clearControls)
    document.addEventListener('visibilitychange', this.clearControls)
    const stopInspect = this.installInspection()
    const teardown = () => {
      if (!this.paint) return
      this.paint = null
      stopResize()
      stopInspect?.()
      gameCanvas.removeEventListener('pointerdown', this.handlePointerDown)
      gameCanvas.removeEventListener('pointerup', this.handlePointerUp)
      gameCanvas.removeEventListener('pointercancel', this.handlePointerUp)
      gameCanvas.removeEventListener('lostpointercapture', this.handlePointerUp)
      this.input.keyboard?.off('keydown-SPACE', this.handleKey)
      this.input.keyboard?.off('keydown-UP', this.handleKey)
      this.input.keyboard?.off('keyup-SPACE', this.handleJumpUp)
      this.input.keyboard?.off('keyup-UP', this.handleJumpUp)
      this.input.keyboard?.off('keydown-LEFT', this.handleDirectionDown)
      this.input.keyboard?.off('keydown-RIGHT', this.handleDirectionDown)
      this.input.keyboard?.off('keyup-LEFT', this.handleDirectionUp)
      this.input.keyboard?.off('keyup-RIGHT', this.handleDirectionUp)
      window.removeEventListener('blur', this.clearControls)
      document.removeEventListener('visibilitychange', this.clearControls)
      this.clearControls()
      // This canvas is created outside Phaser's pool, so release its backing store here.
      canvas.width = 1
      canvas.height = 1
      this.textures.remove(texture.key)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, teardown)
    this.events.once(Phaser.Scenes.Events.DESTROY, teardown)
  }

  // Live Canvas state for opt-in browser tests, with all input still going through the UI.
  private installInspection(): (() => void) | undefined {
    if (!import.meta.env.DEV || !new URLSearchParams(location.search).has('e2e')) return
    const host = window as Window & { __cloudPaws?: () => unknown }
    const inspect = () => ({
      phase: this.run.phase,
      position: this.run.position,
      direction: this.run.path.direction,
      facing: this.run.facing,
      mode: this.run.mode,
      path: this.run.path.id,
      altitude: this.run.altitude,
      footing: this.run.footing?.id,
      progress: this.run.travelProgress,
      travel: this.run.travel?.kind,
      avatar: this.run.avatar,
      snowball: this.run.snowball.size,
      canvasesInUse: Phaser.Display.Canvas.CanvasPool.total(),
    })
    host.__cloudPaws = inspect
    return () => {
      if (host.__cloudPaws === inspect) delete host.__cloudPaws
    }
  }

  update(_time: number, delta: number) {
    this.run.advance(delta / 1000)
    this.paint?.(this.scale.width, this.scale.height, this.motion.matches, this.safeTop)
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || this.run.mode !== 'auto') return
    this.game.canvas.setPointerCapture(event.pointerId)
    this.run.pressJump('canvas:' + event.pointerId)
  }

  private handlePointerUp = (event: PointerEvent) => {
    this.run.releaseJump('canvas:' + event.pointerId)
  }

  private handleKey = (event: KeyboardEvent) => {
    if (event.repeat || event.defaultPrevented) return
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (this.run.phase === 'finish' && !this.run.canMove) this.run.give()
    else this.run.pressJump('keyboard:' + event.code)
  }

  private handleJumpUp = (event: KeyboardEvent) => {
    this.run.releaseJump('keyboard:' + event.code)
  }

  private handleDirectionDown = (event: KeyboardEvent) => {
    if (this.run.mode !== 'manual' || event.defaultPrevented || event.repeat) return
    event.preventDefault()
    this.run.holdDirection('keyboard:' + event.code, event.key === 'ArrowLeft' ? -1 : 1)
  }

  private handleDirectionUp = (event: KeyboardEvent) => {
    this.run.releaseDirection('keyboard:' + event.code)
  }

  private clearControls = () => this.run.releaseControls()
}
