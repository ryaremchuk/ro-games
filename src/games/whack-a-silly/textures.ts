/**
 * Procedural scenery + hole textures for Whack-a-Silly. Everything here is
 * generated at runtime (Graphics → generateTexture, or a 2D canvas) at physical
 * pixels so it stays crisp on retina iPads. Cutout sprites are loaded separately.
 *
 * `px(css)` converts css units to backing pixels (css × dpr); the scene owns it.
 * Each maker is idempotent (guards on `textures.exists`) so a StrictMode double
 * mount or a resize never rebuilds a texture twice. Texture keys are `was-*`.
 *
 * The dark interior sits behind the cropped critter and the near rim sits
 * in front, so the critter springs out of the opening.
 */
import Phaser from 'phaser'

type Px = (css: number) => number

/** A pooled canvas may have been the opaque game surface on the previous mount. */
export function canvasTexture(scene: Phaser.Scene, key: string, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return scene.textures.addCanvas(key, canvas)
}

export function drawTexture(
  graphics: Phaser.GameObjects.Graphics,
  key: string,
  width: number,
  height: number,
): void {
  const texture = canvasTexture(graphics.scene, key, width, height)
  if (texture) {
    graphics.generateTexture(texture.getCanvas(), width, height)
    texture.refresh()
  }
  graphics.destroy()
}

/** Hole / mound geometry in css px, shared by the back plate, lip and layout. */
export const MOUND_GEOM = {
  /** Back-plate texture size. */
  W: 220,
  H: 140,
  /** Hole-opening center inside the back-plate texture. */
  holeCy: 52,
  /** Hole opening radii (a wide, shallow ellipse). */
  holeRx: 75,
  holeRy: 26,
  /** Front-lip texture size (centered on the hole opening). */
  lipW: 200,
  lipH: 96,
} as const

function traceEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
): void {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
}

function stitchRim(
  ctx: CanvasRenderingContext2D,
  px: Px,
  cx: number,
  cy: number,
  start: number,
  end: number,
): void {
  const { holeRx, holeRy } = MOUND_GEOM
  ctx.save()
  ctx.strokeStyle = '#f0ceab'
  ctx.lineWidth = px(1.8)
  ctx.lineCap = 'round'
  ctx.setLineDash([px(4), px(4)])
  ctx.beginPath()
  ctx.ellipse(cx, cy, px(holeRx + 4), px(holeRy + 4), 0, start, end)
  ctx.stroke()
  ctx.restore()
}

/** The soft dark opening sits behind the rising toy. */
export function makeMoundBackTexture(scene: Phaser.Scene, px: Px): void {
  if (scene.textures.exists('was-mound-back')) return
  const { W, H, holeCy, holeRx, holeRy } = MOUND_GEOM
  const w = px(W)
  const h = px(H)
  const texture = canvasTexture(scene, 'was-mound-back', w, h)
  if (!texture) return
  const ctx = texture.getContext()
  const cx = w / 2
  const cy = px(holeCy)

  const felt = ctx.createLinearGradient(0, cy - px(35), 0, cy + px(40))
  felt.addColorStop(0, '#ceaa85')
  felt.addColorStop(1, '#825946')
  ctx.fillStyle = felt
  traceEllipse(ctx, cx, cy + px(3), px(holeRx + 17), px(holeRy + 15))
  ctx.fill()

  const inside = ctx.createLinearGradient(0, cy - px(holeRy), 0, cy + px(holeRy))
  inside.addColorStop(0, '#3c2631')
  inside.addColorStop(1, '#644335')
  ctx.fillStyle = inside
  traceEllipse(ctx, cx, cy, px(holeRx), px(holeRy))
  ctx.fill()
  stitchRim(ctx, px, cx, cy, Math.PI, Math.PI * 2)
  texture.refresh()
}

/**
 * Front dirt lip: the bottom crescent of the hole rim, drawn OVER the critter
 * (BAND+4). It occludes the critter's paws/lower body so they look like they're
 * gripping the near rim. Built on a canvas so we can punch the opening out with
 * `destination-out`; Graphics can't subtract.
 */
export function makeLipTexture(scene: Phaser.Scene, px: Px): void {
  if (scene.textures.exists('was-lip')) return
  const { lipW, lipH, holeRx, holeRy } = MOUND_GEOM
  const w = px(lipW)
  const h = px(lipH)
  const tex = canvasTexture(scene, 'was-lip', w, h)
  if (!tex) return
  const ctx = tex.getContext()
  const cx = w / 2
  const cy = h / 2

  const felt = ctx.createLinearGradient(0, cy, 0, cy + px(42))
  felt.addColorStop(0, '#cda484')
  felt.addColorStop(1, '#8a5c47')
  ctx.fillStyle = felt
  traceEllipse(ctx, cx, cy + px(3), px(holeRx + 14), px(holeRy + 14))
  ctx.fill()

  // Punch the opening (nudged up so the FRONT rim stays thick), then clip away
  // the top half — what remains is the front lip crescent.
  ctx.globalCompositeOperation = 'destination-out'
  traceEllipse(ctx, cx, cy - px(7), px(holeRx), px(holeRy))
  ctx.fill()
  ctx.fillRect(0, 0, w, cy)
  ctx.globalCompositeOperation = 'source-over'

  stitchRim(ctx, px, cx, cy, 0.13, Math.PI - 0.13)
  ctx.fillStyle = 'rgba(60,40,25,0.14)'
  traceEllipse(ctx, cx, cy + px(holeRy) + px(13), px(holeRx), px(4))
  ctx.fill()

  tex.refresh()
}

/**
 * Soft dark ground shadow (layered translucent ellipses). Used by the launch
 * bop celebration — it shrinks as the critter flies up and grows on landing.
 */
export function makeShadowTexture(scene: Phaser.Scene, px: Px): void {
  if (scene.textures.exists('was-shadow')) return
  const g = scene.add.graphics()
  const spec: [number, number, number][] = [
    [72, 22, 0.1],
    [56, 17, 0.13],
    [40, 12, 0.16],
  ]
  for (const [rx, ry, a] of spec) {
    g.fillStyle(0x000000, a)
    g.fillEllipse(px(80), px(28), px(rx * 2), px(ry * 2))
  }
  drawTexture(g, 'was-shadow', px(160), px(56))
}

/** Thin white ring (tinted per instance) — the expanding shockwave rings. */
export function makeRingTexture(scene: Phaser.Scene, px: Px): void {
  if (scene.textures.exists('was-ring')) return
  const g = scene.add.graphics()
  g.lineStyle(px(7), 0xffffff, 1)
  g.strokeCircle(px(60), px(60), px(50))
  drawTexture(g, 'was-ring', px(120), px(120))
}

/** Small irregular dirt chunk — flung up by the wake-up anticipation puff. */
export function makeDirtChunkTexture(scene: Phaser.Scene, px: Px): void {
  if (scene.textures.exists('was-dirt')) return
  const g = scene.add.graphics()
  g.fillStyle(0x9a7250, 1)
  g.fillCircle(px(5), px(5), px(5))
  g.fillStyle(0x7f5c40, 1)
  g.fillCircle(px(7), px(7), px(3))
  drawTexture(g, 'was-dirt', px(12), px(12))
}
