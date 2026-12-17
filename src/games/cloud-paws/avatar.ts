import type { ArtKey } from './art'
import { clamp, smooth } from './course'
import type { Outfit } from './course'
import type { stageDrawing } from './drawing'
import { createHeroRig } from './hero'
import type { HeroPose, RigSkin } from './hero'

const vehicles = {
  rocket: {
    art: 'rocket',
    wake: 'cloud',
    pitch: 0.58,
    tremble: 0.01,
    trailSize: 0.5,
    sparks: true,
  },
  drill: {
    art: 'drill',
    wake: 'crystal',
    pitch: -0.75,
    tremble: 0.023,
    trailSize: 0.14,
    sparks: false,
  },
} as const

export type AvatarForm =
  { kind: 'runner'; outfit: Outfit } | { kind: keyof typeof vehicles | 'balloon' }

interface AvatarPose extends HeroPose {
  direction: 1 | -1
  form: AvatarForm
  rideProgress?: number
  travelAngle?: number
  inflate?: number
}

const feltRig = { sole: 'foot', paw: 'paw', wing: 'wing' } as const
const costumes: Record<Exclude<Outfit, 'ninja'>, RigSkin> = {
  everyday: { ...feltRig, torso: 'body', cadence: 1 },
  astronaut: { ...feltRig, torso: 'astronaut', cadence: 0.91 },
  miner: { ...feltRig, torso: 'miner', cadence: 1.04 },
}

function skin(outfit: Outfit): RigSkin {
  return costumes[outfit === 'ninja' ? 'everyday' : outfit]
}

export const costumeArt = (outfit: Outfit): ArtKey => skin(outfit).torso

function key(form: AvatarForm): string {
  return form.kind === 'runner' ? form.outfit : form.kind
}

/** One presentation state per actor, with a stable rig for outfits and whole
 * illustrated silhouettes for vehicles. Adding a costume is an art mapping. */
export function createAvatar(
  ctx: CanvasRenderingContext2D,
  drawing: ReturnType<typeof stageDrawing>,
) {
  const runner = createHeroRig(ctx, drawing)
  const { sprite } = drawing
  let active: AvatarForm | null = null
  let leaving: AvatarForm | null = null
  let changedAt = 0

  function draw(form: AvatarForm, pose: AvatarPose, opacity: number) {
    if (opacity <= 0) return
    const h = pose.height
    ctx.save()
    ctx.globalAlpha *= opacity
    ctx.translate(pose.x, pose.feet)
    ctx.scale(pose.direction, 1)
    if (form.kind === 'runner') {
      const floorAt = pose.floorAt
      runner(
        {
          ...pose,
          x: 0,
          feet: 0,
          floorAt: floorAt ? (offset) => floorAt(offset * pose.direction) - pose.feet : undefined,
        },
        skin(form.outfit),
      )
    } else if (form.kind === 'balloon') {
      const sway = pose.reduced ? 0 : Math.sin(pose.time * 4.2)
      const inflation = pose.reduced ? 1 : smooth(pose.inflate ?? 1)
      const float = h * sway * 0.009
      sprite(
        'balloon',
        -h * 0.019 * sway,
        -h * (0.06 + 0.12 * inflation) + float,
        h * (0.76 + 0.3 * inflation),
        h * (0.92 + 0.31 * inflation),
        1,
        sway * 0.043,
      )
      if (!pose.reduced) sprite('cloud', h * 0.53, h * 0.04, h * 0.48, h * 0.23, 0.5, 0, 0.46)
    } else {
      const vehicle = vehicles[form.kind]
      const progress = pose.rideProgress ?? 0
      const pitch = pose.travelAngle ?? vehicle.pitch * Math.sin(progress * Math.PI)
      const tremble = pose.reduced ? 0 : Math.sin(pose.time * 27) * h * vehicle.tremble
      ctx.translate(0, -h * 0.39 + tremble)
      ctx.rotate(pitch)
      if (!pose.reduced) {
        for (let i = 0; i < 5; i++) {
          const f = (pose.time * 1.9 + i * 0.22) % 1
          const x = -h * (0.6 + f * 1.06)
          const y = h * (-0.085 * f - 0.04 * Math.sin(i + pose.time * 9))
          sprite(vehicle.wake, x, y, h * vehicle.trailSize, h * 0.26, 0.5, f * 0.5, (1 - f) * 0.75)
          if (vehicle.sparks && i % 2 === 0)
            sprite('spark', x + h * 0.13, y, h * 0.19, h * 0.19, 0.5, 0, (1 - f) * 0.96)
        }
      }
      sprite(vehicle.art, 0, 0, h * 1.86, h * 1.14, 0.5)
    }
    ctx.restore()
  }

  return (pose: AvatarPose) => {
    if (!active || key(active) !== key(pose.form)) {
      leaving = active
      active = pose.form
      changedAt = pose.time
    }
    const t = pose.reduced || !leaving ? 1 : clamp((pose.time - changedAt) / 0.29)
    const blend = smooth(t)
    if (leaving && t < 1) {
      draw(leaving, pose, 1 - blend)
      draw(active, pose, blend)
      const radius = pose.height * (0.36 + 0.48 * t)
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + t * 0.47
        sprite(
          i % 2 ? 'spark' : 'cloud',
          pose.x + Math.cos(angle) * radius,
          pose.feet - pose.height * 0.48 + Math.sin(angle) * radius * 0.54,
          pose.height * 0.31,
          pose.height * 0.25,
          0.5,
          angle,
          Math.sin(t * Math.PI) * 0.89,
        )
      }
    } else {
      leaving = null
      draw(active, pose, 1)
    }
  }
}
