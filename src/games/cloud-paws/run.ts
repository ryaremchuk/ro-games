import { clamp, contains, elevationAt, hazardAt, mix, reverseMotion, smooth } from './course'
import type {
  Adventure,
  Course,
  GiftKind,
  Lamp,
  Lantern,
  Motion,
  Outfit,
  RoutePath,
  SecretKind,
  Track,
  WallClimb,
} from './course'
import type { AvatarForm } from './avatar'
import { forks } from './forks'
import type { ForkJourney } from './forks'
import { CloudPawsMovement } from './movement'
import type { HorizontalDirection } from './movement'
import { arena, bellVictory, DrummerFight, openedTracks } from './drummer'
import { paperSlidePoint, paperSlideProgress } from './paperSlide'
import { PaperMouse } from './paperMouse'
import { createPaperBirds } from './paperBirds'
import type { PaperBird } from './paperBirds'
import { SeaLife } from './seaLife'
import { whaleBreach, whaleRise, whaleSplash } from './whaleRide'
import { LAMP_NUDGE_SECONDS, LampBoard, lampInReach } from './lamps'
import { Snowball, laneAt } from './snowball'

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
  | 'whaleBreach'
  | 'whaleSplash'
  | 'choice'
  | 'outfit'
  | 'lantern'
  | 'drummerCue'
  | 'drummerStomp'
  | 'drummerHeavyCue'
  | 'drummerHeavyStomp'
  | 'drummerOpen'
  | 'drummerHit'
  | 'drummerRescue'
  | 'lamp'
  | 'lampReach'
  | 'lampNudge'
  | 'roll'
  | 'grow'
  | 'smash'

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

function fallBoundary(path: RoutePath): number {
  // Allow a fall past every landing surface before starting the rescue.
  return Math.min(...path.tracks.flatMap((bed) => bed.points.map(([, height]) => height))) - 0.48
}

const transportMessage: Record<JourneyKind, string> = {
  wind: 'Вітряк підхопив Хмаролапа!',
  pipe: 'Труба веде глибоко під землю!',
  rocket: 'Хмаролап у ракеті. Летимо назад!',
  drill: 'Бур прокладає шлях на поверхню!',
  magnet: 'Хмаролапа підхопило й понесло до нового уступу!',
  geyser: 'Гарячий струмінь підкинув Хмаролапа!',
  drop: 'Довгий політ до лавового озера!',
  bubble: 'Велика бульбашка несе Хмаролапа через провалля!',
  whale: 'Кит підхопив Хмаролапа й виринає на поверхню!',
  currentUp: 'Течія підхопила Хмаролапа й понесла вгору!',
  currentDown: 'Течія повела Хмаролапа вглиб!',
  fold: 'Паперовий місток розгорнувся під лапами!',
  paperSlide: 'Хмаролап ковзає паперовою гіркою з двома петлями!',
  lift: 'Підйомник підхопив Хмаролапа!',
  wallHop: 'Хмаролап стрибає на поличку!',
  parachute: 'Костюм ніндзя знайдено! Хмаролап спускається на паперовому парашуті.',
  curtainUp: 'Завіса підіймає Хмаролапа за лаштунки!',
  curtainDown: 'Завіса опускає Хмаролапа назад на сцену!',
  slopeUp: 'Хмаролап піднімається на бічну стежку!',
  slopeDown: 'Хмаролап з’їжджає назад у долину!',
}

/** Progress is measured along the selected path; its direction is a presentation choice. */
export class CloudPawsRun {
  readonly course: Course
  readonly drummer: DrummerFight | null
  mice: readonly PaperMouse[]
  paperBirds: readonly PaperBird[]
  readonly seaLife: SeaLife | null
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
  readonly lamps = new LampBoard()
  readonly snowball = new Snowball()
  /** The unlit lamp whose button is in reach, for the on-screen lamp button. */
  lampReach: Lamp | null = null
  private lampSince = 0
  private lampNudged = false
  /** Powder released by breaking a drift or shedding the ball. */
  burst: { at: number; age: number } | null = null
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
  private climb: { route: WallClimb; step: number } | null = null
  private ninjaBonusDecided = false
  private celebrated = false
  private readonly movement = new CloudPawsMovement()
  private fallLimit: number
  private saved: Location
  private impact: { at: number; y: number; camera: number; duration: number } | null = null

