import { clamp, contains, elevationAt, mix, reverseMotion, smooth } from './course'
import type {
  Adventure,
  Course,
  GiftKind,
  Motion,
  Outfit,
  RoutePath,
  SecretKind,
  Track,
} from './course'
import type { AvatarForm } from './avatar'

export type Phase = 'ready' | 'running' | 'choice' | 'travel' | 'oops' | 'restart' | 'finish'
export type ControlMode = 'auto' | 'manual'
export type HorizontalDirection = -1 | 1
export type RunSignal =
  | 'start'
  | 'mode'
  | 'jump'
  | 'pickup'
  | 'checkpoint'
  | 'secret'
  | 'oops'
  | 'restart'
  | 'finish'
  | 'give'
  | 'cheer'
  | 'transfer'
  | 'choice'
  | 'outfit'

export interface RunEvent {
  signal: RunSignal
  announcement?: string
}

interface Location {
  path: RoutePath
  at: number
  y: number
  outfit: Outfit
}

type JourneyKind = 'wind' | 'pipe' | 'rocket' | 'drill' | Motion['kind']

interface Travel {
  kind: JourneyKind
  from: Location
  to: Location
  duration: number
  elapsed: number
  arc: number
  fromCamera: number
  toCamera: number
  motion?: Motion
}

export const INFLATE_SECONDS = 0.3
const tapJumpSpeed = 1.2
const tapJumpAirtime = 1.4 / tapJumpSpeed
const tapJumpHeight = 0.8
const tapJumpDistance = 1.1
const manualRunSeconds = 1
const manualRunBoost = 0.4
const controlHint: Record<ControlMode, string> = {
  auto: 'Хмаролап біжить сам. Торкнися поля, щоб стрибнути.',
  manual: 'Тримай стрілку, щоб бігти. Окрема кнопка — для стрибка.',
}

export const GIFT_FLIGHT_SECONDS = 0.54

const transportMessage: Record<JourneyKind, string> = {
  wind: 'Вітряк підхопив Хмаролапа!',
  pipe: 'Труба веде глибоко під землю!',
  rocket: 'Хмаролап у ракеті. Летимо назад!',
  drill: 'Бур прокладає шлях на поверхню!',
  magnet: 'Хмаролапа підхопило й понесло до нового уступу!',
  geyser: 'Гарячий струмінь підкинув Хмаролапа!',
  drop: 'Довгий політ до лавового озера!',
}

/** Progress is measured along the selected path; its direction is a presentation choice. */
export class CloudPawsRun {
  readonly course: Course
  private readonly notify: (event: RunEvent) => void
  path: RoutePath
  phase: Phase = 'ready'
  mode: ControlMode
  phaseAge = 0
  age = 0
  position = 0
  facing: HorizontalDirection
  moving = false
  strideDistance = 0
  altitude = 0
  cameraY = 0
  footing: Track | null = null
  outfit: Outfit = 'everyday'
  choice: Adventure | null = null
  travel: Travel | null = null
  pickupGlow = 0
  readonly secrets = new Set<SecretKind>()
  readonly collected = new Set<string>()
  readonly bag: GiftKind[] = []
  effect: { kind: SecretKind; age: number } | null = null
  giftFlight: { kind: GiftKind; friend: number; age: number } | null = null
  delivered = 0
  readonly cheers = [0, 0, 0]
  readonly adventuresFinished = new Set<Adventure['kind']>()
  private adventure: Adventure | null = null
  private readonly decided = new Set<Adventure>()
  private readonly heldDirections = new Map<string, HorizontalDirection>()
  private inputDirection: HorizontalDirection | 0 = 0
  private directionAge = 0
  private saved: Location
  private velocity = 0
  private tapJumpActive = false
  private coyote = 0
  private inputBuffer = 0
  private lastGround = 0
  private impact: { at: number; y: number; camera: number; duration: number } | null = null

  constructor(
    course: Course,
    notify: (event: RunEvent) => void = () => {},
    mode: ControlMode = 'auto',
  ) {
    this.course = course
    this.path = course.path
    this.notify = notify
    this.mode = mode
    this.facing = this.path.direction
    this.footing = this.trackAt(0)
    this.altitude = this.groundAt(this.path, 0)
    this.lastGround = this.altitude
    this.saved = this.location()
  }

