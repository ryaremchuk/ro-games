import { contains, elevationAt, track } from './course'
import type { Course, GiftKind, Motion, MovingHazard, RoutePath } from './course'

const surface = [
  track('delivery', 'ground', [
    [-4, 0],
    [4, 0],
    [6.9, -0.11],
    [10.25, -0.11],
  ]),
  track('assembly-one', 'ground', [
    [10.64, -0.1],
    [13.55, -0.01],
    [17.44, -0.01],
    [21.15, 0.12],
  ]),
  track('assembly-two', 'ground', [
    [21.61, 0.12],
    [24.2, 0.19],
    [27.55, 0.19],
    [30.62, 0.13],
  ]),
  track('test-corridor', 'ground', [
    [34.45, 0.62],
    [37.81, 0.62],
    [41.35, 0.52],
    [44.95, 0.52],
  ]),
  track('meter-bridge', 'ground', [
    [45.37, 0.52],
    [48.37, 0.62],
    [52.9, 0.62],
  ]),
  track('brass-deck', 'ground', [
    [53.38, 0.59],
    [56.15, 0.49],
    [60.6, 0.49],
    [63.55, 0.45],
  ]),
  track('vertical-gate', 'ground', [
    [67.23, 1.3],
    [70.65, 1.3],
    [74.48, 1.18],
    [77.91, 1.18],
  ]),
  track('conveyor-deck', 'ground', [
    [78.34, 1.17],
    [82.04, 1.31],
    [85.9, 1.31],
    [87.3, 1.24],
  ]),
  track('cargo-platform', 'ground', [
    [91.73, 0.67],
    [95.26, 0.67],
    [99.53, 0.61],
    [103.85, 0.61],
  ]),
  track('launch-floor', 'ground', [
    [104.27, 0.62],
    [107.63, 0.73],
    [110.81, 0.73],
    [118, 0.73],
  ]),
]

function ground(at: number) {
  const bed = surface.find((piece) => contains(piece, at))
  if (!bed) throw new Error('Missing factory platform at ' + at)
  return bed
}

const floor = (at: number) => elevationAt(ground(at), at)
const laser = (at: number, period: number, offset: number): MovingHazard => ({
  kind: 'laser',
  track: ground(at),
  at,
  width: 0.33,
  height: 0.082,
  period,
  offset,
})
const patrol = (from: number, to: number, period: number, offset: number): MovingHazard => ({
  kind: 'patrol',
  track: ground(from),
  from,
  to,
  width: 0.28,
  height: 0.082,
  period,
  offset,
})

const paths: [number, number, number][] = [
  [29.94, 35.12, 0.18],
  [62.85, 68.13, 0.25],
  [86.58, 92.29, 0.32],
]
const motions: Motion[] = paths.map(([at, end, arc]) => ({
  at,
  from: ground(at),
  end,
  to: ground(end),
  arc,
  duration: 2.1 + Math.abs(floor(end) - floor(at)) * 1.05,
  kind: 'lift',
}))

const treats: [number, GiftKind][] = [
  [1.1, 'apple'],
  [4.29, 'cookie'],
  [9.1, 'berries'],
  [12.72, 'apple'],
  [19.38, 'berries'],
  [26.9, 'cookie'],
  [29.1, 'apple'],
  [36.1, 'cookie'],
  [40.1, 'berries'],
  [46.28, 'apple'],
  [51.75, 'cookie'],
  [54.49, 'berries'],
  [59.82, 'apple'],
  [62.29, 'cookie'],
  [70.21, 'apple'],
  [73.91, 'berries'],
  [80.29, 'cookie'],
  [85.18, 'berries'],
  [93.09, 'cookie'],
  [98.98, 'apple'],
  [102.72, 'berries'],
  [106.29, 'apple'],
  [111.37, 'cookie'],
]

const path: RoutePath = {
  id: 'toy-factory',
  theme: 'factory',
  direction: 1,
  length: 114,
  surface,
  tracks: surface,
  checkpoints: [
    0, 7.25, 11.75, 20.15, 23.19, 28.64, 35.82, 42.35, 48.27, 54.18, 61.87, 69.38, 75.25, 81.6, 86,
    92.92, 101.73, 107.5,
  ],
  zones: [
    {
      at: 0,
      backdrop: 'assemblyHall',
      turf: 'honey',
      line: 'Цех іграшок',
      movement: { walkSpeed: 1.02 },
    },
    { at: 32.2, backdrop: 'testingHall', turf: 'blue', line: 'Зала світлових воріт' },
    {
      at: 65.2,
      backdrop: 'liftTower',
      turf: 'plum',
      line: 'Вежа підйомників',
      movement: { walkSpeed: 1.13 },
    },
    {
      at: 90.1,
      backdrop: 'dispatchHall',
      turf: 'honey',
      line: 'Свято Великого Робота',
      movement: { walkSpeed: 1.08 },
    },
  ],
  movingHazards: [
    patrol(5.5, 6.18, 4.24, 0.2),
    laser(15.05, 4.85, 0.8),
    patrol(17.52, 18.29, 4.4, 1.2),
    laser(25.07, 4.5, 1.4),
    laser(37.53, 4.6, 0.4),
    patrol(40.5, 41.2, 4.7, 2.4),
    patrol(49.81, 50.47, 4.1, 1.5),
    laser(56.47, 4.35, 1),
    laser(59.08, 4.6, 2.4),
    patrol(71.6, 72.36, 4.0, 2),
    laser(74.88, 4.4, 1.3),
    patrol(83.18, 84.02, 4.4, 0.65),
    laser(95.94, 4.7, 0.8),
    patrol(99.58, 100.38, 4.4, 2.7),
    laser(109.1, 4.5, 1.2),
  ],
  motions,
  brambles: [],
  gifts: treats.map(([at, kind]) => ({ at, kind, elevation: floor(at) })),
  secrets: [
    {
      at: 27.92,
      elevation: floor(27.92),
      kind: 'factoryBot',
      message: 'Маленький робот помахав Хмаролапові!',
    },
    {
      at: 80.72,
      elevation: floor(80.72),
      kind: 'factoryGears',
      message: 'Усі шестерні засяяли й закрутилися!',
    },
  ],
  finale: { at: 115.21, kind: 'factoryParty' },
}

export const factoryCourse: Course = { length: path.length, path, adventures: [] }