  constructor(
    course: Course,
    notify: (event: RunEvent) => void = () => {},
    mode: ControlMode = 'auto',
  ) {
    this.course = course
    this.path = course.path
    this.mice = this.path.mice?.map((spawn) => new PaperMouse(spawn)) ?? []
    this.paperBirds = createPaperBirds(this.path)
    this.fallLimit = fallBoundary(this.path)
    this.notify = notify
    this.mode = mode
    this.drummer = course.encounter === 'drummer' ? new DrummerFight() : null
    const start = this.drummer ? arena.spawn : 0
    this.movement.placeOn(
      start,
      this.groundAt(this.path, start),
      this.trackAt(start),
      this.path.direction,
    )
    this.seaLife = this.path.seaLife ? new SeaLife(this.path.seaLife, this.swimPose()) : null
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

  get canMove(): boolean {
    return (
      this.phase === 'running' ||
      (this.phase === 'finish' && this.mode === 'manual' && !this.drummer)
    )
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
    return this.phase === 'climb' && this.climb ? this.climb.route[this.climb.step] : undefined
  }

  get ninjaChoice(): boolean {
    return this.phase === 'choice' && !this.choice && !!this.path.ninjaBonus
  }

  get onNinjaClimb(): boolean {
    return !!this.climb && this.climb.route === this.path.ninjaBonus?.climb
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
    if (mode === 'manual' && (this.phase === 'climb' || this.phase === 'choice')) {
      this.climb = null
      this.enter('running', 'mode', controlHint[mode])
      return
    }
    this.notify({ signal: 'mode', announcement: controlHint[mode] })
  }

  holdDirection(source: string, direction: HorizontalDirection): void {
    if (this.mode !== 'manual' || this.heldDirections.has(source)) return
    if (this.phase === 'ready' || this.phase === 'restart') this.startRunning()
    if (!this.canMove) return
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

  private startRunning(): void {
    this.enter(
      'running',
      this.drummer ? 'drummerCue' : 'start',
      this.drummer ? 'Дзвін піднімається. Приготуйся перестрибнути хвилю!' : controlHint[this.mode],
    )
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
      this.startRunning()
      if (this.mode === 'auto') return
    }
    if (!this.canMove || (this.mode === 'auto' && this.position >= this.path.length)) return
    // Waiting at a lamp in auto mode, a tap anywhere presses the lamp instead of jumping.
    if (this.mode === 'auto' && this.waitingAtLamp()) {
      this.pressLamp()
      return
    }
    this.jumpInput = source
    if (this.snowball.rolling && this.shedBall()) return
    const profile = this.path.zones[this.zoneIndex(this.position)].movement
    const airborne = !this.footing
    if (this.movement.requestJump(profile, true)) {
      if (this.path.seaLife) this.seaLife?.pulse(this.position, this.age, airborne)
      this.notify({ signal: 'jump' })
    }
  }

  releaseJump(source: string): void {
    if (this.jumpInput === source) this.clearJumpInput()
  }

  private clearJumpInput(): void {
    this.jumpInput = null
    this.movement.releaseJump()
  }

  choose(detour: boolean): void {
    const bonus = this.path.ninjaBonus
    if (bonus && this.ninjaChoice) {
      this.ninjaBonusDecided = true
      if (detour) {
        this.climb = { route: bonus.climb, step: 0 }
        this.waitForWallHop()
      } else {
        const slide = this.path.motions?.find(
          (motion) => motion.kind === 'paperSlide' && motion.from === this.footing,
        )
        if (slide) this.startMotion(slide)
        else this.enter('running', 'start', 'Вперед до паперової гірки!')
      }
      return
    }
    const choice = this.choice
    if (!choice || (this.phase !== 'choice' && (this.mode !== 'manual' || !this.canMove))) return
    this.decided.add(choice)
    this.choice = null
    if (!detour) {
      const main = forks[choice.kind] as { mainLabel?: string }
      this.enter(
        'running',
        'start',
        main.mainLabel
          ? main.mainLabel + '!'
          : this.path.theme === 'ocean'
            ? 'Пливемо далі до міста!'
            : 'Вперед до наступного острова!',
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
    const running = this.canMove
    if (this.phase === 'oops') {
      this.rewind()
    } else if (this.phase === 'travel') {
      this.moveJourney(delta)
    } else if (
      this.phase === 'finish' &&
      this.drummer &&
      this.phaseAge >= bellVictory.celebrate &&
      this.phaseAge - delta < bellVictory.celebrate
    ) {
      this.notify({ signal: 'drummerRescue', announcement: 'Друзі на волі! Ура, Хмаролапе!' })
    }
    if (this.phase === 'finish' || this.giftFlight) this.updateParty(delta)
    if (running || this.mice.length || this.paperBirds.length) {
      const steps = Math.max(1, Math.ceil(delta * 120))
      const step = delta / steps
      for (let i = 0; i < steps; i++) {
        if (running && this.canMove) this.move(step, this.age - delta + step * (i + 1))
        this.moveMice(step)
        for (const bird of this.paperBirds) bird.advance(step, this.position, this.mice)
      }
    }
    const nearReef = !!this.path.seaLife && (this.phase === 'running' || this.phase === 'travel')
    if (this.seaLife?.advance(this.swimPose(), nearReef)) {
      this.notify({
        signal: 'transfer',
        announcement: 'Черепашеня привіталося з родиною й пливе далі!',
      })
    }
    if (!this.crossing && !this.impact)
      this.cameraY = mix(this.cameraY, this.cameraTarget(), 1 - Math.exp(-delta * 5.9))
  }

  private swimPose() {
    return {
      at: this.position,
      y: this.altitude,
      facing: this.facing,
      direction: this.path.direction,
      age: this.age,
    }
  }

  private moveMice(delta: number): void {
    if (!this.mice.length) return
    const target =
      this.phase === 'running' || this.phase === 'climb' || this.phase === 'choice'
        ? { at: this.position, y: this.altitude, footing: this.footing }
        : undefined
    let caught = false
    for (const mouse of this.mice) {
      if (mouse.advance(delta, this.solidTracks(), this.fallLimit, target)) caught = true
    }
    if (caught) this.lose('Ой, мишка наздогнала Хмаролапа!')
  }

  private cameraTarget(): number {
    // In the felt stages, the camera follows the deck and holds its height through a jump.
    if (this.path.theme === 'theatre' || this.path.theme === 'snow') {
      return this.footing ? this.cameraFor(this.path, this.altitude) : this.cameraY
    }
    return this.cameraFor(this.path, this.altitude)
  }

  private cameraFor(path: RoutePath, y: number): number {
    // Felt stages of levels 6 and 7 track the ground fully: their gorges and balconies are deep.
    const follows = ['factory', 'paper', 'theatre', 'snow'].includes(path.theme ?? '')
    return path === this.course.path && !follows ? y * 0.6 : y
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
    this.phase = phase
    if (!this.canMove) {
      this.clearJumpInput()
      if (phase !== 'travel') this.releaseDirections()
    }
    if (phase !== 'choice' && phase !== 'running') this.choice = null
    this.phaseAge = 0
    this.notify({ signal, announcement })
  }

  private settle(where: Location, footing?: Track): void {
    const changedPath = where.path !== this.path
    const facing = changedPath || this.phase === 'oops' ? where.path.direction : this.facing
    if (changedPath) {
      this.path = where.path
      this.fallLimit = fallBoundary(this.path)
      this.mice = this.path.mice?.map((spawn) => new PaperMouse(spawn)) ?? []
      this.paperBirds = createPaperBirds(this.path)
    }
    this.outfit = where.outfit
    this.snowball.stop()
    this.movement.placeOn(where.at, where.y, footing ?? this.trackAt(where.at), facing)
    if (changedPath) this.seaLife?.rejoin(this.swimPose())
  }

  private lose(reason: string): void {
    this.impact = {
      at: this.position,
      y: this.altitude,
      camera: this.cameraY,
      duration: 1.18 + Math.min(1.2, Math.abs(this.position - this.saved.at) * 0.075),
    }
    this.effect = null
    this.climb = null
    this.snowball.stop()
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

  private startMotion(motion: Motion): void {
    this.startJourney(
      motion.kind,
      { ...this.location(), at: motion.end, y: elevationAt(motion.to, motion.end) },
      motion.duration,
      motion,
    )
  }

  private moveJourney(delta: number): void {
    const ride = this.travel
    if (!ride) return
    const previous = this.travelProgress
    ride.elapsed += delta
    const t = this.travelProgress
    const from = ride.from
    const to = ride.to
    if (ride.motion?.kind === 'paperSlide') {
      const point = paperSlidePoint(ride.motion, paperSlideProgress(t))
      const join = smooth(t / 0.12)
      this.movement.setPose(mix(from.at, point.at, join), mix(from.y, point.y, join))
    } else if (ride.kind === 'whale') {
      this.movement.setPose(
        mix(from.at, to.at, t),
        mix(from.y, to.y, smooth(t)) + whaleRise(t) * ride.arc,
      )
      if (previous < whaleBreach && t >= whaleBreach) this.notify({ signal: 'whaleBreach' })
      if (previous < whaleSplash && t >= whaleSplash) this.notify({ signal: 'whaleSplash' })
    } else if (from.path === to.path) {
      const drift = ride.kind === 'parachute' ? -1.58 * Math.sin(Math.PI * t) : 0
      this.movement.setPose(
        mix(from.at, to.at, t) + drift,
        mix(from.y, to.y, smooth(t)) + Math.sin(Math.PI * t) * ride.arc,
      )
    }
    if (t < 1) return
    this.settle(to, ride.motion?.to)
    this.travel = null
    if (ride.kind === 'wallHop' && this.climb) {
      this.climb.step++
      this.findCollectibles()
      if (this.climb.route[this.climb.step] && this.mode === 'manual') {
        this.climb = null
        this.enter('running', 'mode', controlHint.manual)
      } else if (this.climb.route[this.climb.step]) {
        this.waitForWallHop()
      } else {
        this.climb = null
        if (this.takeNinjaCostume()) return
        this.movement.facing = this.path.direction
        if (this.position >= this.checkpoint) {
          this.saved = this.location()
          this.enter('running', 'checkpoint', 'Прапорець збережено!')
        } else {
          this.enter('running', 'transfer', 'Повернулися на головну стежку!')
        }
      }
      return
    }
    if (ride.kind === 'parachute') {
      this.movement.facing = this.path.direction
      this.findCollectibles()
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
    if (!this.climb) return
    const hop = this.climb.route[this.climb.step]
    this.movement.facing = hop.end > hop.at ? 1 : -1
    this.enter('climb', 'checkpoint', 'Стрибни до полички, яка підсвічена.')
  }

  private takeNinjaCostume(): boolean {
    const glide = this.path.ninjaBonus?.glide
    if (
      !glide ||
      this.outfit === 'ninja' ||
      this.footing !== glide.from ||
      Math.abs(this.position - glide.at) > 0.09
    ) {
      return false
    }
    this.ninjaBonusDecided = true
    this.outfit = 'ninja'
    this.saved = { ...this.saved, outfit: this.outfit }
    this.notify({ signal: 'outfit' })
    this.startJourney(
      glide.kind,
      { ...this.location(), at: glide.end, y: elevationAt(glide.to, glide.end) },
      glide.duration,
      glide,
    )
    return true
  }

  private approachClimb(next: number) {
    for (const route of this.path.wallClimbs ?? []) {
      const step = route.findIndex((hop) => hop.from === this.footing && hop.at <= next)
      if (step >= 0) return { route, step }
      // Slow an airborne runner at a main-route climb so a long jump cannot overshoot it.
      const first = route[0]
      if (
        !this.footing &&
        first.at >= this.position &&
        first.at <= next &&
        this.path.surface.includes(first.from) &&
        this.altitude >= elevationAt(first.from, first.at) - 0.018
      ) {
        return { route, step: 0 }
      }
    }
  }

  private updateManualFork(): void {
    const nearby =
      this.path === this.course.path
        ? (this.course.adventures.find(({ at }) => {
            const bed = this.trackAt(at)
            return (
              bed &&
              Math.abs(this.position - at) < 0.65 &&
              Math.abs(this.altitude - elevationAt(bed, at)) < 0.32
            )
          }) ?? null)
        : null
    if (nearby === this.choice) return
    this.choice = nearby
    this.notify({ signal: 'choice', announcement: nearby ? forks[nearby.kind].label : undefined })
  }

  private move(delta: number, time: number): void {
    if (this.drummer) {
      this.moveInArena(delta, this.drummer)
      return
    }
    const before = this.position
    const manual = this.mode === 'manual'
    const direction = manual ? this.inputDirection * this.path.direction : 1
    const zone = this.path.zones[this.zoneIndex(before)]
    const fork =
      !manual && direction > 0 && this.path === this.course.path
        ? this.course.adventures.find(
            (adventure) => adventure.at >= before && !this.decided.has(adventure),
          )
        : undefined
    const approach = fork ? mix(0.34, 1, smooth((fork.at - before) / 0.61)) : 1
    this.pressDemoLamps(before)
    const step = this.snowball.rolling
      ? this.snowball.advance(
          delta,
          this.footing ? this.slopeAt(this.footing, before) : 0,
          (manual ? this.inputDirection * this.path.direction : 1) as -1 | 0 | 1,
          !manual,
        )
      : this.movement.horizontalStep(delta, direction, manual, zone.movement)
    const feltStage = this.path.theme === 'theatre' || this.path.theme === 'snow'
    // Keep a forward jump over an exit above its landing until the runner can transfer.
    const manualEnd = this.celebrated ? this.partyEdge() : feltStage ? this.path.length : Infinity
    const next = manual
      ? Math.min(before + step, Math.max(before, manualEnd))
      : Math.min(Math.max(this.path.length, before), before + step * approach)
    const climb = manual ? undefined : this.approachClimb(next)
    const hop = climb?.route[climb.step]
    const climbAt = hop ? Math.max(before, hop.at) : next
    const lampStop = step > 0 ? this.lampStop(before) : undefined
    const position = Math.min(next, fork?.at ?? next, climbAt, lampStop ?? next)
    const profile = this.path.zones[this.zoneIndex(position)].movement
    this.movement.moveTo(position, this.path.direction)
    this.movement.followTerrain(delta, this.solidTracks(), profile, before, feltStage)
    if (this.takeNinjaCostume()) return
    if (climb && position === climbAt && this.footing === hop?.from) {
      this.climb = climb
      this.waitForWallHop()
      return
    }
    if (fork && position === fork.at) {
      this.choice = fork
      this.enter('choice', 'choice', forks[fork.kind].question)
      return
    }
    const bonusHop = this.path.ninjaBonus?.climb[0]
    if (
      !manual &&
      !this.ninjaBonusDecided &&
      bonusHop &&
      position >= bonusHop.at &&
      this.footing === bonusHop.from
    ) {
      this.enter('choice', 'choice', 'Ліворуч є таємна стежка до костюма ніндзя.')
      return
    }
    const crossed = (at: number) => before < at && at <= position
    const backwards = position < before
    const crossedBack = (at: number) => position < at && at <= before
    const authoredMotion = this.path.motions?.find((item) => {
      if (item.kind === 'paperSlide') {
        if (manual) {
          return before <= item.at && item.at < position && this.footing === item.from
        }
        const height = this.altitude - elevationAt(item.from, item.at)
        // Catch jumps over the lip while keeping the route underneath open.
        return (
          !backwards &&
          position >= item.at - 0.16 &&
          position <= item.at + 0.78 &&
          height >= -0.18 &&
          height <= 0.87
        )
      }
      return backwards
        ? !item.forwardOnly && crossedBack(item.end) && this.canBoard(item, item.to, item.end)
        : before <= item.at && item.at < position && this.canBoard(item, item.from, item.at)
    })
    const motion = authoredMotion && (backwards ? reverseMotion(authoredMotion) : authoredMotion)
    if (motion) {
      this.startMotion(motion)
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
    if (this.movement.finishStep(delta, profile, manual || position < this.path.length)) {
      if (this.path.seaLife) this.seaLife?.pulse(this.position, this.age, false)
      this.notify({ signal: 'jump' })
    }

    if (this.altitude < this.fallLimit) {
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
    if (
      outfit &&
      (crossed(outfit.at) || (manual && crossedBack(outfit.at))) &&
      this.outfit !== outfit.wear
    ) {
      this.outfit = outfit.wear
      this.notify({ signal: 'outfit', announcement: outfit.message })
    }
    const flag = this.path.checkpoints.findLast((at) => at <= position) ?? 0
    if (flag > this.checkpoint) {
      const y = this.groundAt(this.path, flag)
      if (this.path.theme !== 'paper' || this.altitude >= y - 0.14) {
        this.saved = { ...this.location(), at: flag, y }
        this.notify({
          signal: 'checkpoint',
          announcement: 'Прапорець збережено. ' + zone.line + '!',
        })
      }
    }
    this.findCollectibles()
    this.updateSnow(before, position, delta)
    this.updateLampReach()
    if (manual) this.updateManualFork()
    if (this.phase === 'finish') {
      if (manual && position < this.path.length - 0.65)
        this.enter('running', 'mode', controlHint.manual)
      return
    }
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
      const signal = this.celebrated ? 'transfer' : 'finish'
      if (manual && !this.celebrated) this.saved = this.location()
      this.celebrated = true
      this.enter(
        'finish',
        signal,
        finale === 'lanternParty'
          ? 'Маяк засвітився! Місто вітає Хмаролапа!'
          : finale === 'paperParty'
            ? 'Остання сторінка розфарбована!'
            : finale === 'factoryParty'
              ? 'Великий робот прокинувся!'
              : finale === 'shadowBow'
                ? 'Завіса! Тіні показують виставу Хмаролапа. ' + greeting
                : finale === 'mammoth'
                  ? 'Мамонт розплющив очі й підняв хобот! ' + greeting
                  : greeting,
      )
    }
  }

  private moveInArena(delta: number, drummer: DrummerFight): void {
    const cue = drummer.advance(delta)
    if (cue === 'windup')
      this.notify({
        signal: 'drummerCue',
        announcement: 'Дзвін піднімається. Приготуйся перестрибнути хвилю!',
      })
    if (cue === 'heavyWarning')
      this.notify({
        signal: 'drummerHeavyCue',
        announcement: 'Дзвін піднімається вище. Потримай стрибок, щоб перелетіти високу хвилю!',
      })
    if (cue === 'stomp') {
      const heavy = drummer.waves.at(-1)?.heavy
      this.notify({
        signal: heavy ? 'drummerHeavyStomp' : 'drummerStomp',
        announcement: heavy
          ? 'Висока хвиля! Стрибай вище!'
          : 'Дзвін ударив по подушці. Стрибай через хвилю!',
      })
    }
    if (cue === 'opening')
      this.notify({
        signal: 'drummerOpen',
        announcement: 'Кнопка засвітилася. Стрибни на неї!',
      })

    const profile = this.path.zones[0].movement
    const manual = this.mode === 'manual'
    const remaining = drummer.autoTarget - this.position
    const direction = manual ? this.inputDirection : Math.sign(remaining)
    const step = this.movement.horizontalStep(delta, direction, manual, profile)
    const distance = manual ? step : direction * Math.min(Math.abs(step), Math.abs(remaining))
    const before = this.position
    this.movement.moveTo(before + distance, 1)
    this.movement.followTerrain(
      delta,
      drummer.buttonActive ? openedTracks : this.path.tracks,
      profile,
      before,
    )

    if (this.altitude < this.fallLimit) {
      this.lose('Хмаролап зісковзнув із помосту.')
      return
    }
    const contact = drummer.resolve(this.position, this.altitude, this.footing)
    if (contact === 'victory') {
      this.enter('finish', 'finish', 'Усі три лампи світяться! Дзвін опускається.')
      return
    }
    if (contact === 'hit') {
      this.movement.spring(0.68)
      this.notify({
        signal: 'drummerHit',
        announcement: `Влучання ${drummer.hits} з ${arena.goal}!`,
      })
    }
    if (contact === 'bump') {
      this.movement.spring(0.64)
      this.notify({
        signal: 'oops',
        announcement: 'Хвиля легенько підкинула Хмаролапа. Граємо далі!',
      })
    }
    if (this.movement.finishStep(delta, profile, true)) this.notify({ signal: 'jump' })
  }

  solidTracks(): Track[] {
    return this.lamps.solidTracks(this.path, this.age)
  }

  /** Pause safely at the lamp in either control mode until its shadow carries weight. */
  private lampStop(before: number): number | undefined {
    return this.path.lamps?.find(
      (lamp) =>
        lamp.at >= before - 1e-9 &&
        // The same stop applies while jumping over the lamp's deck.
        (this.footing === lamp.track || (!this.footing && contains(lamp.track, before))) &&
        !this.lamps.isSolid(lamp, this.age),
    )?.at
  }

  private waitingAtLamp(): boolean {
    const lamp = this.lampReach
    return (
      !!lamp &&
      (this.footing === lamp.track || !this.footing) &&
      Math.abs(this.position - lamp.at) < 0.05
    )
  }

  /** The little mouse presses the first lamp as the runner comes near. */
  private pressDemoLamps(before: number): void {
    for (const lamp of this.path.lamps ?? []) {
      if (!lamp.demo || before < lamp.at - 2.4 || !this.lamps.light(lamp, this.age)) continue
      this.notify({
        signal: 'lamp',
        announcement: 'Мишка натиснула на лампу, і тінь ложки стала містком!',
      })
    }
  }

  /** Press the lamp in reach. A lit lamp stays lit and a press while travelling does nothing. */
  pressLamp(): void {
    const lamp = this.lampReach
    if (!lamp || this.phase !== 'running' || !this.lamps.light(lamp, this.age)) return
    this.lampReach = null
    this.notify({
      signal: 'lamp',
      announcement:
        lamp.shape === 'dragon'
          ? 'Тінь дракона розгортається аж до балкона!'
          : 'Лампа засвітилася, і тінь стала містком!',
    })
  }

  /** How long the current lamp has been waiting for a press. */
  get lampWait(): number {
    return this.lampReach ? this.age - this.lampSince : 0
  }

  private updateLampReach(): void {
    const reach =
      this.phase === 'running'
        ? lampInReach(this.path, this.lamps, this.position, this.footing)
        : null
    if (
      reach &&
      reach === this.lampReach &&
      !this.lampNudged &&
      this.lampWait >= LAMP_NUDGE_SECONDS
    ) {
      this.lampNudged = true
      this.notify({ signal: 'lampNudge', announcement: 'Натисни на лампу, і тінь стане містком.' })
    }
    if (reach === this.lampReach) return
    this.lampReach = reach
    this.lampSince = this.age
    this.lampNudged = false
    this.notify({
      signal: 'lampReach',
      announcement: reach ? 'Поруч лампа. Натисни на неї, щоб з’явилася тінь.' : undefined,
    })
  }

  private slopeAt(piece: Track, at: number): number {
    const a = Math.max(piece.start, at - 0.05)
    const b = Math.min(piece.end, at + 0.05)
    return b > a ? (elevationAt(piece, b) - elevationAt(piece, a)) / (b - a) : 0
  }

  /** Jumping from the ball sheds it; at a marked kicker the jump launches high instead. */
  private shedBall(): boolean {
    const lane = laneAt(this.path.snow, this.position)
    const kicker = this.path.kickers?.find(
      (item) => this.position >= item.at - 0.9 && this.position <= item.at + 0.15,
    )
    this.burst = { at: this.position, age: this.age }
    this.snowball.stop(lane)
    if (kicker && this.footing) {
      this.movement.spring(kicker.power)
      this.notify({ signal: 'jump' })
      this.notify({ signal: 'transfer', announcement: 'Сніжка вистрибнула до верхньої кишені!' })
      return true
    }
    this.notify({ signal: 'roll', announcement: 'Хмаролап вистрибнув зі сніжки!' })
    return false
  }

  private updateSnow(before: number, position: number, delta: number): void {
    const lanes = this.path.snow
    if (!lanes?.length) return
    const ball = this.snowball
    const lane = laneAt(lanes, position)
    if (ball.shedFrom && ball.shedFrom !== lane) ball.shedFrom = null
    const crossed = (at: number) =>
      (before < at && at <= position) || (position < at && at <= before)
    if (!ball.rolling) {
      if (lane && this.footing && lane !== ball.shedFrom) {
        ball.start(
          Math.max(0.8, Math.abs(position - before) / delta) * Math.sign(position - before || 1),
          this.age,
        )
        this.notify({ signal: 'roll', announcement: 'Хмаролап згорнувся в сніжку!' })
      }
    } else if (!lane) {
      this.burst = { at: position, age: this.age }
      ball.stop()
      this.notify({ signal: 'roll', announcement: 'Сніжка розсипалась, Хмаролап біжить далі.' })
    } else {
      ball.rollBy((position - before) * this.path.direction, this.age)
      for (const bank of lane.banks) {
        if (!crossed(bank) || !ball.grow(this.age, bank)) continue
        this.notify({
          signal: 'grow',
          announcement:
            ball.layer === 1 ? 'Сніжка виросла! Тепер вона важка.' : 'Ще один шар снігу!',
        })
      }
    }
    for (const drift of this.path.drifts ?? []) {
      if (ball.size !== 'large' || ball.smashed.has(drift) || !crossed(drift.at)) continue
      ball.smashed.add(drift)
      this.burst = { at: drift.at, age: this.age }
      this.bag.push('cookie')
      this.pickupGlow = 0.53
      this.notify({ signal: 'smash', announcement: 'Велика сніжка пробила замет, а там печиво!' })
    }
  }

  /** After the finish the party floor ends just short of its edge, so nobody falls off it. */
  private partyEdge(): number {
    return Math.max(...this.course.path.surface.map(({ end }) => end)) - 0.4
  }

  private canBoard(motion: Motion, bed: Track, at: number): boolean {
    if (this.mode === 'manual') return this.footing === bed
    const clearance = ['bubble', 'fold', 'lift', 'whale'].includes(motion.kind) ? 0.64 : 0.34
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
      this.notify({
        signal: 'lantern',
        announcement: this.path.theme === 'snow' ? 'Дзвіночок задзвенів!' : 'Ліхтарик засвітився!',
      })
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
