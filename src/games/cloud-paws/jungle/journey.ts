import { entrance, exit, approachSpeed, spacing, delay, ride, ridePose } from './coaster'
import { clamp, mix, smooth } from '../course'
import { Trail, type Way, flags, forks, milestones, rainStart, rainEnd } from './trail'

export type Player = 0 | 1
export type Action = 'jump' | 'bark' | 'boost' | 'reach' | 'catch' | 'peel' | 'key' | 'wait'
export type Cue = Action | 'bump' | 'win' | 'reward' | 'ring' | 'clear' | 'flag' | 'fall'
export const players = [0, 1] as const

const runner = () => ({
  height: 0,
  velocity: 0,
  upper: false,
  air: false,
  grace: 0,
  stun: 0,
  unlocked: false,
})
const gravity = 7.6
const rescueTime = 2.25

export class Journey {
  team = players.map(() => runner())
  readonly main = new Trail()
  trail = this.main
  forkIndex = 0
  transfer = 0
  private departure = 0
  choice = false

  rideTime: number | null = null
  rider(i: Player) {
    return this.rideTime === null ? null : ridePose(this.rideTime + i * delay(this.rideTime))
  }
  time = 0
  intro = true
  stop = 0
  step = 0
  age = 0
  ready = false
  celebrating = false
  finished = false
  progress = 0
  checkpoint = 0
  rescue = 0
  private fallAt = 0
  private cue: (sound: Cue) => void
  constructor(cue: (sound: Cue) => void) {
    this.cue = cue
  }

  get at() {
    return milestones[this.stop]
  }
  get sprint() {
    return this.trail.sprinting(this.progress)
  }
  get rain() {
    return this.trail.trip
      ? 0
      : clamp(Math.min(this.progress - rainStart, rainEnd - this.progress) / 2)
  }
  get speed() {
    if (this.ready && !this.celebrating) return 0.72
    if (this.trail.pipe(this.progress)) return 6.6
    if (this.trail.turbo(this.progress)) return approachSpeed
    if (this.trail.trip) return this.trail.trip === 'snakes' ? 1.8 : 3.4
    return this.sprint ? 3.1 : 1.5 - 0.55 * this.rain
  }
  get monkey() {
    return this.stop === 1 || this.stop === 2
  }
  get lead(): Player {
    return this.stop === 0 || this.stop === 2 ? 1 : 0
  }
  get throwProgress() {
    return clamp(this.age / 0.85)
  }
  get keys() {
    return Number(this.stop > 1) + Number(this.stop > 2)
  }
  get moving() {
    return (
      !this.intro &&
      !this.choice &&
      !this.transfer &&
      !this.rescue &&
      !this.finished &&
      (this.progress < this.at || (this.celebrating && this.stop !== 4))
    )
  }
  get nextFork() {
    return this.trail.trip ? Infinity : (forks[this.forkIndex]?.at ?? Infinity)
  }
  position(i: Player) {
    // The puppy reaches the sign first and waits there for the bunny.
    return (
      this.rider(i)?.x ??
      (i === 0 ? this.progress : Math.min(this.progress + spacing, this.nextFork + 0.46))
    )
  }
  choose(way: Way) {
    if (!this.choice) return
    this.departure = this.progress
    this.trail = new Trail(forks[this.forkIndex++][way])
    this.progress = this.trail.start
    this.land()
    this.choice = false
    this.cue('clear')
  }
  // A side trail has its own coordinates. The main flag and encounters are
  // untouched until both friends descend just beyond the original sign.
  private returnToSign(dt: number) {
    this.transfer = Math.max(0, this.transfer - dt)
    if (this.transfer <= 0.7 && this.trail.trip) {
      this.trail = this.main
      this.progress = this.departure + 0.18
    }
    for (const i of players) {
      const p = this.team[i]
      p.air = true
      p.height =
        this.trail.elevation(this.position(i)) +
        1.85 * smooth(1 - Math.abs(this.transfer - 0.7) / 0.7)
    }
    if (!this.transfer) this.land()
  }
  // Use the same moving head for drawing, hints, barking and crossing tests.
  snakeX(at: number, progress = this.progress) {
    if (!this.trail.crawlers.includes(at)) return at
    return at + 1.55 * (smooth((at - progress + 1.2) / 4) - 0.5)
  }
  snakeRise(at: number) {
    const scared = this.trail.scared.get(at)
    if (scared !== undefined) return 1 - smooth((this.time - scared) / 0.38)
    if (this.trail.crawlers.includes(at)) return 1
    const distance = at - this.position(1)
    return smooth((2.55 - distance) / 1.1)
  }
  get nearby() {
    const x = this.position(1)
    return this.trail.snakes.find((at) => {
      const distance = this.snakeX(at) - x
      const range =
        Math.min(1.55, this.speed * 0.88) + (this.trail.crawlers.includes(at) ? 0.36 : 0)
      return !this.trail.scared.has(at) && distance > -0.14 && distance < range
    })
  }
  jumpHint(i: Player) {
    const p = this.team[i]
    if (this.action(i) !== 'jump' || p.air || p.upper) return false
    const x = this.position(i)
    const soon = (at: number) => at > x && at - x < 0.58 * this.speed
    return (
      this.trail.gaps.some(([a]) => soon(a)) ||
      this.trail.branches.some(([a]) => !this.trail.overWater(a) && soon(a)) ||
      this.trail.snakes.some((at) => !this.trail.scared.has(at) && soon(this.snakeX(at)))
    )
  }
  skip() {
    if (!this.intro) return
    this.intro = false
    this.age = 0
    this.land()
  }
  private land() {
    for (const i of players) {
      const p = this.team[i]
      p.height = this.trail.elevation(this.position(i))
      p.velocity = p.stun = p.grace = 0
      p.air = p.upper = false
    }
  }

