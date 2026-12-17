import { useEffect, useRef } from 'react'
import Phaser from 'phaser'

class ManagedPhaserGame extends Phaser.Game {
  declare isRunning: boolean

  // Phaser 4.2's start() installs a document listener that survives destroy().
  // Keep its normal startup and give the browser listeners the game's lifetime.
  protected override start() {
    this.isRunning = true
    this.config.postBoot(this)
    this.loop.start(this.renderer ? this.step.bind(this) : this.headlessStep.bind(this))

    const events = Phaser.Core.Events
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    document.addEventListener(
      'visibilitychange',
      () => this.events.emit(document.hidden ? events.HIDDEN : events.VISIBLE),
      options,
    )
    window.addEventListener('blur', () => this.events.emit(events.BLUR), options)
    window.addEventListener('focus', () => this.events.emit(events.FOCUS), options)
    if (this.config.autoFocus) window.focus()

    this.events.on(events.HIDDEN, this.onHidden, this)
    this.events.on(events.VISIBLE, this.onVisible, this)
    this.events.on(events.BLUR, this.onBlur, this)
    this.events.on(events.FOCUS, this.onFocus, this)

    const mouse = this.input.mouse
    const target: EventTarget | undefined = mouse?.target
    const wheel = mouse?.onMouseWheel as EventListener | undefined
    const tileSprite = this.textures.tileSprite
    this.events.once(events.DESTROY, () => {
      listeners.abort()
      // Phaser's mouse manager leaves its wheel handler on the pooled canvas.
      if (wheel) target?.removeEventListener('wheel', wheel)
      // The texture manager omits this internal sprite from its teardown.
      // Its pooled canvases otherwise retain the sprite and the entire game.
      Phaser.Display.Canvas.CanvasPool.remove(tileSprite)
    })
  }
}

interface PhaserGameProps {
  /** Phaser config; the `parent` container is injected automatically. */
  config: Omit<Phaser.Types.Core.GameConfig, 'parent'>
  /**
   * Called once with the created game, for the rare surface that needs to talk
   * to its scene from the DOM side. Captured on mount like `config`.
   */
  onReady?: (game: Phaser.Game) => void
}

/**
 * Reusable mount point for a Phaser game. Creates the Phaser.Game on mount and
 * destroys it on unmount, filling the GameFrame surface. Import this from any
 * game that needs a real engine (movement, sprites, physics, particles).
 *
 * Because it imports Phaser, only routes that use it pull Phaser into their
 * lazily-loaded chunk — the launcher and Canvas-only games stay lightweight.
 *
 * The `config` is captured once on mount by design; to rebuild with a new
 * config, remount this component via a React `key`.
 */
export default function PhaserGame({ config, onReady }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = containerRef.current
    if (!parent) return
    let game: Phaser.Game | undefined
    let disposed = false
    // React can immediately clean up and rerun this effect in Strict Mode.
    queueMicrotask(() => {
      if (disposed) return
      game = new ManagedPhaserGame({ ...config, parent })
      onReady?.(game)
    })
    return () => {
      disposed = true
      game?.destroy(true)
    }
    // Mount-only: the config is intentionally captured once. Remount via `key`
    // (rather than mutating config) to rebuild the game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={containerRef} className="phaser-game" style={{ width: '100%', height: '100%' }} />
  )
}
