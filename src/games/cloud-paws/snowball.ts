import type { Drift, SnowLane } from './course'

export type RollSize = 'small' | 'large'

/** Speed limits, units per second, for each size of ball. */
export const rollLimits = {
  small: { cruise: 1.25, max: 1.6, climb: 1.7 },
  large: { cruise: 1.5, max: 1.95, climb: 2.5 },
} as const
const manualAccel = 1.8
const brake = 2.4
const turnBelow = 0.15
const autoFloor = 0.55
/** A layer grows over this time; the painter uses it for the swell. */
export const GROW_SECONDS = 0.18

/** The snowball's size and its own momentum along the path; walking takes over when it sheds. */
export class Snowball {
  size: RollSize | null = null
  speed = 0
  grownAt = -1
  /** A lane left with a jump is not re-entered until the runner leaves it. */
  shedFrom: SnowLane | null = null
  readonly smashed = new Set<Drift>()

  get rolling(): boolean {
    return this.size !== null
  }

  start(speed: number): void {
    this.size = 'small'
    this.speed = speed
  }

  grow(age: number): boolean {
    if (this.size !== 'small') return false
    this.size = 'large'
    this.grownAt = age
    return true
  }

  stop(shedFrom: SnowLane | null = null): void {
    this.size = null
    this.speed = 0
    this.shedFrom = shedFrom
  }

  /**
   * Distance to move this step. `slope` is the rise per unit along the travel direction,
   * so downhill speeds the ball up and a climb slows a large ball more than a small one.
   * Manual input accelerates; letting go brakes; turning waits for a near stop.
   */
  advance(delta: number, slope: number, input: -1 | 0 | 1, auto: boolean): number {
    const size = this.size
    if (!size) return 0
    const limit = rollLimits[size]
    const pull = slope * limit.climb * delta
    if (auto) {
      this.speed += (limit.cruise - this.speed) * Math.min(1, delta * 2.5) - pull
      this.speed = Math.max(autoFloor, Math.min(limit.max, this.speed))
      return this.speed * delta
    }
    const moving = Math.sign(this.speed)
    if (input !== 0 && (moving === 0 || moving === input || Math.abs(this.speed) < turnBelow)) {
      this.speed += input * manualAccel * delta - pull
    } else if (Math.abs(this.speed) <= brake * delta) {
      // Letting go brakes to a stop, and the stop holds even on a slope.
      this.speed = 0
    } else {
      this.speed -= moving * brake * delta
    }
    this.speed = Math.max(-limit.max, Math.min(limit.max, this.speed))
    return this.speed * delta
  }
}

export const laneAt = (lanes: readonly SnowLane[] | undefined, at: number) =>
  lanes?.find((lane) => at >= lane.start && at <= lane.end) ?? null