  action(i: Player): Action {
    if (this.finished || this.intro || this.rescue || this.choice || this.transfer) return 'wait'
    if (this.rideTime !== null || this.trail.pipe(this.position(i))) return 'wait'
    if (!this.ready || (this.celebrating && this.stop !== 4))
      return i === 1 && this.nearby !== undefined ? 'bark' : 'jump'
    if (this.stop === 4) return this.team[i].unlocked ? 'wait' : 'key'
    if ((this.step === 0) !== (i === this.lead)) return 'wait'
    if (!this.monkey) return this.step === 0 ? 'boost' : 'reach'
    return this.step === 0 ? 'catch' : 'peel'
  }

  act(i: Player) {
    const p = this.team[i],
      action = this.action(i)
    if (action === 'wait') return
    if (action === 'bark') {
      const at = this.nearby
      if (at !== undefined) this.trail.scared.set(at, this.time)
    } else if (action === 'jump') {
      if (p.air && !p.grace) return
      p.air = true
      p.grace = 0
      p.velocity = 4.45
    } else if (action === 'key') {
      p.unlocked = true
      if (this.team.every((p) => p.unlocked)) this.celebrating = true
    } else {
      this.step++
      this.celebrating = this.step === 2
    }
    this.cue(action)
    if (action !== 'jump' && action !== 'bark') this.age = 0
  }

  private move(i: Player, dt: number, before: number) {
    const p = this.team[i],
      x = this.position(i)
    const high = this.trail.branchHeight(x)
    const base = this.trail.overWater(x) ? -Infinity : this.trail.elevation(x)
    if (this.trail.pipe(x)) {
      p.upper = p.air = false
      p.velocity = 0
      p.height = base
      return
    }
    p.stun = Math.max(0, p.stun - dt)
    if (!p.air) {
      const y = p.upper ? high : base
      if (Number.isFinite(y)) p.height = y
      else {
        p.air = true
        p.grace = 0.16
      }
    }
    if (p.air) {
      p.grace = Math.max(0, p.grace - dt)
      const from = p.height
      p.velocity -= gravity * dt
      p.height += p.velocity * dt
      // One-way platforms catch descending feet, never a head underneath.
      const floor = Number.isFinite(high) && from >= high ? high : base
      if (p.velocity <= 0 && p.height <= floor) {
        p.height = floor
        p.air = false
        p.velocity = p.grace = 0
        p.upper = floor === high
        if (p.upper) this.cue('clear')
      }
    }
    for (const at of this.trail.snakes) {
      if (this.trail.scared.has(at)) continue
      if (before + i * spacing < this.snakeX(at, before) && x >= this.snakeX(at)) {
        if (p.height - this.trail.elevation(x) > 0.14) this.cue('clear')
        else {
          p.stun = 0.38
          this.cue('bump')
        }
      }
    }
  }

