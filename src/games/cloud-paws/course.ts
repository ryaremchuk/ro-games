export type Material = 'earth' | 'felt' | 'cloud' | 'rock'
export type GiftKind = 'apple' | 'berries' | 'cookie'
export type SecretKind =
  | 'snail'
  | 'whale'
  | 'choir'
  | 'crystal'
  | 'shoal'
  | 'jellies'
  | 'wreck'
  | 'paperBird'
  | 'paperStars'
  | 'factoryBot'
  | 'factoryGears'
  | 'owl'
  | 'pantryMice'
  | 'swallow'
  | 'hedgehog'
  | 'goat'
  | 'fox'
  | 'marmot'
  | 'otter'
export type Outfit = 'everyday' | 'astronaut' | 'miner' | 'ninja'
export type Backdrop =
  | 'meadow'
  | 'sky'
  | 'grove'
  | 'moon'
  | 'cave'
  | 'orbit'
  | 'magma'
  | 'lagoon'
  | 'jellyGarden'
  | 'sunkenShip'
  | 'lanternCity'
  | 'paper'
  | 'assemblyHall'
  | 'testingHall'
  | 'bellHall'
  | 'theatreStage'
  | 'theatreFinale'
  | 'owlAttic'
  | 'mouseStorage'
  | 'swallowBalcony'
  | 'hedgehogUnderstage'
  | 'goatRidge'
  | 'foxRavine'
  | 'bellChute'
  | 'warmTerrace'
  | 'snowWorkshop'
  | 'snowValley'
  | 'liftTower'
  | 'dispatchHall'
export type TerrainColor = 'grass' | 'honey' | 'blue' | 'plum' | 'fleece'

type Point = [number, number]

export interface Track {
  id: string
  group: 'ground' | 'sky' | 'cave'
  points: Point[]
  material: Material
  start: number
  end: number
}

export type Bramble = readonly [start: number, end: number, height: number, track: Track]
export type Secret = { at: number; elevation: number; kind: SecretKind; message: string }
export type Gift = { at: number; elevation: number; kind: GiftKind }
export type Lantern = { at: number; elevation: number }

/**
 * A lamp turns a puppet's shadow into a walkable felt bridge. Shadows are not
 * collidable until their reveal has finished; once lit a lamp stays lit.
 */
export interface Lamp {
  at: number
  track: Track
  shadows: Track[]
  /** The little mouse presses this one first, to show how lamps work. */
  demo?: true
  /** What the shadow is drawn as. */
  shape: 'spoon' | 'ladder' | 'wheel' | 'fan' | 'drum' | 'dragon'
}

/** A strip of woolly snow: on it Cloud Paws curls into a snowball. */
export interface SnowLane {
  start: number
  end: number
  /** Banks that add a layer and make the ball large. */
  banks: number[]
}

/** A soft drift: a large ball bursts it, anything smaller slips through its side gap. */
export interface Drift {
  at: number
  track: Track
}

/** A marked lip: a jump from the rolling ball here launches high to a side pocket. */
export interface Kicker {
  at: number
  power: number
}

export interface MovementProfile {
  walkSpeed: number
  gravity: number
  jumpPower: number
}

export interface Zone {
  at: number
  backdrop: Backdrop
  turf: TerrainColor
  line: string
  movement?: Partial<MovementProfile>
}

type SlideSegment = readonly [Point, Point, Point]

export type Motion = {
  at: number
  from: Track
  end: number
  to: Track
  duration: number
  arc: number
  forwardOnly?: true
} & (
  | {
      kind:
        | 'magnet'
        | 'drop'
        | 'geyser'
        | 'bubble'
        | 'fold'
        | 'lift'
        | 'wallHop'
        | 'parachute'
        | 'whale'
    }
  | { kind: 'paperSlide'; forwardOnly: true; curve: readonly [SlideSegment, ...SlideSegment[]] }
)

export type PaperSlide = Extract<Motion, { kind: 'paperSlide' }>

export type WallClimb = (Motion & { kind: 'wallHop' })[]