  get checkpoint(): number {
    return this.saved.path === this.path ? this.saved.at : 0
  }

  get avatar(): AvatarForm {
    if (this.phase === 'oops') return { kind: 'balloon' }
    const vehicle = this.travel?.kind
    if (vehicle === 'rocket' || vehicle === 'drill') return { kind: vehicle }
    return { kind: 'runner', outfit: this.outfit }
  }

  get travelProgress(): number {
    return this.travel ? clamp(this.travel.elapsed / this.travel.duration) : 0
  }

  get rewindProgress(): number {
    return this.impact ? clamp((this.phaseAge - INFLATE_SECONDS) / this.impact.duration) : 0
  }

  get crossing(): Travel | null {
    const ride = this.travel
    return ride && ride.from.path !== ride.to.path ? ride : null
  }

  trackAt(at: number): Track | null {
    return this.path.surface.find((piece) => contains(piece, at)) ?? null
  }

  zoneIndex(at: number): number {
    return Math.max(
      0,
      this.path.zones.findLastIndex((zone) => zone.at <= at),
    )
  }

  giftKey(index: number, path = this.path): string {
    return path.id + '/' + index
  }

  setMode(mode: ControlMode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.releaseDirections()
    this.inputBuffer = 0
    this.notify({ signal: 'mode', announcement: controlHint[mode] })
  }

  holdDirection(source: string, direction: HorizontalDirection): void {
    if (this.mode !== 'manual' || this.heldDirections.has(source)) return
    if (this.phase === 'ready') this.enter('running', 'start', controlHint.manual)
    if (this.phase !== 'running') return
    this.heldDirections.set(source, direction)
    this.updateInputDirection()
  }

  releaseDirection(source: string): void {
    if (this.heldDirections.delete(source)) this.updateInputDirection()
  }

  releaseDirections(): void {
    this.heldDirections.clear()
    this.updateInputDirection()
  }

  private updateInputDirection(): void {
    let direction: HorizontalDirection | 0 = 0
    for (const held of this.heldDirections.values()) direction = held
    if (direction === this.inputDirection) return
    this.inputDirection = direction
    this.directionAge = 0
  }

  private movementRate(delta: number): number {
    if (this.mode === 'auto') return 1
    if (!this.inputDirection) return 0
    this.directionAge = Math.min(manualRunSeconds, this.directionAge + delta)
    const boost = manualRunBoost * smooth(this.directionAge / manualRunSeconds)
    return this.inputDirection * this.path.direction * (1 + boost)
  }

  tap(): void {
    const restarting = this.phase === 'restart'
    if (this.phase === 'ready' || restarting) {
      this.enter('running', 'start', controlHint[this.mode])
      if (this.mode === 'auto' || restarting) return
    }
    if (this.phase !== 'running') return
    if (this.position >= this.path.length) return
    if (this.footing || this.coyote > 0) this.jump()
    else this.inputBuffer = 0.16
  }

  choose(detour: boolean): void {
    const choice = this.choice
    if (this.phase !== 'choice' || !choice) return
    this.decided.add(choice)
    this.choice = null
    if (!detour) {
      this.enter('running', 'start', 'Вперед до наступного острова!')
      return
    }
    this.adventure = choice
    const start = this.pathLocation(choice.path, 0)
    this.startJourney(
      choice.kind === 'sky' ? 'wind' : 'pipe',
      start,
      choice.kind === 'sky' ? 2.65 : 2.9,
    )
  }

  give(): void {
    if (this.phase !== 'finish' || this.giftFlight) return
    const kind = this.bag.shift()
    if (!kind) return
    this.giftFlight = { kind, friend: this.delivered % this.cheers.length, age: 0 }
    this.notify({ signal: 'give' })
  }

