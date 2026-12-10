import Phaser from 'phaser'
import { useSearchParams } from 'react-router-dom'
import PhaserGame from '../../shared/PhaserGame'
import { viewportSize } from '../../shared/viewport'
import FeedDevPanel from './FeedDevPanel'
import FeedTheMonsterScene from './FeedTheMonsterScene'

/**
 * Feed the Monster — a hungry blob shows what it wants as pictures in a
 * thought bubble; the child drags foods from the tray into its mouth.
 * Phaser-rendered; all round/request logic lives in logic.ts (pure, tested).
 *
 * Hi-DPI: the canvas is backed at physical pixels (css × dpr) and scaled
 * down via zoom so emoji textures and vector art stay crisp on retina iPads.
 * The scene relayouts itself on window resize/orientation change.
 */
export default function FeedTheMonsterGame() {
  // `?dev` (e.g. #/feed-the-monster?dev) reveals the developer cheat overlay.
  const [params] = useSearchParams()
  const dev = params.has('dev')
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  const vp = viewportSize()
  const config: Omit<Phaser.Types.Core.GameConfig, 'parent'> = {
    type: Phaser.AUTO,
    backgroundColor: '#FFE8CC',
    scale: {
      mode: Phaser.Scale.NONE,
      width: vp.width * dpr,
      height: vp.height * dpr,
      zoom: 1 / dpr,
    },
    scene: [FeedTheMonsterScene],
  }

  return (
    <div
      role="img"
      aria-label="Feed the monster by dragging food from the tray into its mouth"
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <PhaserGame config={config} />
      {dev && <FeedDevPanel />}
    </div>
  )
}