  private returnTogether(dt: number) {
    this.rescue = Math.max(0, this.rescue - dt)
    const t = rescueTime - this.rescue
    this.progress = mix(this.fallAt, this.checkpoint, smooth((t - 0.38) / 1.4))
    for (const i of players) {
      const p = this.team[i]
      const dock = this.trail.elevation(this.checkpoint + i * spacing)
      p.height =
        t < 0.5
          ? mix(p.height, 1.02, Math.min(1, dt * 12))
          : mix(1.02, dock, smooth((t - 1.74) / 0.51))
    }
    if (!this.rescue) this.land()
  }

  // Route progress stays monotone while physical x reverses at each loop.
  private rideStep(dt: number) {
    if (this.rideTime === null) {
      if (
        !this.trail.hasRide ||
        this.progress >= exit ||
        this.progress + dt * approachSpeed < entrance - 2
      )
        return false
      this.rideTime = (this.progress - entrance) / approachSpeed
    }
    this.rideTime += dt
    if (this.rideTime >= ride.duration) {
      this.progress = exit + (this.rideTime - ride.duration) * approachSpeed
      this.rideTime = null
      this.land()
      return true
    }
    this.progress = ridePose(this.rideTime).focus
    for (const i of players) {
      const p = this.team[i]
      const pose = ridePose(this.rideTime + i * delay(this.rideTime))
      if (pose.kind === 'approach') {
        const target = this.trail.elevation(pose.x)
        p.height = mix(
          p.height,
          target,
          clamp((dt * approachSpeed) / Math.max(0.01, entrance - pose.x)),
        )
      } else p.height = pose.y
      p.velocity = p.grace = 0
      p.upper = false
      p.air = pose.kind === 'flight'
    }
    return true
  }
  tick(dt: number) {
    this.time += dt
    this.age += dt
    if (this.intro) {
      if (this.age >= 4.6) this.skip()
      return
    }
    if (this.finished || this.choice) return
    if (this.transfer) {
      this.returnToSign(dt)
      return
    }
    if (this.rescue) {
      this.returnTogether(dt)
      return
    }

    // Offer both actions on approach. Only wait at the obstacle if a tap is missing.
    // Reward animations play during movement and never require a restart tap.
    if (this.celebrating) {
      if (this.stop === 4) {
        if (this.age > 1.1) {
          this.finished = true
          this.cue('win')
        }
        return
      }
      if (this.age >= 0.46 && this.age - dt < 0.46) this.cue(this.monkey ? 'reward' : 'ring')
      if (this.age > 1.45) {
        this.stop++
        this.step = 0
        this.ready = this.celebrating = false
        this.age = 0
      }
    }
    if (this.rideStep(dt)) return
    const before = this.progress
    this.progress = Math.min(
      this.nextFork,
      this.trail.trip ? this.trail.end : this.celebrating ? Infinity : this.at,
      before + dt * this.speed,
    )
    for (const i of players) this.move(i, dt, before)
    if (this.trail.trip) {
      if (this.progress >= this.trail.end) {
        this.transfer = 1.4
        this.cue('reward')
      }
      return
    }
    if (
      players.some((i) => this.trail.overWater(this.position(i)) && this.team[i].height < -0.78)
    ) {
      this.fallAt = this.progress
      this.rescue = rescueTime
      for (const p of this.team) {
        p.air = true
        p.upper = false
      }
      this.cue('fall')
      return
    }
    for (const flag of flags) {
      if (this.progress >= flag && flag > this.checkpoint) {
        this.checkpoint = flag
        this.cue('flag')
      }
    }
    if (this.progress === this.nextFork) {
      this.land()
      this.choice = true
    }
    if (!this.ready && this.progress >= this.at - (this.stop === 4 ? 0 : 1.35)) {
      this.ready = true
      this.age = 0
    }
  }
}