  advance(seconds: number): void {
    const delta = Math.min(seconds, 0.064)
    this.moving = false
    this.age += delta
    this.phaseAge += delta
    this.pickupGlow = Math.max(0, this.pickupGlow - delta)
    if (this.effect) {
      this.effect.age += delta
      if (this.effect.age > 3.05) this.effect = null
    }
    if (this.phase === 'oops') {
      this.rewind()
      return
    }
    if (this.phase === 'running') {
      const steps = Math.max(1, Math.ceil(delta * 120))
      for (let i = 0; i < steps && this.phase === 'running'; i++) this.move(delta / steps)
    } else if (this.phase === 'travel') {
      this.moveJourney(delta)
    } else if (this.phase === 'finish') {
      this.updateParty(delta)
    }
    if (!this.crossing && !this.impact)
      this.cameraY = mix(this.cameraY, this.cameraTarget(), 1 - Math.exp(-delta * 5.9))
  }

  private cameraTarget(): number {
    return this.cameraFor(this.path, this.altitude)
  }

  private cameraFor(path: RoutePath, y: number): number {
    return path === this.course.path ? y * 0.6 : y
  }

  private groundAt(path: RoutePath, at: number): number {
    const track = path.surface.find((item) => contains(item, at))
    if (!track) throw new Error('Cloud Paws needs ground at ' + path.id + '/' + at)
    return elevationAt(track, at)
  }

  private location(): Location {
    return { path: this.path, at: this.position, y: this.altitude, outfit: this.outfit }
  }

  private pathLocation(path: RoutePath, at: number): Location {
    return { path, at, y: this.groundAt(path, at), outfit: 'everyday' }
  }

  private enter(phase: Phase, signal: RunSignal, announcement: string): void {
    if (phase !== 'running' && phase !== 'travel') this.releaseDirections()
    this.phase = phase
    this.phaseAge = 0
    this.notify({ signal, announcement })
  }

  private jump(springPower?: number): void {
    const power = springPower ?? this.path.zones[this.zoneIndex(this.position)].jump ?? 1.22
    this.tapJumpActive = springPower === undefined
    this.velocity = this.tapJumpActive ? (power * tapJumpHeight) / tapJumpAirtime : power
    this.footing = null
    this.coyote = 0
    this.inputBuffer = 0
    this.notify({ signal: 'jump' })
  }

  private settle(where: Location): void {
    if (where.path !== this.path || this.phase === 'oops') this.facing = where.path.direction
    this.path = where.path
    this.position = where.at
    this.outfit = where.outfit
    this.altitude = where.y
    this.lastGround = where.y
    this.footing = this.trackAt(this.position)
    this.velocity = 0
    this.tapJumpActive = false
    this.directionAge = 0
    this.coyote = 0
    this.inputBuffer = 0
  }

  private lose(reason: string): void {
    this.impact = {
      at: this.position,
      y: this.altitude,
      camera: this.cameraY,
      duration: 1.18 + Math.min(1.2, Math.abs(this.position - this.saved.at) * 0.075),
    }
    this.effect = null
    this.enter('oops', 'oops', reason + ' Вітер несе Хмаролапа до прапорця.')
  }

  private rewind(): void {
    if (!this.impact) return
    const t = this.rewindProgress
    const destinationCamera = this.cameraFor(this.saved.path, this.saved.y)
    if (t >= 1) {
      this.settle(this.saved)
      this.cameraY = destinationCamera
      this.impact = null
      this.enter('restart', 'restart', 'Хмаролап біля прапорця. Торкнися, щоб продовжити.')
      return
    }
    const blend = smooth(t)
    this.position = mix(this.impact.at, this.saved.at, blend)
    this.altitude = mix(this.impact.y, this.saved.y, blend)
    this.cameraY = mix(this.impact.camera, destinationCamera, blend)
  }

  private startJourney(kind: JourneyKind, to: Location, duration: number, motion?: Motion): void {
    this.travel = {
      kind,
      from: this.location(),
      to,
      duration,
      elapsed: 0,
      arc: motion?.arc ?? 0,
      fromCamera: this.cameraY,
      toCamera: this.cameraFor(to.path, to.y),
      motion,
    }
    this.footing = null
    this.inputBuffer = 0
    this.velocity = 0
    this.enter('travel', 'transfer', transportMessage[kind])
  }

