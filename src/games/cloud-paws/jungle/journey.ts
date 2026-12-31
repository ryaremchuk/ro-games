import { clamp } from '../course'

export const stops = [7, 17, 41, 52, 63] as const
export const snakes = [3.8, 12, 21, 26, 31, 35, 46, 56, 60]
export type Player = 0 | 1
export type Action = 'jump' | 'boost' | 'reach' | 'catch' | 'peel' | 'give' | 'key' | 'wait'
export type Cue = Action | 'bump' | 'win' | 'go' | 'reward' | 'ring' | 'clear'
export const players = [0, 1] as const
export const spacing = 0.82
const runner = () => ({
  distance: 0,
  walking: false,
  moving: false,
  jump: 0,
  stun: 0,
  unlocked: false,
})

export class Journey {
  team = [runner(), runner()]
  time = 0
  intro = true
  stop = 0
  step = 0
  age = 0
  ready = false
  celebrating = false
  finished = false
  private cue: (sound: Cue) => void

  constructor(cue: (sound: Cue) => void) {
    this.cue = cue
  }

  get at() {
    return stops[this.stop]
  }
  get progress() {
    return Math.min(...this.team.map((p) => p.distance))
  }
  get sprint() {
    return this.progress >= 23 && this.progress < 34
  }
  get rain() {
    return clamp(Math.min(this.progress - 36, 48 - this.progress) / 2)
  }
  get speed() {
    return this.sprint ? 3.1 : 1.5 - 0.65 * this.rain
  }
  get monkey() {
    return this.stop === 1 || this.stop === 2
  }
  get lead(): Player {
    return this.stop === 0 || this.stop === 2 ? 1 : 0
  }
  get throwProgress() {
    return (this.age % 2.2) / 1.55
  }
  nearSnake(i: Player) {
    const p = this.team[i]
    return (
      p.walking &&
      !p.jump &&
      snakes.some((at) => {
        const until = (at - p.distance - i * spacing) / this.speed
        return until > 0 && until < 0.76
      })
    )
  }
  get keys() {
    return Number(this.stop > 1) + Number(this.stop > 2)
  }

  skip() {
    if (!this.intro) return
    this.intro = false
    this.age = 0
  }

  action(i: Player): Action {
    if (this.celebrating || this.finished || this.intro) return 'wait'
    if (!this.ready) return this.team[i].distance < this.at ? 'jump' : 'wait'
    if (this.stop === 4) return this.team[i].unlocked ? 'wait' : 'key'
    if ((this.step % 2 === 0) !== (i === this.lead)) return 'wait'
    if (!this.monkey) return this.step === 0 ? 'boost' : 'reach'
    return this.step === 0 ? 'catch' : this.step === 1 ? 'peel' : 'give'
  }

  walk(i: Player) {
    const p = this.team[i]
    if (this.intro || p.distance >= this.at || this.finished) return
    p.walking = !p.walking
    if (p.walking) this.cue('go')
  }

  act(i: Player) {
    const p = this.team[i]
    const action = this.action(i)
    if (action === 'wait') return
    if (action === 'jump') {
      if (p.jump > 0 || p.stun > 0) return
      p.jump = 0.82
    } else if (action === 'key') {
      p.unlocked = true
      if (this.team.every((p) => p.unlocked)) this.celebrating = true
    } else {
      // Catch on the way down. Early taps keep the paws open until the fruit arrives.
      if (action === 'catch' && this.throwProgress < 0.84) {
        this.catchArmed = true
        return
      }
      this.step++
      this.celebrating = action === 'reach' || action === 'give'
    }
    this.cue(action)
    if (action !== 'jump') this.age = 0
  }
  catchArmed = false

  tick(dt: number) {
    this.time += dt
    this.age += dt
    if (this.intro) {
      if (this.age >= 4.6) this.skip()
      return
    }
    if (this.finished) return
    if (this.celebrating) {
      if (this.stop === 4) {
        if (this.age > 1.1) {
          this.finished = true
          this.cue('win')
        }
      } else {
        if (this.age >= 0.65 && this.age - dt < 0.65) this.cue(this.monkey ? 'reward' : 'ring')
        if (this.age > 2.15) {
          this.stop++
          this.step = 0
          this.ready = this.celebrating = false
          this.age = 0
        }
      }
      return
    }
    if (this.ready) {
      if (this.catchArmed && this.throwProgress >= 0.84) {
        this.catchArmed = false
        this.act(this.lead)
      }
      return
    }
    // The two tracks share a camera. A waiting friend resumes automatically.
    const [a, b] = this.team
    const limits = [b.distance + 0.32, a.distance + 1.18]
    const speed = this.speed
    for (const i of players) {
      const p = this.team[i]
      p.jump = Math.max(0, p.jump - dt)
      p.stun = Math.max(0, p.stun - dt)
      const before = p.distance
      if (p.walking && !p.stun) p.distance = Math.min(this.at, limits[i], before + dt * speed)
      p.moving = p.distance > before
      if (p.distance === this.at) p.walking = false
      for (const x of snakes) {
        const hit = x - spacing * i
        if (before < hit && p.distance >= hit) {
          if (p.jump > 0.05 && p.jump < 0.79) this.cue('clear')
          else {
            p.stun = 0.52
            this.cue('bump')
          }
        }
      }
    }
    if (this.progress === this.at) {
      for (const p of this.team) {
        p.jump = 0
        p.moving = false
      }
      this.ready = true
      this.age = 0
    }
  }
}
