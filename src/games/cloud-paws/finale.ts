import { clamp, mix, smooth } from './course'
import type { Finale } from './course'
import type { stageDrawing } from './drawing'
import { GIFT_FLIGHT_SECONDS } from './run'
import type { CloudPawsRun } from './run'

const friends = [
  {
    idle: 'bear',
    bite: 'bearBite',
    joy: 'bearJoy',
    offset: -0.43,
    height: 2.07,
    beatOffset: 0,
    lift: 0.54,
  },
  {
    idle: 'turtle',
    bite: 'turtleBite',
    joy: 'turtleJoy',
    offset: 0.34,
    height: 1.61,
    beatOffset: 0.23,
    lift: 0.39,
  },
  {
    idle: 'kitten',
    bite: 'kittenBite',
    joy: 'kittenJoy',
    offset: 1.07,
    height: 2.07,
    beatOffset: 0.46,
    lift: 0.63,
  },
] as const

interface FinaleFrame {
  width: number
  metres: number
  heroHeight: number
  reduced: boolean
  xAt: (at: number) => number
  groundAt: (at: number) => number
}

export function createFinale(
  ctx: CanvasRenderingContext2D,
  run: CloudPawsRun,
  { sprite, contactShadow }: ReturnType<typeof stageDrawing>,
) {
  function glimmer(
    x: number,
    y: number,
    radius: number,
    light: string,
    fade: string,
    opacity: number,
  ) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, light)
    gradient.addColorStop(1, fade)
    ctx.save()
    ctx.globalAlpha *= opacity
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    ctx.restore()
  }

  function party(at: number, x: number, y: number, frame: FinaleFrame, ocean: boolean) {
    const { xAt, groundAt, reduced, heroHeight: h, metres } = frame
    const felt = run.path.theme === 'theatre' || run.path.theme === 'snow'
    const r = felt ? Math.min(h * 0.53, metres * 0.315) : h * 0.53
    const arrived = run.phase === 'finish'
    const energy = arrived ? mix(0.55, 1, smooth(run.phaseAge / 0.61)) : 0.55
    const flight = arrived ? run.giftFlight : null
    if (!ocean) sprite('partyArch', x + metres * 0.1, y + r * 0.08, metres * 3, h * 2.67, 1)
    const poses = friends.map((friend, index) => {
      const base = at + friend.offset
      const foot = groundAt(base)
      const beat = (run.age * 1.36 + friend.beatOffset) % 1
      const rock = Math.sin(Math.PI * 2 * beat)
      const cheer = run.cheers[index] / 1.1
      const catching = flight?.friend === index && flight.age >= GIFT_FLIGHT_SECONDS * 0.64
      const step = reduced ? 0 : rock * r * 0.23 * energy
      const hop = reduced
        ? 0
        : r * (Math.max(0, rock) ** 2 * energy * friend.lift + Math.sin(Math.PI * cheer) * 0.44)
      const dip = reduced ? 0 : Math.max(0, -rock) ** 2 * energy * 0.06
      const feet = foot - hop
      const sx = xAt(base) + step
      const tilt = reduced ? 0 : rock * (0.065 + energy * 0.062)
      const smiling = arrived || (!reduced && beat > 0.62)
      contactShadow(sx, foot + r * 0.025, r * 0.83, 0.39 - hop / (r * 4))
      sprite(
        catching ? friend.bite : smiling || cheer > 0 ? friend.joy : friend.idle,
        sx,
        feet,
        r * (2.07 + dip),
        r * (friend.height - dip),
        1,
        tilt,
      )
      if (!reduced && cheer > 0) {
        for (let i = 0; i < 4; i++) {
          const angle = 3.45 + i * 0.75
          const spread = r * (0.86 + (1 - cheer) * 0.71)
          sprite(
            'spark',
            sx + Math.cos(angle) * spread,
            feet - r * 1.37 + Math.sin(angle) * spread,
            r * 0.27,
            r * 0.27,
            0.5,
            angle,
            cheer,
          )
        }
      }
      return { x: sx, mouth: feet - r * friend.height * 0.5 }
    })
    if (arrived) {
      const heroX = xAt(run.position)
      const heroY = groundAt(run.position)
      if (flight) {
        const t = clamp(flight.age / GIFT_FLIGHT_SECONDS)
        const target = poses[flight.friend]
        const px = mix(heroX + r * 0.52, target.x, t)
        const py =
          mix(heroY - r * 1.02, target.mouth, t) - (reduced ? 0 : r * Math.sin(t * Math.PI) * 1.13)
        sprite(flight.kind, px, py, r * 0.81, r * 0.81, 0.5, reduced ? 0 : t * 0.6)
      } else if (run.bag[0]) {
        sprite('basket', heroX + r * 1.03, heroY + r * 0.05, r * 0.83, r * 0.72)
        sprite(run.bag[0], heroX + r * 1.03, heroY - r * 0.67, r * 0.51, r * 0.51, 0.5)
      }
    }
    if (!reduced) {
      for (let i = 0; i < 5; i++) {
        const t = (run.age * 0.45 + i * 0.23) % 1
        sprite(
          'spark',
          x + r * (i - 1.35) * 0.92,
          y - r * (2.05 + t * 2.48),
          r * 0.24,
          r * 0.24,
          0.5,
          t * 1.2,
          Math.sin(t * Math.PI) * energy * 0.74,
        )
      }
    }
  }

  return ({ at, kind }: Finale, frame: FinaleFrame) => {
    const { heroHeight: h, metres, reduced, xAt, groundAt, width } = frame
    const x = xAt(at)
    if (x < -metres * 2 || x > width + metres * 2) return
    const y = groundAt(at)
    if (kind === 'paperParty') return
    if (
      kind === 'party' ||
      kind === 'lanternParty' ||
      kind === 'factoryParty' ||
      kind === 'shadowBow' ||
      kind === 'mammoth'
    ) {
      party(at, x, y, frame, kind !== 'party')
      return
    }

    const night = kind === 'observatory'
    const departure = run.travel?.kind === (night ? 'rocket' : 'drill') ? run.travelProgress : 0
    const pulse = reduced ? 0.59 : 0.57 + Math.sin(run.age * 3.1) * 0.16
    glimmer(
      x,
      y - h * 0.78,
      h * 1.91,
      night ? '#a5b4ff97' : '#ffc27a8a',
      night ? '#aaa6ff00' : '#ffc27a00',
      pulse,
    )
    contactShadow(x, y + 1, h * 1.31, 0.44)
    sprite(kind, x, y + h * 0.095, metres * (night ? 2.52 : 2.9), h * (night ? 2.48 : 2.16), 1)
    if (night) {
      glimmer(x + h * 0.96, y - h * 2.13, h * 0.47, '#e7e7ff9f', '#e7e7ff00', pulse)
    } else {
      for (const side of [-1, 1]) {
        const flicker = reduced ? pulse : pulse + 0.16 * Math.sin(run.age * 6.1 + side)
        glimmer(x + side * h * 0.85, y - h * 1.08, h * 0.45, '#ffd08ec4', '#ffd08e00', flicker)
      }
    }
    if (reduced) return
    for (let i = 0; i < 5; i++) {
      const t = (run.age * (night ? 0.42 : 0.66) + i * 0.2) % 1
      const px =
        x +
        h * (night ? 0.55 + t * 0.71 + (i % 2) * 0.22 : (i - 2) * 0.43 + Math.sin(t * 3.9) * 0.21)
      const py = y - h * (night ? 1.74 + t * 0.96 : 0.24 + t * 1.63)
      const scale = h * (0.13 + (i % 2) * 0.08)
      sprite(
        i === 2 && !night ? 'crystal' : 'spark',
        px,
        py,
        scale,
        scale,
        0.5,
        t * 0.95,
        Math.sin(t * Math.PI) * (0.62 + departure * 0.3),
      )
    }
  }
}