  private moveJourney(delta: number): void {
    const ride = this.travel
    if (!ride) return
    ride.elapsed += delta
    const t = this.travelProgress
    const from = ride.from
    const to = ride.to
    if (from.path === to.path) {
      this.position = mix(from.at, to.at, t)
      this.altitude = mix(from.y, to.y, smooth(t)) + Math.sin(Math.PI * t) * ride.arc
    }
    if (t < 1) return
    this.settle(to)
    if (ride.motion) this.footing = ride.motion.to
    this.travel = null
    if (from.path !== to.path) {
      this.cameraY = ride.toCamera
      this.saved = this.location()
      if (to.path === this.course.path && this.adventure) {
        this.adventuresFinished.add(this.adventure.kind)
        this.adventure = null
        this.enter('running', 'checkpoint', 'Повернулися на головну стежку!')
        return
      }
    }
    this.enter('running', 'transfer', this.path.zones[this.zoneIndex(this.position)].line + '!')
  }

  private followTerrain(delta: number): void {
    const at = this.position
    if (this.footing && !contains(this.footing, at)) {
      this.footing =
        this.path.tracks.find(
          (item) => contains(item, at) && Math.abs(elevationAt(item, at) - this.altitude) < 0.025,
        ) ?? null
      if (!this.footing) this.coyote = 0.125
    }
    if (this.footing) {
      this.altitude = elevationAt(this.footing, at)
      this.lastGround = this.altitude
      return
    }
    const previous = this.altitude
    const gravity = this.path.zones[this.zoneIndex(at)].gravity ?? 2.1
    const gravityScale = this.tapJumpActive ? tapJumpHeight / tapJumpAirtime ** 2 : 1
    this.velocity -= gravity * delta * gravityScale
    this.altitude += this.velocity * delta
    if (this.velocity > 0) return
    let landing: Track | null = null
    let landingHeight = -Infinity
    for (const piece of this.path.tracks) {
      if (!contains(piece, at)) continue
      const elevation = elevationAt(piece, at)
      if (
        previous >= elevation - 0.018 &&
        this.altitude <= elevation &&
        elevation > landingHeight
      ) {
        landing = piece
        landingHeight = elevation
      }
    }
    if (landing) {
      this.altitude = landingHeight
      this.lastGround = landingHeight
      this.velocity = 0
      this.tapJumpActive = false
      this.footing = landing
    }
  }

