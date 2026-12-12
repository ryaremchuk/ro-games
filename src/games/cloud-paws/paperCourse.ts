import { contains, elevationAt, track } from './course'
import type { Bramble, Course, RoutePath } from './course'

const meadow = track('pencil-meadow', 'ground', [
  [-3, 0],
  [2.2, 0],
  [4.1, -0.07],
  [6.65, -0.07],
])
const garden = track('kite-garden', 'ground', [
  [7.02, -0.06],
  [9.6, 0.03],
  [12.5, 0.03],
])
const library = track('library-door', 'ground', [
  [12.9, 0.05],
  [14.7, 0.05],
  [15.58, 0.05],
])
const blueBook = track(
  'blue-book',
  'ground',
  [
    [16.02, 0.19],
    [18.06, 0.19],
  ],
  'felt',
)
const greenBook = track(
  'green-book',
  'ground',
  [
    [18.51, 0.33],
    [20.57, 0.33],
  ],
  'felt',
)
const goldBook = track(
  'gold-book',
  'ground',
  [
    [21.03, 0.47],
    [23.12, 0.47],
    [24.95, 0.5],
  ],
  'felt',
)
const towerFloor = track('tower-floor', 'ground', [
  [28.1, 0.36],
  [30.45, 0.35],
  [32, 0.28],
  [34.61, 0.28],
])
const balcony = track('tower-balcony', 'ground', [
  [35.76, 1.98],
  [38.65, 1.98],
  [41.1, 1.55],
  [43.17, 1.55],
])
const roof = track('roof-page', 'ground', [
  [47.7, 0.83],
  [49.82, 0.83],
  [52.43, 0.74],
])
const starHill = track('star-hill', 'ground', [
  [52.85, 0.74],
  [55.46, 0.63],
  [58.91, 0.67],
])
const stage = track('paper-stage', 'ground', [
  [59.35, 0.68],
  [61.95, 0.59],
  [69.5, 0.59],
])

const surface = [
  meadow,
  garden,
  library,
  blueBook,
  greenBook,
  goldBook,
  towerFloor,
  balcony,
  roof,
  starHill,
  stage,
]
const shelves = [
  track(
    'right-window',
    'ground',
    [
      [35.67, 0.62],
      [36.59, 0.62],
    ],
    'felt',
  ),
  track(
    'left-window',
    'ground',
    [
      [34.0, 0.96],
      [34.92, 0.96],
    ],
    'felt',
  ),
  track(
    'right-ledge',
    'ground',
    [
      [35.67, 1.3],
      [36.59, 1.3],
    ],
    'felt',
  ),
  track(
    'left-ledge',
    'ground',
    [
      [34.0, 1.64],
      [34.92, 1.64],
    ],
    'felt',
  ),
]

function ground(at: number) {
  const bed = surface.find((piece) => contains(piece, at))
  if (!bed) throw new Error('Missing paper platform at ' + at)
  return bed
}
const floor = (at: number) => elevationAt(ground(at), at)

const hurdles: Bramble[] = [10.48, 31.45, 39.2, 50.15, 56.4, 63.55].map((at) => [
  at,
  at + 0.28,
  0.068,
  ground(at),
])
const stops = [
  { at: 34.28, bed: towerFloor },
  { at: 36.13, bed: shelves[0] },
  { at: 34.46, bed: shelves[1] },
  { at: 36.13, bed: shelves[2] },
  { at: 34.46, bed: shelves[3] },
  { at: 36.13, bed: balcony },
]

const path: RoutePath = {
  id: 'paper',
  theme: 'paper',
  direction: 1,
  length: 65,
  surface,
  tracks: [...surface, ...shelves],
  checkpoints: [0, 7.88, 13.65, 21.88, 29.1, 33.65, 36.13, 42.65, 48.9, 54.0, 60.9],
  zones: [
    { at: 0, backdrop: 'paper', turf: 'grass', line: 'Олівцевий сад' },
    { at: 13.04, backdrop: 'paper', turf: 'honey', line: 'Книжкові сходи' },
    { at: 28.1, backdrop: 'paper', turf: 'honey', line: 'Вежа з поличками' },
    { at: 47.7, backdrop: 'paper', turf: 'plum', line: 'Зоряні дахи' },
  ],
  gifts: [
    1.12, 5.07, 8.92, 11.67, 14.72, 16.92, 19.39, 22.55, 29.7, 32.73, 37.87, 41.85, 49.12, 54.53,
    57.62, 62, 64.8,
  ].map((at, i) => ({
    at,
    elevation: floor(at),
    kind: (['apple', 'berries', 'cookie'] as const)[i % 3],
  })),
  secrets: [
    {
      at: 22.9,
      elevation: floor(22.9),
      kind: 'paperBird',
      message: 'Паперові пташки вилетіли зі сторінки!',
    },
    {
      at: 58.18,
      elevation: floor(58.18),
      kind: 'paperStars',
      message: 'Олівцеві зірки засвітилися!',
    },
  ],
  motions: [
    {
      kind: 'fold',
      at: 24.34,
      from: goldBook,
      end: 28.63,
      to: towerFloor,
      duration: 2.4,
      arc: 0.13,
    },
    { kind: 'fold', at: 42.94, from: balcony, end: 48.14, to: roof, duration: 2.7, arc: 0.18 },
  ],
  wallClimb: stops.slice(0, -1).map(({ at, bed }, index) => ({
    kind: 'wallHop',
    at,
    from: bed,
    end: stops[index + 1].at,
    to: stops[index + 1].bed,
    duration: 0.76,
    arc: 0.18,
  })),
  brambles: hurdles,
  finale: { at: 66.47, kind: 'paperParty' },
}

export const paperCourse: Course = { length: path.length, path, adventures: [] }
