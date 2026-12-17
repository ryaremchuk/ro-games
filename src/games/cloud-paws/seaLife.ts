import { clamp, smooth } from './course'
import type { RoutePath } from './course'

type Scene = NonNullable<RoutePath['seaLife']>
type SwimPose = { at: number; y: number; facing: 1 | -1; direction: 1 | -1; age: number }
const followDelay = 0.13
const followGap = 0.24

function behind(pose: SwimPose): SwimPose {
  return { ...pose, at: pose.at - pose.facing * pose.direction * followGap }
}

export class SeaLife {
  follower: SwimPose
  reunitedAt: number | null = null
  private readonly scene: Scene
  private readonly trail: SwimPose[] = []
  private readonly nearCorals = new Map<number, number>()
  private pulses: { at: number; age: number; strong: boolean }[] = []

  constructor(scene: Scene, pose: SwimPose) {
    this.scene = scene
    this.follower = behind(pose)
  }

  pulse(at: number, age: number, strong: boolean): void {
    this.pulses.push({ at, age, strong })
  }

  coralLight(at: number, age: number): number {
    let light = 0.84 * (1 - smooth((age - (this.nearCorals.get(at) ?? -10)) / 1.3))
    for (const pulse of this.pulses) {
      const distance = Math.abs(at - pulse.at)
      const reach = pulse.strong ? 3.3 : 1.75
      if (distance > reach) continue
      const wave = age - pulse.age - distance * 0.19
      const glow = smooth(wave / 0.13) * (1 - smooth((wave - 0.13) / 0.92))
      light = Math.max(light, glow * (1 - (distance / reach) * 0.35))
    }
    return clamp(light)
  }

  advance(pose: SwimPose, nearReef: boolean): boolean {
    this.pulses = this.pulses.filter((pulse) => pose.age - pulse.age < 1.8)
    if (nearReef) {
      for (const coral of this.scene.corals) {
        if (Math.abs(coral.at - pose.at) < 0.63 && Math.abs(coral.y - pose.y) < 0.41) {
          this.nearCorals.set(coral.at, pose.age)
        }
      }
    }

    this.trail.push(pose)
    while (this.trail.length > 1 && this.trail[1].age <= pose.age - followDelay) this.trail.shift()
    const target = behind(this.trail[0])
    const dt = Math.min(0.064, pose.age - this.follower.age)
    const swim = (from: number, to: number, speed: number) =>
      from + Math.sign(to - from) * Math.min(Math.abs(to - from), dt * speed)
    this.follower = {
      ...target,
      at: swim(this.follower.at, target.at, 4.5),
      y: swim(this.follower.y, target.y, 3.2),
      age: pose.age,
    }

    if (!nearReef || this.reunitedAt !== null || this.follower.at < this.scene.turtle.home - 0.7)
      return false
    this.reunitedAt = pose.age
    return true
  }

  rejoin(pose: SwimPose): void {
    this.trail.length = 0
    this.follower = behind(pose)
  }
}