  private move(delta: number): void {
    const before = this.position
    const step = this.movementRate(delta)
    const zone = this.path.zones[this.zoneIndex(before)]
    const fork =
      step > 0 && this.path === this.course.path
        ? this.course.adventures.find(
            (adventure) => adventure.at >= before && !this.decided.has(adventure),
          )
        : undefined
    const approach = fork ? mix(0.34, 1, smooth((fork.at - before) / 0.61)) : 1
    const airSpeed = this.tapJumpActive ? tapJumpSpeed * tapJumpDistance : 1
    const speed = (zone.speed ?? 1) * airSpeed
    const next = Math.max(0, Math.min(this.path.length, before + delta * speed * approach * step))
    const position = fork ? Math.min(fork.at, next) : next
    this.position = position
    if (position !== before) {
      this.moving = true
      this.strideDistance += Math.abs(position - before)
      this.facing = this.path.direction === (position > before ? 1 : -1) ? 1 : -1
    }
    this.followTerrain(delta)
    if (fork && position === fork.at) {
      this.choice = fork
      this.enter(
        'choice',
        'choice',
        fork.kind === 'sky' ? 'Летіти вгору чи бігти далі?' : 'Спуститися в шахту чи бігти далі?',
      )
      return
    }
    const crossed = (at: number) => before < at && at <= position
    const backwards = position < before
    const crossedBack = (at: number) => position < at && at <= before
    const authoredMotion = this.path.motions?.find((item) =>
      backwards
        ? crossedBack(item.end) && Math.abs(this.altitude - elevationAt(item.to, item.end)) < 0.34
        : before <= item.at &&
          item.at < position &&
          Math.abs(this.altitude - elevationAt(item.from, item.at)) < 0.34,
    )
    const motion = authoredMotion && (backwards ? reverseMotion(authoredMotion) : authoredMotion)
    if (motion) {
      this.startJourney(
        motion.kind,
        { ...this.location(), at: motion.end, y: elevationAt(motion.to, motion.end) },
        motion.duration,
        motion,
      )
      return
    }
    const spring = this.path.spring?.find(
      (item) =>
        (item.backwards ? crossedBack(item.at) : crossed(item.at)) &&
        Math.abs(this.altitude - elevationAt(item.track, item.at)) < 0.13,
    )
    if (spring) {
      this.jump(spring.power)
      this.notify({
        signal: 'transfer',
        announcement: 'Пружний гриб підкинув Хмаролапа через провалля!',
      })
    }
    if (position < this.path.length && this.inputBuffer > 0 && (this.footing || this.coyote > 0))
      this.jump()
    this.inputBuffer = Math.max(0, this.inputBuffer - delta)
    this.coyote = Math.max(0, this.coyote - delta)

    if (this.altitude < this.lastGround - 0.48) {
      this.lose('Хмаролап упав у ямку.')
      return
    }
    if (
      this.path.brambles.some(([start, end, tall, piece]) => {
        if (position <= start + 0.03 || position >= end - 0.015) return false
        const base = elevationAt(piece, position)
        return this.altitude >= base - 0.023 && this.altitude < base + tall * 0.75
      })
    ) {
      this.lose('Ой, колючки!')
      return
    }
    const outfit = this.path.outfit
    if (outfit && crossed(outfit.at) && this.outfit !== outfit.wear) {
      this.outfit = outfit.wear
      this.notify({ signal: 'outfit', announcement: outfit.message })
    }
    const flag = this.path.checkpoints.findLast((at) => at <= position) ?? 0
    if (flag > this.checkpoint) {
      this.saved = { ...this.location(), at: flag, y: this.groundAt(this.path, flag) }
      this.notify({ signal: 'checkpoint', announcement: 'Прапорець збережено. ' + zone.line + '!' })
    }
    this.findCollectibles()
    if (position < this.path.length || !this.footing) return
    if (this.adventure) {
      this.startJourney(
        this.adventure.kind === 'sky' ? 'rocket' : 'drill',
        this.pathLocation(this.course.path, this.adventure.rejoin),
        3.55,
      )
    } else {
      this.enter(
        'finish',
        'finish',
        this.bag.length ? 'Друзі чекають на гостинці!' : 'Друзі раді бачити Хмаролапа!',
      )
    }
  }

  private findCollectibles(): void {
    for (const secret of this.path.secrets) {
      if (
        this.secrets.has(secret.kind) ||
        Math.abs(this.position - secret.at) > 0.3 ||
        Math.abs(this.altitude - secret.elevation) > 0.104
      )
        continue
      this.secrets.add(secret.kind)
      this.effect = { kind: secret.kind, age: 0 }
      this.notify({ signal: 'secret', announcement: secret.message })
    }
    this.path.gifts.forEach((gift, index) => {
      const key = this.giftKey(index)
      if (
        this.collected.has(key) ||
        Math.abs(this.position - gift.at) > 0.23 ||
        Math.abs(this.altitude - gift.elevation) > 0.12
      )
        return
      this.collected.add(key)
      this.bag.push(gift.kind)
      this.pickupGlow = 0.53
      this.notify({ signal: 'pickup' })
    })
  }

  private updateParty(delta: number): void {
    for (let i = 0; i < this.cheers.length; i++)
      this.cheers[i] = Math.max(0, this.cheers[i] - delta)
    const flight = this.giftFlight
    if (!flight) return
    flight.age += delta
    if (flight.age < GIFT_FLIGHT_SECONDS) return
    this.giftFlight = null
    this.cheers[flight.friend] = 1.1
    this.delivered++
    if (!this.bag.length) this.cheers.fill(1.1)
    this.notify({
      signal: 'cheer',
      announcement: this.bag.length ? 'Друг отримав гостинець!' : 'Усі гостинці роздали!',
    })
  }
}