export function reverseMotion(motion: Motion): Motion {
  if (motion.kind === 'paperSlide') return motion
  return {
    ...motion,
    at: motion.end,
    from: motion.to,
    end: motion.at,
    to: motion.from,
    arc: Math.abs(motion.arc),
    kind: motion.kind === 'drop' ? 'geyser' : motion.kind,
  }
}

export type TrackConnector = { at: number; piece: Track } & (
  { kind: 'landing' } | { kind: 'pipe'; art: 'connector' | 'caveConnector' }
)

export interface Finale {
  at: number
  kind:
    | 'party'
    | 'observatory'
    | 'workshop'
    | 'lanternParty'
    | 'paperParty'
    | 'factoryParty'
    | 'shadowBow'
    | 'mammoth'
}

export interface MouseSpawn {
  at: number
  track: Track
  speed: number
}

export interface BirdPatrol {
  left: number
  right: number
  height: number
}

export interface RoutePath {
  id: string
  theme?: 'ocean' | 'paper' | 'factory' | 'theatre' | 'snow'
  direction: 1 | -1
  length: number
  surface: Track[]
  tracks: Track[]
  checkpoints: number[]
  zones: Zone[]
  brambles: readonly Bramble[]
  secrets: Secret[]
  gifts: Gift[]
  lanterns?: Lantern[]
  lamps?: Lamp[]
  snow?: SnowLane[]
  drifts?: Drift[]
  kickers?: Kicker[]
  seaLife?: {
    corals: readonly { at: number; y: number }[]
    turtle: { home: number; homeY: number }
  }
  movingHazards?: MovingHazard[]
  mice?: readonly MouseSpawn[]
  birdPatrols?: readonly BirdPatrol[]
  spring?: { at: number; track: Track; power: number; backwards?: true }[]
  motions?: Motion[]
  wallClimbs?: WallClimb[]
  ninjaBonus?: { climb: WallClimb; glide: Motion & { kind: 'parachute' } }
  outfit?: { at: number; wear: Outfit; message: string }
  connectors?: TrackConnector[]
  finale?: Finale
  waterfall?: { at: number; from: Track; to: Track }
  crystalsAt?: number
  millAt?: number
}

export type MovingHazard = {
  track: Track
  width: number
  height: number
  period: number
  offset: number
} & ({ kind: 'patrol'; from: number; to: number } | { kind: 'laser'; at: number })

export function hazardAt(hazard: MovingHazard, time: number) {
  const cycle = ((time + hazard.offset) % hazard.period) / hazard.period
  if (hazard.kind === 'patrol') {
    const swing = (1 - Math.cos(cycle * Math.PI * 2)) / 2
    return { at: mix(hazard.from, hazard.to, swing), state: 'active' } as const
  }
  const state = cycle < 0.56 ? 'idle' : cycle < 0.73 ? 'warning' : 'active'
  return { at: hazard.at, state } as const
}

export interface Adventure {
  at: number
  rejoin: number
  kind: 'sky' | 'cave' | 'jelly' | 'wreck' | 'owl' | 'swallow' | 'goats' | 'bells'
  path: RoutePath
}

export interface Course {
  length: number
  path: RoutePath
  adventures: Adventure[]
  encounter?: 'drummer'
}

export function track(
  id: string,
  group: Track['group'],
  points: Point[],
  material: Material = 'earth',
): Track {
  return { id, group, points, material, start: points[0][0], end: points[points.length - 1][0] }
}

export const clamp = (value: number) => Math.max(0, Math.min(1, value))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(value: number): number {
  const t = clamp(value)
  return t * t * (3 - 2 * t)
}

export const contains = (piece: Track, at: number) => piece.start <= at && piece.end >= at

export function elevationAt(piece: Track, at: number): number {
  const index = piece.points.findIndex(([x]) => x >= at)
  if (index < 0) return piece.points[piece.points.length - 1][1]
  if (index === 0) return piece.points[0][1]
  const [start, low] = piece.points[index - 1]
  const [end, high] = piece.points[index]
  return mix(low, high, smooth((at - start) / (end - start)))
}
