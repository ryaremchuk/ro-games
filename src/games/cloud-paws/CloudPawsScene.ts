import Phaser from 'phaser'
import { onViewportResize, safeAreaInset, viewportSize } from '../../shared/viewport'
import { artUrls } from './art'
import type { ArtKey, StageArt } from './art'
import { createPainter } from './painter'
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
    for (const [name, url] of Object.entries(artUrls)) this.load.image(name, url)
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
      (Object.keys(artUrls) as ArtKey[]).map((key) => [
        key,
        this.textures.get(key).getSourceImage(),
      ]),
    ) as StageArt
    this.paint = createPainter(ctx, this.run, art)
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
    this.input.on('pointerdown', this.handlePointer)
    this.input.keyboard?.on('keydown-SPACE', this.handleKey)
    this.input.keyboard?.on('keydown-UP', this.handleKey)
    const stopInspect = this.installInspection()
    const teardown = () => {
      if (!this.paint) return
      this.paint = null
      stopResize()
      stopInspect?.()
      this.input.off('pointerdown', this.handlePointer)
      this.input.keyboard?.off('keydown-SPACE', this.handleKey)
      this.input.keyboard?.off('keydown-UP', this.handleKey)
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
      path: this.run.path.id,
      altitude: this.run.altitude,
      progress: this.run.travelProgress,
      travel: this.run.travel?.kind,
      avatar: this.run.avatar,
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

  private handlePointer = (pointer: Phaser.Input.Pointer) => {
    if (pointer.button === 0) this.run.tap()
  }

  private handleKey = (event: KeyboardEvent) => {
    if (event.repeat || event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (this.run.phase === 'finish') this.run.give()
    else this.run.tap()
  }
}
