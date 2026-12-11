import type { stageDrawing } from './drawing'
import type { ArtKey } from './art'
import { clamp, mix, smooth } from './course'

const stance = 0.55
const stridesPerSecond = 1.65

/** Coordinates are fractions of the hero's height, relative to the standing foot. */
export function footPose(cycle: number, reach: number) {
  const phase = cycle - Math.floor(cycle)
  if (phase < stance) {
    return { x: reach * (1 - (2 * phase) / stance), lift: 0, tilt: 0 }
  }

  // Match the stance velocity at contact so the foot never snaps between phases.
  const t = (phase - stance) / (1 - stance)
  const ease = Math.sin(t * Math.PI)
  const tangent = (2 * (1 - stance)) / stance
  return {
    x: reach * (2 * smooth(t) - 1 - tangent * t * (1 - t) * (1 - 2 * t)),
    lift: 0.098 * ease ** 2,
    tilt: -0.31 * ease * Math.sin(t * 2 * Math.PI),
  }
}

export interface HeroPose {
  x: number
  feet: number
  height: number
  distance: number
  pixelsPerUnit: number
  time: number
  running: boolean
  airborne: boolean
  flying: boolean
  landing: number
  reduced: boolean
  floorAt?: (offset: number) => number
  greeting?: boolean
}

export interface RigSkin {
  torso: ArtKey
  sole: ArtKey
  paw: ArtKey
  wing: ArtKey
  cadence: number
}

/** Shorten a stride on a steep grade before lifting the boot from the ground. */
export function plantBoot(
  hip: { x: number; y: number },
  offset: number,
  footAt: (x: number) => number,
  ankle: number,
  reach: number,
) {
  const lengthAt = (x: number) => Math.hypot(x - hip.x, footAt(x) - ankle - hip.y)
  let x = offset
  if (lengthAt(x) > reach) {
    let inside = 0
    let outside = 1
    for (let i = 0; i < 8; i++) {
      const t = (inside + outside) / 2
      if (lengthAt(mix(hip.x, offset, t)) <= reach) inside = t
      else outside = t
    }
    x = mix(hip.x, offset, inside)
  }
  const y = footAt(x)
  const scale = reach / Math.max(reach, lengthAt(x))
  return { x: mix(hip.x, x, scale), y: mix(hip.y + ankle, y, scale) }
}

