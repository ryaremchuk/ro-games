import { mix, smooth } from './course'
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
// Four complete costumes share two physical weights. Later banks change the
// silhouette without changing jump timing or the drift-breaking threshold.
const radii = [0.57, 0.73, 0.855, 0.98] as const
const growSeconds = 0.32

/** The snowball's size and its own momentum along the path; walking takes over when it sheds. */
export class Snowball {
  private active = false
  private readonly banks = new Set<number>()
  private changedAt = -1
  private turn = 0
  speed = 0
  /** A lane left with a jump is not re-entered until the runner leaves it. */
  shedFrom: SnowLane | null = null
  readonly smashed = new Set<Drift>()

  get rolling(): boolean {
    return this.active
  }

  get size(): RollSize | null {
    if (!this.active) return null
    return this.layer === 0 ? 'small' : 'large'
  }

  get layer(): number {
    return this.banks.size
  }

  hasBank(at: number) {
    return this.banks.has(at)
  }

  start(speed: number, age: number): void {
    this.active = true
    this.speed = speed
    this.changedAt = age
    this.turn = 0
  }

  grow(age: number, bank: number): boolean {
    if (!this.active || this.banks.has(bank) || this.layer >= radii.length - 1) return false
    this.banks.add(bank)
    this.changedAt = age
    return true
  }

  stop(shedFrom: SnowLane | null = null): void {
    this.active = false
    this.banks.clear()
    this.speed = 0
    this.shedFrom = shedFrom
  }

  growth(age: number) {
    return smooth((age - this.changedAt) / growSeconds)
  }

  radius(age: number, reduced = false) {
    const target = radii[this.layer]
    return reduced ? target : mix(radii[this.layer - 1] ?? 0.48, target, this.growth(age))
  }

  // Integrate actual signed travel. Dividing the absolute world position by
  // a changing radius would snap the pattern backwards on every new coat.
  rollBy(distance: number, age: number) {
    this.turn += distance / this.radius(age)
  }

  frame(pixelsPerUnitOverHeight: number) {
    // Six identical petals, 16 baked frames in each sixth of a revolution.
    const phase = Math.round((this.turn * pixelsPerUnitOverHeight * 96) / (2 * Math.PI))
    return ((phase % 16) + 16) % 16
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
