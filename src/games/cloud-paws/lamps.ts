import { contains } from './course'
import type { Lamp, RoutePath, Track } from './course'

/** How long a shadow takes to grow; it carries weight only once it has finished. */
export const SHADOW_REVEAL = 0.42
/** How far ahead of a lamp its button appears, and how far past it stays. */
/** After this long beside an unlit lamp, the game nudges the child towards its button. */
export const LAMP_NUDGE_SECONDS = 2.5
export const LAMP_REACH = { ahead: 1.6, behind: 0.8 } as const

/** Which lamps this run has switched on. A lamp never switches off again. */
export class LampBoard {
  private readonly lit = new Map<Lamp, number>()

  light(lamp: Lamp, age: number): boolean {
    if (this.lit.has(lamp)) return false
    this.lit.set(lamp, age)
    return true
  }

  isLit(lamp: Lamp): boolean {
    return this.lit.has(lamp)
  }

  /** 0 before the lamp is on, rising to 1 as its shadow finishes growing. */
  reveal(lamp: Lamp, age: number): number {
    const at = this.lit.get(lamp)
    if (at === undefined) return 0
    return Math.max(0, Math.min(1, (age - at) / SHADOW_REVEAL))
  }

  isSolid(lamp: Lamp, age: number): boolean {
    return this.reveal(lamp, age) >= 1
  }

  /** The path's own tracks plus every shadow that has finished growing. */
  solidTracks(path: RoutePath, age: number): Track[] {
    const lamps = path.lamps
    if (!lamps?.length) return path.tracks
    return path.tracks.concat(
      lamps.filter((lamp) => this.isSolid(lamp, age)).flatMap(({ shadows }) => shadows),
    )
  }
}

/** The unlit lamp whose button the runner can reach from where they stand. */
export function lampInReach(
  path: RoutePath,
  board: LampBoard,
  at: number,
  footing: Track | null,
): Lamp | null {
  return (
    path.lamps?.find(
      (lamp) =>
        !lamp.demo &&
        !board.isLit(lamp) &&
        // A hop above the lamp's deck keeps the button, so it does not blink under a tapping finger.
        (footing === lamp.track || (footing === null && contains(lamp.track, at))) &&
        at >= lamp.at - LAMP_REACH.ahead &&
        at <= lamp.at + LAMP_REACH.behind,
    ) ?? null
  )
}
