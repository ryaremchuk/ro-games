/** A felt animal with swappable awake and sleeping frames, animated at one hole. */
import Phaser from 'phaser'
import type { CritterSpawn } from './logic'
import { CRITTERS } from './logic'
import { canvasTexture } from './textures'

type Px = (css: number) => number

/** Tallest critter (incl. ears) rises to this many css px; the rest scale by the
 *  same factor so the artist's relative sizing survives. */
const TARGET_MAX_CSS = 152
/** Sprite bottom sits this far below the rim contact line so the dirt lip/skirt
 *  occludes the feet (and any faint baked shadow). */
const BOTTOM_LOCAL = 16
const VISIBLE_RIM_CSS = 24

export interface CritterRig {
  /** Position + moundScale + depth carrier; never tweened. */
  outer: Phaser.GameObjects.Container
  /** Tweened container; hidden (setVisible(false)) whenever the critter is down. */
  inner: Phaser.GameObjects.Container
  /** The critter sprite — the interactive/tap target (input wired by the scene). */
  head: Phaser.GameObjects.Image
  /** Golden halo (visible only for golden critters). */
  glow: Phaser.GameObjects.Image
  /** Dress the rig for a spawn (sprite, tints, nightcap, golden glow). */
  applySpawn(spawn: CritterSpawn): void
  /** Wake a sleeper: drop the nightcap + cool wash so it reads as awake. */
  setAwake(awake: boolean): void
  /** Briefly soften the sprite on impact, then restore its opacity. */
  flash(ms: number): void
  /** Return to the hidden down pose (restore opacity and hide the cap and glow). */
  reset(): void
  clipAtRim(): void
}

/** Uniform css-per-native scale so the tallest sprite reaches TARGET_MAX_CSS. */
function critterScale(scene: Phaser.Scene, px: Px): number {
  let maxH = 1
  for (const c of CRITTERS) {
    const frame = scene.textures.get(`was-animal-${c.id}`).getSourceImage()
    if (frame && frame.height > maxH) maxH = frame.height
  }
  return px(TARGET_MAX_CSS) / maxH
}

/** Tint the plush in its own texture so the gold works on the canvas renderer. */
function goldenTexture(scene: Phaser.Scene, awakeKey: string): string {
  const key = `${awakeKey}-gold`
  if (scene.textures.exists(key)) return key
  const source = scene.textures.get(awakeKey).getSourceImage()
  if (!(source instanceof HTMLImageElement)) return awakeKey
  const texture = canvasTexture(scene, key, source.width, source.height)
  if (!texture) return awakeKey
  const ctx = texture.getContext()
  ctx.drawImage(source, 0, 0)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = '#ffd07165'
  ctx.fillRect(0, 0, source.width, source.height)
  texture.refresh()
  return key
}

/** Build one critter rig (outer/inner containers + sprite + nightcap + glow). */
export function buildCritterRig(scene: Phaser.Scene, px: Px): CritterRig {
  const k = critterScale(scene, px)

  // Child order (back → front): glow, sprite, nightcap.
  const glow = scene.add.image(0, px(-64), 'was-glow').setVisible(false)
  const sprite = scene.add
    .image(0, px(BOTTOM_LOCAL), `was-animal-${CRITTERS[0].id}`)
    .setOrigin(0.5, 1)
    .setScale(k)
  const cap = scene.add.image(0, 0, 'was-rig-cap').setOrigin(0.5, 1).setVisible(false)

  const inner = scene.add.container(0, 0, [glow, sprite, cap])
  const outer = scene.add.container(0, 0, [inner])
  inner.setVisible(false)

  // The whole sprite is the tap target (big rectangle = forgiving for a 3yo).
  // Wired on/off by the scene.
  sprite.setInteractive()
  sprite.disableInteractive()

  let sleepy = false
  let lastSpawn: CritterSpawn | null = null

  /** Perch the nightcap centered on the crown (its brim overlaps the sprite top,
   *  the cone rises above) — robust across every animal's head shape. */
  const placeCap = (): void => {
    const dispH = sprite.displayHeight
    const dispW = sprite.displayWidth
    const capFrame = scene.textures.get('was-rig-cap').getSourceImage()
    const capScale = (dispW * 0.52) / capFrame.width
    cap.setScale(capScale).setAngle(12)
    const spriteTop = px(BOTTOM_LOCAL) - dispH
    cap.setPosition(0, spriteTop + dispH * 0.13)
  }

  const dress = (): void => {
    if (!lastSpawn) return
    const { critterId, golden } = lastSpawn
    const awakeKey = `was-animal-${critterId}`
    const awakeFrame = scene.textures.getFrame(awakeKey)
    const texture = sleepy
      ? `${awakeKey}-sleep`
      : golden
        ? goldenTexture(scene, awakeKey)
        : awakeKey
    sprite.setTexture(texture).setDisplaySize(awakeFrame.width * k, awakeFrame.height * k)
    if (sleepy) placeCap()
    clipAtRim()

    // Phaser keeps the old rectangle when an interactive sprite swaps frames.
    const hitArea = sprite.input?.hitArea as Phaser.Geom.Rectangle | undefined
    hitArea?.setTo(0, 0, sprite.width, sprite.height)
  }

  const applySpawn = (spawn: CritterSpawn): void => {
    lastSpawn = spawn
    sleepy = spawn.sleepy
    dress()
  }

  const setAwake = (awake: boolean): void => {
    if (awake && sleepy) {
      sleepy = false
      dress()
    }
  }

  const flash = (ms: number): void => {
    const flashSpawn = lastSpawn
    sprite.setAlpha(0.8)
    scene.time.delayedCall(ms, () => {
      if (flashSpawn === lastSpawn) sprite.setAlpha(1)
    })
  }

  /** Clip only this rig, so a hole cannot paint over another animal. */
  const clipAtRim = (): void => {
    const bottom = (px(VISIBLE_RIM_CSS) - inner.y) / inner.scaleY
    const clip = (image: Phaser.GameObjects.Image, shown: boolean) => {
      const top = image.y - image.displayHeight * image.originY
      const height = Math.floor((bottom - top) / image.scaleY)
      image.setVisible(shown && height > 0)
      if (height >= image.height) {
        if (image.isCropped) image.setCrop()
      } else if (shown && height > 0) {
        image.setCrop(0, 0, image.width, height)
      }
    }
    clip(sprite, true)
    clip(cap, sleepy)
    clip(glow, lastSpawn?.golden ?? false)
  }

  const reset = (): void => {
    inner.setScale(1).setAngle(0).setAlpha(1).setVisible(false)
    sprite.setAlpha(1)
    glow.setVisible(false)
    cap.setVisible(false)
    sleepy = false
    lastSpawn = null
  }

  return { outer, inner, head: sprite, glow, applySpawn, setAwake, flash, reset, clipAtRim }
}
