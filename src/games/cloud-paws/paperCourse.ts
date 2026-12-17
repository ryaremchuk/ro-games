import { contains, elevationAt, track } from './course'
import type { Bramble, Course, RoutePath, Track, WallClimb } from './course'

const meadow = track('pencil-meadow', 'ground', [
  [-3, 0],
  [2.2, 0],
  [4.1, -0.07],
  [6.65, -0.07],
])
const steppingStones = [
  [8.05, 8.98, -0.06],
  [10.1, 10.98, -0.055],
  [12.05, 13.22, -0.03],
  [14.08, 15.22, 0.07],
].map(([start, end, height], index) =>
  track(`paper-stone-${index + 1}`, 'ground', [
    [start, height],
    [end, height],
  ]),
)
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
  ...steppingStones,
  blueBook,
  greenBook,
  goldBook,
  towerFloor,
  balcony,
  roof,
  starHill,
  stage,
]
const paperSteps = [
  track(
    'paper-step-1',
    'ground',
    [
      [3.22, 0.15],
      [4.32, 0.23],
      [5.08, 0.25],
    ],
    'felt',
  ),
  ...[
    [5.39, 6.91, 0.39],
    [6.94, 8.56, 0.58],
    [8.45, 10.14, 0.77],
    [9.75, 12.11, 0.95],
    [12.05, 14.51, 1.15],
    [14.11, 15.89, 1.36],
    [15.48, 17.87, 1.51],
    [16.88, 18.96, 1.66],
  ].map(([start, end, height], index) =>
    track(
      'paper-step-' + (index + 2),
      'ground',
      [
        [start, height],
        [end, height],
      ],
      'felt',
    ),
  ),
]
const ninjaShelves = [
  [11.81, 15.24, 1.6],
  [9.77, 12.08, 1.77],
  [7.1, 9.52, 1.88],
  [4.66, 6.87, 1.98],
  [-1.55, 3.87, 2.07],
].map(([start, end, height], index) =>
  track(
    'ninja-shelf-' + (index + 1),
    'ground',
    [
      [start, height],
      [end, height],
    ],
    'felt',
  ),
)
const lowerPage = track('lower-page', 'ground', [
  [6.38, -0.28],
  [9.4, -0.31],
  [14.35, -0.36],
  [18.55, -0.33],
])
const lowerShelves = [
  [18.44, 19.99, -0.18],
  [19.35, 20.71, -0.05],
  [20.42, 21.58, 0.075],
  [21.09, 22.43, 0.265],
].map(([start, end, height], index) =>
  track(
    'lower-shelf-' + (index + 1),
    'ground',
    [
      [start, height],
      [end, height],
    ],
    'felt',
  ),
)
const towerShelves = [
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

const hurdles: Bramble[] = [31.45, 39.2, 50.15, 56.4, 63.55].map((at) => [
  at,
  at + 0.28,
  0.068,
  ground(at),
])
const towerStops = [
  { at: 34.28, bed: towerFloor },
  { at: 36.13, bed: towerShelves[0] },
  { at: 34.46, bed: towerShelves[1] },
  { at: 36.13, bed: towerShelves[2] },
  { at: 34.46, bed: towerShelves[3] },
  { at: 36.13, bed: balcony },
]
const lowerStops = [
  { at: 18.32, bed: lowerPage },
  { at: 19.22, bed: lowerShelves[0] },
  { at: 20.19, bed: lowerShelves[1] },
  { at: 21.06, bed: lowerShelves[2] },
  { at: 21.76, bed: lowerShelves[3] },
  { at: 22.13, bed: goldBook },
]

function climb(stops: { at: number; bed: Track }[], duration = 0.76): WallClimb {
  return stops.slice(0, -1).map(({ at, bed }, index) => ({
    kind: 'wallHop',
    at,
    from: bed,
    end: stops[index + 1].at,
    to: stops[index + 1].bed,
    duration,
    arc: 0.18,
  }))
}

export const paperTowerClimb = climb(towerStops)

const slideLanding = 21.55

const path: RoutePath = {
  id: 'paper',
  theme: 'paper',
  direction: 1,
  length: 65,
  surface,
  tracks: [lowerPage, ...lowerShelves, ...surface, ...paperSteps, ...ninjaShelves, ...towerShelves],
  checkpoints: [0, 21.88, 29.1, 33.65, 36.13, 42.65, 48.9, 54.0, 60.9],
  zones: [
    { at: 0, backdrop: 'paper', turf: 'grass', line: 'Олівцевий сад' },
    { at: 13.04, backdrop: 'paper', turf: 'honey', line: 'Книжкові сходи' },
    { at: 28.1, backdrop: 'paper', turf: 'honey', line: 'Вежа з поличками' },
    { at: 47.7, backdrop: 'paper', turf: 'plum', line: 'Зоряні дахи' },
  ],
  gifts: [
    1.12, 5.07, 16.92, 19.39, 22.55, 29.7, 32.73, 37.87, 41.85, 49.12, 54.53, 57.62, 62, 64.8,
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
      kind: 'paperSlide',
      at: 18.78,
      from: paperSteps[paperSteps.length - 1],
      end: slideLanding,
      to: goldBook,
      duration: 5.2,
      arc: 0,
      forwardOnly: true,
      curve: [
        [
          [19.74, 1.66],
          [20.3, 1.02],
          [20.85, 0.97],
        ],
        [
          [21.78, 0.88],
          [23.4, 0.87],
          [23.43, 1.69],
        ],
        [
          [23.46, 2.15],
          [23, 2.48],
          [22.25, 2.48],
        ],
        [
          [21.5, 2.48],
          [20.99, 2.15],
          [21.04, 1.72],
        ],
        [
          [21.09, 1.29],
          [21.72, 1.1],
          [22.4, 1.12],
        ],
        [
          [23.23, 1.14],
          [23.69, 0.86],
          [24.36, 0.85],
        ],
        [
          [25.15, 0.84],
          [26.44, 0.84],
          [26.48, 1.39],
        ],
        [
          [26.52, 1.77],
          [26.03, 2.02],
          [25.43, 2.02],
        ],
        [
          [24.86, 2.02],
          [24.35, 1.78],
          [24.43, 1.44],
        ],
        [
          [24.51, 1.1],
          [25.11, 1.03],
          [25.55, 1.02],
        ],
        [
          [26.13, 1.01],
          [26.78, 0.76],
          [26.25, 0.73],
        ],
        [
          [25.7, 0.7],
          [24.65, 0.65],
          [23.55, 0.65],
        ],
        [
          [22.77, 0.65],
          [21.95, 0.62],
          [slideLanding, elevationAt(goldBook, slideLanding)],
        ],
      ],
    },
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
  wallClimbs: [climb(lowerStops), paperTowerClimb],
  ninjaBonus: {
    climb: climb(
      [
        { at: 18.61, bed: paperSteps[8] },
        { at: 14.68, bed: ninjaShelves[0] },
        { at: 11.29, bed: ninjaShelves[1] },
        { at: 8.49, bed: ninjaShelves[2] },
        { at: 5.31, bed: ninjaShelves[3] },
        { at: -0.72, bed: ninjaShelves[4] },
      ],
      0.96,
    ),
    glide: {
      kind: 'parachute',
      at: -0.72,
      from: ninjaShelves[4],
      end: 1.55,
      to: meadow,
      duration: 2.85,
      arc: 0.11,
    },
  },
  brambles: hurdles,
  mice: [
    { at: 4.9, track: meadow },
    { at: 9.7, track: lowerPage },
    { at: 12.9, track: lowerPage },
    { at: 13.8, track: paperSteps[5] },
    { at: 16.9, track: lowerPage },
    { at: 17.7, track: blueBook },
    { at: 20.25, track: greenBook },
    { at: 23.55, track: goldBook },
    { at: 30.9, track: towerFloor },
    { at: 37.9, track: balcony },
    { at: 41.55, track: balcony },
    { at: 51.4, track: roof },
    { at: 57.25, track: starHill },
    { at: 62.7, track: stage },
  ].map((spawn, index) => ({ ...spawn, speed: 0.67 + (index % 3) * 0.065 })),
  birdPatrols: [
    { left: -1.8, right: 11.5, height: 0.62 },
    { left: 13, right: 26.7, height: 1.14 },
    { left: 28.7, right: 44.5, height: 2.22 },
    { left: 47.9, right: 64.8, height: 1.32 },
  ],
  finale: { at: 66.47, kind: 'paperParty' },
}

export const paperCourse: Course = { length: path.length, path, adventures: [] }