/** All poses use the same torso and attachments, with frame-independent easing. */
export function createHeroRig(
  ctx: CanvasRenderingContext2D,
  { sprite, contactShadow }: ReturnType<typeof stageDrawing>,
) {
  let previousTime: number | null = null
  let gait = 0
  let tuck = 0
  let glide = 0

  return (pose: HeroPose, skin: RigSkin) => {
    const h = pose.height
    const delta = previousTime === null ? 1 / 60 : Math.max(0, pose.time - previousTime)
    previousTime = pose.time
    const ease = pose.reduced ? 1 : 1 - Math.exp(-delta * 16)
    gait = mix(gait, pose.running && !pose.airborne && !pose.flying && !pose.reduced ? 1 : 0, ease)
    tuck = mix(tuck, pose.airborne || pose.flying ? 1 : 0, ease)
    glide = mix(glide, pose.flying ? 1 : 0, ease)

    const cadence = stridesPerSecond * skin.cadence
    const cycle = pose.distance * cadence
    const step = Math.PI * 2 * cycle
    const floorAt = pose.floorAt ?? (() => pose.feet)
    const gradeAt = (x: number) =>
      Math.atan2(floorAt(x + h * 0.04) - floorAt(x - h * 0.04), h * 0.08)
    const reach =
      Math.min(0.244, (pose.pixelsPerUnit * stance) / (2 * h * cadence)) *
      (1 - clamp(Math.abs(gradeAt(0))) * 0.39)
    const bob = (gait * 0.024 * (1 - Math.cos(step * 2))) / 2
    const sway = pose.reduced ? 0 : Math.sin(pose.time * 3.6)
    const squash = pose.reduced ? 0 : pose.landing * 0.038
    const lean = pose.reduced ? 0 : 0.046 * gait + 0.02 * glide + 0.015 * Math.sin(step) * gait
    const bodyBase = -(0.07 + bob + 0.085 * tuck) * h
    const breathing = sway * (1 - gait) * (1 - tuck) * 0.007
    const armSwing = Math.sin(step) * 0.35 * gait

    if (!pose.airborne && !pose.flying) contactShadow(pose.x, pose.feet + h * 0.018, h * 0.4)

    const legPose = (far: boolean) => {
      const foot = footPose(cycle + (far ? 0.5 : 0), reach)
      const resting = far ? -0.08 : 0.079
      const tucked = far ? -0.085 : 0.11
      const offset = h * (resting + gait * foot.x + tuck * tucked)
      const lift = h * (gait * foot.lift + tuck * (far ? 0.145 : 0.127))
      const hip = { x: h * resting, y: pose.feet + bodyBase - h * 0.116 }
      const boot = plantBoot(hip, offset, (x) => floorAt(x) - lift, h * 0.085, h * 0.204)
      const grade = gradeAt(boot.x)
      const pitch =
        foot.tilt * gait -
        tuck * (far ? 0.13 : 0.24) +
        Math.max(-0.17, Math.min(0.17, grade * 0.28))
      return {
        far,
        x: pose.x + boot.x,
        y: boot.y,
        pitch,
        hipX: pose.x + mix(hip.x, boot.x, 0.28),
        hipY: hip.y,
      }
    }

    const paintShin = (leg: ReturnType<typeof legPose>) => {
      const dx = leg.x - leg.hipX
      const dy = leg.y - h * 0.087 - leg.hipY
      const span = Math.hypot(dx, dy)
      ctx.save()
      ctx.translate(leg.hipX, leg.hipY)
      ctx.rotate(Math.atan2(-dx, dy))
      sprite(
        skin.paw,
        0,
        span * 0.48,
        h * 0.16,
        Math.min(h * 0.224, span + h * 0.103),
        0.48,
        0,
        leg.far ? 0.9 : 1,
      )
      ctx.restore()
    }

    const paintSole = (leg: ReturnType<typeof legPose>) => {
      sprite(
        skin.sole,
        leg.x,
        leg.y,
        h * (leg.far ? 0.25 : 0.28),
        h * 0.137,
        1,
        leg.pitch,
        leg.far ? 0.9 : 1,
      )
    }

    if (glide > 0.025) {
      const flutter = pose.reduced ? 0 : Math.sin(pose.time * 10.1) * 0.14
      const wing = h * glide
      sprite(
        skin.wing,
        pose.x + h * 0.2,
        pose.feet - h * 0.52,
        wing * 0.37,
        wing * 0.37,
        0.52,
        0.51 + flutter,
        glide * 0.88,
      )
      sprite(
        skin.wing,
        pose.x - h * 0.28,
        pose.feet - h * 0.51,
        wing * 0.48,
        wing * 0.43,
        0.49,
        -0.13 - flutter,
        glide,
      )
    }
    const far = legPose(true)
    const near = legPose(false)
    paintShin(far)
    paintSole(far)
    paintShin(near)
    ctx.save()
    ctx.translate(pose.x, pose.feet + bodyBase)
    ctx.rotate(lean)
    const wave = pose.greeting ? -0.45 + 0.2 * sway : 0
    sprite(
      skin.paw,
      -h * 0.218,
      -h * 0.355,
      h * 0.178,
      h * 0.221,
      0.18,
      -armSwing - 0.3 * tuck,
      0.93,
    )
    sprite(skin.torso, 0, 0, h * (0.91 + squash), h * (0.93 - squash + breathing))
    sprite(
      skin.paw,
      h * 0.11,
      -h * 0.294,
      h * 0.186,
      h * 0.226,
      0.18,
      armSwing - 0.35 * tuck + wave,
    )
    ctx.restore()
    paintSole(near)
  }
}
