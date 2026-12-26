import type { ControlMode } from '../run'

export type Route = 'garden' | 'whale' | 'balloon' | 'forest' | 'river'
export type Phase =
  'ready' | 'move' | 'choose' | 'depart' | 'prize' | 'return' | 'fall' | 'retry' | 'finish'
export type Sound =
  | 'start'
  | 'jump'
  | 'double'
  | 'spring'
  | 'star'
  | 'gate'
  | 'save'
  | 'fall'
  | 'choose'
  | 'reward'
  | 'finish'
  | 'fly'
export const hubs = [44, 268]
export const branches: Route[] = ['whale', 'balloon', 'forest', 'river']
export const routeNames = ['Небесний кит', 'Повітряна куля', 'Грибний ліс', 'Підземна ріка']
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const ease = (v: number) => {
  v = clamp(v, 0, 1)
  return v * v * (3 - 2 * v)
}
export const flying = (route: Route) => route === 'whale' || route === 'balloon'
export const length = (route: Route) => (route === 'garden' ? 480 : 180)
export const checks = (route: Route) =>
  route === 'garden' ? [0, 44, 100, 160, 216, 268, 328, 388, 436] : [0, 60, 120]
export const holes = (route: Route) =>
  route === 'garden'
    ? [84, 138, 201, 253, 311, 360, 413, 464]
    : route === 'forest'
      ? [35, 88, 146]
      : []
export const critters = (route: Route) =>
  route === 'garden'
    ? [22, 72, 115, 182, 232, 295, 342, 377, 403, 448]
    : route === 'forest'
      ? [18, 50, 75, 106, 132, 164]
      : route === 'river'
        ? [34, 76, 100, 138, 160]
        : []
// Low garlands change the next tap into a slide. The gesture remains a single tap.
export const garlands = (route: Route) =>
  route === 'garden' ? [126, 192, 246, 320, 368, 427] : route === 'forest' ? [66, 116] : []
export const rings = [42, 57, 78, 94, 113, 137, 153, 166]
export const lanterns = [36, 46, 68, 86, 99, 129, 141, 159]
export const targetsInSky = (route: Route) =>
  route === 'balloon' ? lanterns : route === 'whale' ? rings : []
export const pads = (route: Route) =>
  route === 'forest' ? [31, 84, 142] : route === 'garden' ? [134, 356] : []
export const holeSize = (route: Route, d: number) => (pads(route).includes(d - 4) ? 2.5 : 1)
// Last safe instant for a tap accounts for the front face of the obstacle.
export const cueStart = (route: Route) =>
  route === 'balloon' ? 5.2 : route === 'whale' ? 4.8 : 3.1
