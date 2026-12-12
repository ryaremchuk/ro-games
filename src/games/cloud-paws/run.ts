import { clamp, contains, elevationAt, hazardAt, mix, reverseMotion, smooth } from './course'
import type {
  Adventure,
  Course,
  GiftKind,
  Lantern,
  Motion,
  Outfit,
  RoutePath,
  SecretKind,
  Track,
} from './course'
import type { AvatarForm } from './avatar'
import { forks } from './forks'
import type { ForkJourney } from './forks'
import { CloudPawsMovement } from './movement'
import type { HorizontalDirection } from './movement'

export type { HorizontalDirection } from './movement'

export type Phase =
  'ready' | 'running' | 'choice' | 'climb' | 'travel' | 'oops' | 'restart' | 'finish'
export type ControlMode = 'auto' | 'manual'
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
  | 'lantern'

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

type JourneyKind = ForkJourney | Motion['kind']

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
const controlHint: Record<ControlMode, string> = {
  auto: 'Хмаролап біжить сам. Торкнися поля для стрибка. Потримай палець, щоб стрибнути вище.',
  manual: 'Тримай стрілку, щоб бігти. Потримай кнопку стрибка, щоб стрибнути вище.',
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
  bubble: 'Велика бульбашка несе Хмаролапа через провалля!',
  currentUp: 'Течія підхопила Хмаролапа й понесла вгору!',
  currentDown: 'Течія повела Хмаролапа вглиб!',
  fold: 'Паперовий місток розгорнувся під лапами!',
  lift: 'Підйомник підхопив Хмаролапа!',
  wallHop: 'Хмаролап стрибає на поличку!',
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
  cameraY = 0
  outfit: Outfit = 'everyday'
  choice: Adventure | null = null
  travel: Travel | null = null
  pickupGlow = 0
  readonly secrets = new Set<SecretKind>()
  readonly collected = new Set<string>()
  readonly litLanterns = new Map<Lantern, number>()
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
  private jumpInput: string | null = null
  private climbStep = -1
  private readonly movement = new CloudPawsMovement()
  private saved: Location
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
    this.movement.placeOn(0, this.groundAt(this.path, 0), this.trackAt(0), this.path.direction)
    this.saved = this.location()
  }

  get position(): number {
    return this.movement.position
  }

  get altitude(): number {
    return this.movement.altitude
  }

  get footing(): Track | null {
    return this.movement.footing
  }

  get facing(): HorizontalDirection {
    return this.movement.facing
  }

  get moving(): boolean {
    return this.movement.moving
  }

  get strideDistance(): number {
    return this.movement.strideDistance
  }

  get checkpoint(): number {
    return this.saved.path === this.path ? this.saved.at : 0
  }

  get avatar(): AvatarForm {
    if (this.phase === 'oops' && this.path.theme !== 'ocean') return { kind: 'balloon' }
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

  get nextWallHop(): Motion | undefined {
    return this.phase === 'climb' ? this.path.wallClimb?.[this.climbStep] : undefined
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
    this.releaseControls()
    this.movement.clearJumpBuffer()
    this.notify({ signal: 'mode', announcement: controlHint[mode] })
  }

  holdDirection(source: string, direction: HorizontalDirection): void {
    if (this.mode !== 'manual' || this.heldDirections.has(source)) return
    if (this.phase === 'ready' || this.phase === 'restart')
      this.enter('running', 'start', controlHint.manual)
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

  releaseControls(): void {
    this.releaseDirections()
    this.clearJumpInput()
  }

  private updateInputDirection(): void {
    let direction: HorizontalDirection | 0 = 0
    for (const held of this.heldDirections.values()) direction = held
    if (direction === this.inputDirection) return
    this.inputDirection = direction
    this.movement.resetPace()
  }

  tap(): void {
    this.pressJump('tap')
    this.releaseJump('tap')
  }

  pressJump(source: string): void {
    if (this.jumpInput !== null) return
    const hop = this.nextWallHop
    if (hop) {
      this.startJourney(
        hop.kind,
        { ...this.location(), at: hop.end, y: elevationAt(hop.to, hop.end) },
        hop.duration,
        hop,
      )
      this.notify({ signal: 'jump' })
      return
    }
    if (this.phase === 'ready' || this.phase === 'restart') {
      this.enter('running', 'start', controlHint[this.mode])
      if (this.mode === 'auto') return
    }
    if (this.phase !== 'running') return
    if (this.position >= this.path.length) return
    this.jumpInput = source
    const profile = this.path.zones[this.zoneIndex(this.position)].movement
    if (this.movement.requestJump(profile, true)) this.notify({ signal: 'jump' })
  }

  releaseJump(source: string): void {
    if (this.jumpInput === source) this.clearJumpInput()
  }

  private clearJumpInput(): void {
    this.jumpInput = null
    this.movement.releaseJump()
  }

  choose(detour: boolean): void {
    const choice = this.choice
    if (this.phase !== 'choice' || !choice) return
    this.decided.add(choice)
    this.choice = null
    if (!detour) {
      this.enter(
        'running',
        'start',
        this.path.theme === 'ocean' ? 'Пливемо далі до міста!' : 'Вперед до наступного острова!',
      )
      return
    }
    this.adventure = choice
    const start = this.pathLocation(choice.path, 0)
    const fork = forks[choice.kind]
    this.startJourney(fork.outbound, start, fork.departureSeconds)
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
    this.movement.beginFrame()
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
      for (let i = 0; i < steps && this.phase === 'running'; i++)
        this.move(delta / steps, this.age - delta + (delta * (i + 1)) / steps)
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
    return path === this.course.path && path.theme !== 'factory' && path.theme !== 'paper'
      ? y * 0.6
      : y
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
    if (phase !== 'running') this.clearJumpInput()
    if (phase !== 'running' && phase !== 'travel') this.releaseDirections()
    this.phase = phase
    this.phaseAge = 0
    this.notify({ signal, announcement })
  }

  private settle(where: Location, footing?: Track): void {
    const facing =
      where.path !== this.path || this.phase === 'oops' ? where.path.direction : this.facing
    this.path = where.path
    this.outfit = where.outfit
    this.movement.placeOn(where.at, where.y, footing ?? this.trackAt(where.at), facing)
  }

  private lose(reason: string): void {
    this.impact = {
      at: this.position,
      y: this.altitude,
      camera: this.cameraY,
      duration: 1.18 + Math.min(1.2, Math.abs(this.position - this.saved.at) * 0.075),
    }
    this.effect = null
    const rescue =
      this.path.theme === 'ocean'
        ? 'Бульбашка'
        : this.path.theme === 'paper'
          ? 'Паперовий парашут'
          : 'Вітер'
    this.enter('oops', 'oops', reason + ' ' + rescue + ' несе Хмаролапа до прапорця.')
  }

  private rewind(): void {
    if (!this.impact) return
    const t = this.rewindProgress
    const destinationCamera = this.cameraFor(this.saved.path, this.saved.y)
    if (t >= 1) {
      this.settle(this.saved)
      this.cameraY = destinationCamera
      this.impact = null
      this.enter(
        'restart',
        'restart',
        this.mode === 'manual'
          ? 'Хмаролап біля прапорця. Можна рушати далі!'
          : 'Хмаролап біля прапорця. Торкнися, щоб продовжити.',
      )
      return
    }
    const blend = smooth(t)
    this.movement.setPose(
      mix(this.impact.at, this.saved.at, blend),
      mix(this.impact.y, this.saved.y, blend),
    )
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
    this.movement.detach()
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
      this.movement.setPose(
        mix(from.at, to.at, t),
        mix(from.y, to.y, smooth(t)) + Math.sin(Math.PI * t) * ride.arc,
      )
    }
    if (t < 1) return
    this.settle(to, ride.motion?.to)
    this.travel = null
    if (ride.kind === 'wallHop') {
      this.climbStep++
      this.findCollectibles()
      if (this.path.wallClimb?.[this.climbStep]) {
        this.waitForWallHop()
      } else {
        this.climbStep = -1
        this.movement.facing = this.path.direction
        this.saved = this.location()
        this.enter('running', 'checkpoint', 'Хмаролап на вершині! Прапорець збережено.')
      }
      return
    }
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

  private waitForWallHop(): void {
    const hop = this.path.wallClimb?.[this.climbStep]
    if (!hop) return
    this.movement.facing = hop.end > hop.at ? 1 : -1
    this.enter('climb', 'checkpoint', 'Стрибни до полички, яка підсвічена.')
  }

  private move(delta: number, time: number): void {
    const before = this.position
    const manual = this.mode === 'manual'
    const direction = manual ? this.inputDirection * this.path.direction : 1
    const zone = this.path.zones[this.zoneIndex(before)]
    const fork =
      direction > 0 && this.path === this.course.path
        ? this.course.adventures.find(
            (adventure) => adventure.at >= before && !this.decided.has(adventure),
          )
        : undefined
    const approach = fork ? mix(0.34, 1, smooth((fork.at - before) / 0.61)) : 1
    const step = this.movement.horizontalStep(delta, direction, manual, zone.movement)
    const next = Math.max(0, Math.min(this.path.length, before + step * approach))
    const firstHop = this.path.wallClimb?.[0]
    const approachClimb = firstHop && direction >= 0 && before <= firstHop.at && next >= firstHop.at
    const position = Math.min(next, fork?.at ?? next, approachClimb ? firstHop.at : next)
    const profile = this.path.zones[this.zoneIndex(position)].movement
    this.movement.moveTo(position, this.path.direction)
    this.movement.followTerrain(delta, this.path.tracks, profile)
    if (approachClimb && position === firstHop.at && this.footing === firstHop.from) {
      this.climbStep = 0
      this.waitForWallHop()
      return
    }
    if (fork && position === fork.at) {
      this.choice = fork
      this.enter('choice', 'choice', forks[fork.kind].question)
      return
    }
    const crossed = (at: number) => before < at && at <= position
    const backwards = position < before
    const crossedBack = (at: number) => position < at && at <= before
    const authoredMotion = this.path.motions?.find((item) =>
      backwards
        ? crossedBack(item.end) && this.canBoard(item, item.to, item.end)
        : before <= item.at && item.at < position && this.canBoard(item, item.from, item.at),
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
      this.movement.spring(spring.power)
      this.notify({ signal: 'jump' })
      this.notify({
        signal: 'transfer',
        announcement: 'Пружний гриб підкинув Хмаролапа через провалля!',
      })
    }
    if (this.movement.finishStep(delta, profile, position < this.path.length))
      this.notify({ signal: 'jump' })

    if (this.movement.fell) {
      this.lose(this.path.theme === 'ocean' ? 'Ой, провалля!' : 'Хмаролап упав у ямку.')
      return
    }
    for (const hazard of this.path.movingHazards ?? []) {
      const { at, state } = hazardAt(hazard, time)
      if (state !== 'active' || Math.abs(at - position) >= hazard.width / 2) continue
      const base = elevationAt(hazard.track, position)
      if (this.altitude < base - 0.023 || this.altitude >= base + hazard.height) continue
      this.lose(hazard.kind === 'laser' ? 'Ой, лазер увімкнувся!' : 'Ой, котиться робот!')
      return
    }
    if (
      this.path.brambles.some(([start, end, tall, piece]) => {
        if (position <= start + 0.03 || position >= end - 0.015) return false
        const base = elevationAt(piece, position)
        return this.altitude >= base - 0.023 && this.altitude < base + tall * 0.75
      })
    ) {
      const theme = this.path.theme
      this.lose(
        theme === 'ocean' ? 'Ой, морські їжаки!' : theme === 'paper' ? 'Ой, шипи!' : 'Ой, колючки!',
      )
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
        forks[this.adventure.kind].inbound,
        this.pathLocation(this.course.path, this.adventure.rejoin),
        3.55,
      )
    } else {
      const finale = this.path.finale?.kind
      const greeting = this.bag.length
        ? 'Друзі чекають на гостинці!'
        : 'Друзі раді бачити Хмаролапа!'
      this.enter(
        'finish',
        'finish',
        finale === 'lanternParty'
          ? 'Маяк засвітився! Місто вітає Хмаролапа!'
          : finale === 'paperParty'
            ? 'Остання сторінка розфарбована!'
            : finale === 'factoryParty'
              ? 'Великий робот прокинувся!'
              : greeting,
      )
    }
  }

  private canBoard(motion: Motion, bed: Track, at: number): boolean {
    const clearance = ['bubble', 'fold', 'lift'].includes(motion.kind) ? 0.64 : 0.34
    return Math.abs(this.altitude - elevationAt(bed, at)) < clearance
  }

  private findCollectibles(): void {
    for (const lantern of this.path.lanterns ?? []) {
      if (
        this.litLanterns.has(lantern) ||
        Math.abs(this.position - lantern.at) > 0.21 ||
        Math.abs(this.altitude - lantern.elevation) > 0.09
      )
        continue
      this.litLanterns.set(lantern, this.age)
      this.notify({ signal: 'lantern', announcement: 'Ліхтарик засвітився!' })
    }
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
