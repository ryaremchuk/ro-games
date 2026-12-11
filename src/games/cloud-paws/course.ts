export type Material = 'earth' | 'felt' | 'cloud' | 'rock'
export type GiftKind = 'apple' | 'berries' | 'cookie'
export type SecretKind = 'snail' | 'whale' | 'choir' | 'crystal'
export type Outfit = 'everyday' | 'astronaut' | 'miner'
export type Backdrop = 'meadow' | 'sky' | 'grove' | 'moon' | 'cave' | 'orbit' | 'magma'
export type TerrainColor = 'grass' | 'honey' | 'blue' | 'plum'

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

export interface Motion {
  at: number
  from: Track
  end: number
  to: Track
  duration: number
  arc: number
  kind: 'magnet' | 'drop' | 'geyser'
}

export function reverseMotion(motion: Motion): Motion {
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
  kind: 'party' | 'observatory' | 'workshop'
}

export interface RoutePath {
  id: string
  direction: 1 | -1
  length: number
  surface: Track[]
  tracks: Track[]
  checkpoints: number[]
  zones: Zone[]
  brambles: readonly Bramble[]
  secrets: Secret[]
  gifts: Gift[]
  spring?: { at: number; track: Track; power: number; backwards?: true }[]
  motions?: Motion[]
  outfit?: { at: number; wear: Outfit; message: string }
  connectors?: TrackConnector[]
  finale?: Finale
  waterfall?: { at: number; from: Track; to: Track }
  crystalsAt?: number
  millAt?: number
}

export interface Adventure {
  at: number
  rejoin: number
  kind: 'sky' | 'cave'
  path: RoutePath
}

export interface Course {
  length: number
  path: RoutePath
  adventures: Adventure[]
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