export const obstacleX = (d: number, t: number) => Math.sin(t * 1.62 + d) * 1.24
export function width(route: Route, d: number) {
  if (route === 'garden' && hubs.some((h) => Math.abs(h + 3 - d) < 7)) return 6.9
  if (route === 'river') return 2.85
  return flying(route) ? 5.8 : 2.34
}
export const nearGate = (d: number) => hubs.findIndex((h) => d >= h - 1 && d <= h + 8)
// 4 world metres per second at standard pace. Track progress stays independent of the camera.
export class Journey {
  mode: ControlMode
  sound: (s: Sound) => void
  route: Route = 'garden'
  phase: Phase = 'ready'
  time = 0
  age = 0
  distance = 0
  x = 0
  y = 0
  vy = 0
  speed = 0
  heading = 0
  lateral = 0
  forward = 0
  held = false
  done = 0
  hub = 0
  branch = 0
  save = 0
  stars = 0
  collected = new Set<string>()
  outfits = [0, 0]
  wear = 0
  missed = new Map<string, number>()
  jumps = 0
  doubleAt = -10
  firedAt = -10
  ignited = new Map<number, number>()
  impact = false
  private buffer = 0
  private grace = 0
  duck = 0
  private failAt = 0
  private boosting = false
  private lastPad = -10
  private lastGate = -1
  private lastCheck = 0
  private previousSide = 0
  get auto() {
    return this.mode === 'auto'
  }
  get air() {
    return flying(this.route)
  }
  get steering() {
    return this.phase === 'move' && !this.auto
  }
  get orbit() {
    return this.route === 'balloon' && this.distance < 28 && this.auto
  }
  get party() {
    return this.phase === 'prize' || this.phase === 'finish'
  }
  get reward() {
    return this.outfits[this.wear]
  }
  get returned() {
    return this.previousSide
  }
  constructor(mode: ControlMode, fn: (s: Sound) => void) {
    this.mode = mode
    this.sound = fn
    if (!this.auto) this.phase = 'move'
  }
  private enter(p: Phase, s?: Sound) {
    this.phase = p
    this.age = 0
    if (s) this.sound(s)
  }
  release() {
    this.forward = this.lateral = 0
    this.held = false
    this.buffer = 0
  }
  setMode(mode: ControlMode) {
    this.release()
    this.mode = mode
    if (this.auto) this.x = clamp(this.x, -2.2, 2.2)
    if (!this.auto && ['choose', 'retry', 'ready'].includes(this.phase)) this.enter('move')
    if (this.auto && this.route === 'garden' && this.phase === 'move') {
      const g = nearGate(this.distance)
      if (g >= 0 && this.distance <= hubs[g] + 4) {
        this.distance = hubs[g]
        this.hub = g
        this.x = this.y = this.vy = this.jumps = 0
        this.enter('choose', 'choose')
      }
    }
  }
  tap() {
    if (this.phase === 'ready' || this.phase === 'retry') {
      this.enter('move', 'start')
      return
    }
    if (this.phase !== 'move') return
    if (
      !this.jumps &&
      garlands(this.route).some((a) => a - this.distance < 5.2 && a - this.distance > -0.6)
    ) {
      this.duck = 1.57
      this.sound('fly')
      return
    }
    this.held = true
    if (!this.air && this.jumps >= 2) return
    // Two touch events can arrive within one render frame on a slow device.
    this.buffer = Math.min(2, this.buffer + 1)
  }
  pick(side: number) {
    if (this.phase !== 'choose') return
    this.lastGate = this.hub
    if (!side) {
      this.enter('move', 'start')
      return
    }
    this.depart(this.hub, side)
  }
  private depart(g: number, side: number) {
    this.lastGate = g
    this.hub = g
    this.branch = g * 2 + (side > 0 ? 1 : 0)
    this.previousSide = side
    this.release()
    this.enter('depart', 'fly')
  }
  private place(route: Route, d: number) {
    this.route = route
    this.distance = this.save = this.lastCheck = d
    this.x = this.y = this.vy = this.heading = this.speed = 0
    this.duck = this.jumps = 0
    this.doubleAt = -10
    this.impact = false
    this.release()
    this.lastPad = -10
    this.grace = 0
    this.boosting = false
  }
  private fall(at: number, impact = false) {
    this.impact = impact
    this.failAt = at
    this.release()
    this.enter('fall', 'fall')
  }
  key(d: number) {
    return this.route + ':' + d
  }
  assisted(at: number) {
    return this.auto && (this.missed.get(this.key(at)) ?? 0) >= 2
  }
  private collect(d: number, ring = false) {
    const key = this.key(d)
    if (this.collected.has(key)) return
    this.collected.add(key)
    this.stars += ring ? 3 : 1
    this.sound(ring ? 'gate' : 'star')
  }
  advance(dt: number) {
    for (let left = dt; left > 0; left -= 1 / 90) this.step(Math.min(1 / 90, left))
  }
  private step(dt: number) {
    this.time += dt
    this.age += dt
    switch (this.phase) {
      case 'depart':
        if (this.age >= 1.8) {
          this.place(branches[this.branch], 0)
          this.enter('move', 'start')
        }
        return
      case 'prize':
        if (this.age >= 3.2) {
          this.place('garden', hubs[this.hub])
          this.enter('return', 'fly')
        }
        return
      case 'return':
        if (this.age >= 1.55) {
          this.release()
          this.enter(this.auto ? 'choose' : 'move', 'choose')
        }
        return
      case 'fall':
        if (this.age >= 1.05) {
          const key = this.key(this.failAt)
          this.missed.set(key, (this.missed.get(key) ?? 0) + 1)
          this.place(this.route, this.save)
          this.enter(this.auto ? 'retry' : 'move')
        }
        return
      case 'move':
        break
      default:
        return
    }
    const route = this.route
    this.duck = Math.max(0, this.duck - dt)
    const before = this.distance
    const z = this.auto ? 1 : this.forward
    this.speed = this.auto ? 4 : 5.7 * Math.min(1, Math.hypot(this.lateral, z))
    if (this.auto) {
      this.x *= Math.exp(-6 * dt)
      this.heading = 0
    } else {
      this.x += this.lateral * dt * 5.7
      if (this.speed > 0.05) this.heading = Math.atan2(-this.lateral, z)
    }
    this.distance = clamp(before + (this.auto ? 4 : 5.7) * z * dt, 0, length(route))
    const d = this.distance
    if (route === 'garden') {
      const gate = nearGate(d)
      if (gate >= 0) {
        if (this.auto && gate !== this.lastGate && d >= hubs[gate]) {
          this.hub = gate
          this.distance = hubs[gate]
          this.save = this.lastCheck = this.distance
          this.y = this.vy = this.jumps = 0
          this.enter('choose', 'choose')
          return
        }
        if (!this.auto && Math.abs(this.x) > 3.45) {
          this.depart(gate, Math.sign(this.x))
          return
        }
      }
    }
    for (const c of checks(route)) {
      if (d >= c && c > this.lastCheck) {
        this.save = this.lastCheck = c
        this.sound('save')
      }
    }
    if (this.air || route === 'river') this.x = clamp(this.x, -width(route, d), width(route, d))
    const gap = holes(route).find((a) => Math.abs(d - a) < holeSize(route, a))
    const unsafe = gap !== undefined || Math.abs(this.x) > width(route, d)
    if (unsafe && this.jumps === 0 && this.grace <= 0) this.buffer = 0
    if (this.y <= 0 && !unsafe) this.grace = 0.105
    else this.grace -= dt
    const pad = pads(route).find((a) => Math.abs(d - a) < 0.58)
    if (pad === undefined) this.lastPad = -10
    if (pad !== undefined && pad !== this.lastPad && (this.y < 0.6 || this.auto)) {
      this.lastPad = pad
      this.buffer = 0
      this.jumps = 1
      this.vy = 12
      this.boosting = true
      this.grace = 0
      this.sound('spring')
    } else if (this.buffer > 0 && (this.air || this.grace > 0 || this.jumps === 1)) {
      this.buffer--
      this.grace = 0
      if (this.air) {
        // The burner builds lift more slowly and stays aloft longer than the whale.
        this.vy = route === 'balloon' ? Math.min(4.5, Math.max(3.65, this.vy + 2.8)) : 5.4
        if (route === 'balloon') {
          this.firedAt = this.time
          const lantern = lanterns.find((a) => a - d <= cueStart(route) && a - d >= -1)
          if (lantern !== undefined && !this.ignited.has(lantern)) {
            this.ignited.set(lantern, this.time)
            this.collect(lantern, true)
          }
        }
        this.sound('fly')
      } else {
        this.jumps++
        if (this.jumps === 2) {
          this.doubleAt = this.time
          this.vy = this.boosting && this.vy > 5.85 ? this.vy : clamp(this.vy + 1.75, 5.85, 8)
          this.sound('double')
        } else {
          this.vy = 6.1
          this.sound('jump')
        }
        this.boosting = false
      }
    }
    if (this.jumps === 2 || this.air) this.buffer = 0
    this.vy -=
      dt *
      (route === 'balloon'
        ? 3.65
        : this.air
          ? 7.4
          : this.boosting
            ? 11.2
            : this.held && !this.auto && this.vy > 0
              ? 8.1
              : 11.4)
    this.y += this.vy * dt
    if (this.air && d > length(route) - 9) {
      // Glide down to the mooring, even if the last lift was late.
      this.y = Math.min(this.y, 3.4 * ease((length(route) - d) / 9))
      if (this.y === 0) this.vy = 0
    }
    if (this.air && this.y > 3.4) {
      this.y = 3.4
      this.vy = Math.min(0, this.vy)
    }
    if (this.y <= 0 && this.vy <= 0) {
      if (unsafe && !this.assisted(gap ?? -1)) {
        if (this.grace <= 0) {
          this.fall(gap ?? -1)
          return
        }
      }
      this.y = this.vy = this.jumps = 0
      this.boosting = false
    }
    for (const a of garlands(route)) {
      if (Math.abs(a - d) < 0.34 && this.y < 1.85 && this.duck <= 0 && !this.assisted(a)) {
        this.fall(a, true)
        return
      }
    }
    for (const a of critters(route)) {
      if (
        Math.abs(a - d) < 0.52 &&
        Math.abs(obstacleX(a, this.time) - this.x) < 0.94 &&
        this.y < 0.72 &&
        !this.assisted(a)
      ) {
        this.fall(a, true)
        return
      }
    }
    const star = Math.round(d / 8) * 8
    if (
      star >= (this.air ? 32 : 8) &&
      star < length(route) &&
      Math.abs(star - d) < 0.68 &&
      Math.abs(this.x) < 1.2
    )
      this.collect(star)
    if (route === 'whale')
      for (const r of rings)
        if (Math.abs(d - r) < 1 && Math.abs(this.x) < 1.86 && this.y > 0.6) this.collect(r, true)
    if (d >= length(route)) {
      this.y = this.vy = 0
      this.release()
      if (route === 'garden') this.enter('finish', 'finish')
      else {
        this.done |= 1 << this.branch
        this.wear = this.hub
        const pair = (this.done >> (this.hub * 2)) & 3
        this.outfits[this.wear] = pair === 3 ? 2 : 1
        this.enter('prize', 'reward')
      }
    }
  }
}
