import { contains, elevationAt, track } from './course'
import type { Course, Drift, Gift, GiftKind, Lantern, RoutePath, Track, Zone } from './course'

type Point = [number, number]
const slope = (id: string, points: Point[]) => track(id, 'ground', points, 'earth')

function floorOf(surface: Track[]) {
  return (at: number) => {
    const bed = surface.find((piece) => contains(piece, at))
    if (!bed) throw new Error('Missing snow at ' + at)
    return elevationAt(bed, at)
  }
}

function gifts(floor: (at: number) => number, list: [number, GiftKind, number?][]): Gift[] {
  return list.map(([at, kind, lift = 0]) => ({ at, kind, elevation: floor(at) + lift }))
}

// ── Goat ridge: narrow slopes and short jumps on foot, a soft hollow underneath. ──
const ridges = [
  slope('ridge-1', [
    [-2, 0],
    [2, 0],
    [4, 0.3],
    [5.4, 0.3],
  ]),
  slope('ridge-2', [
    [6.2, 0.35],
    [8, 0.6],
    [9.4, 0.6],
  ]),
  slope('ridge-3', [
    [10.2, 0.6],
    [12, 0.85],
    [13.4, 0.85],
  ]),
  slope('ridge-4', [
    [14.2, 0.85],
    [17, 0.9],
    [26, 0.9],
  ]),
]
// A missed jump lands in the woolly hollow, which climbs back up to the last ridge.
const hollow = track(
  'snow-hollow',
  'ground',
  [
    [4.6, -0.4],
    [21, -0.4],
    [22.4, 0.9],
  ],
  'cloud',
)
const ridgeFloor = floorOf(ridges)
const goatRidge: RoutePath = {
  id: 'goat-ridge',
  theme: 'snow',
  direction: 1,
  length: 24,
  surface: ridges,
  tracks: [...ridges, hollow],
  checkpoints: [0, 8.2, 17.2, 23],
  zones: [{ at: 0, backdrop: 'goatRidge', turf: 'fleece', line: 'Хребет гірських кіз' }],
  brambles: [[18.6, 18.96, 0.09, ridges[3]]],
  secrets: [
    {
      at: 23.4,
      elevation: ridgeFloor(23.4),
      kind: 'goat',
      message: 'Козеня подарувало смугастий шарф для мамонта!',
    },
  ],
  gifts: gifts(ridgeFloor, [
    [1, 'apple'],
    [7.6, 'berries'],
    [11.6, 'cookie'],
    [15.4, 'apple'],
    [18.78, 'berries', 0.3],
  ]),
}

// ── Bell gutter: one long run of snow that swings through two banked turns and rings bells. ──
const gutterBed = [
  slope('gutter', [
    [-2, 0],
    [3, 0],
    [8, -0.5],
    [11, -0.4],
    [14, -0.8],
    [17, -0.7],
    [21, -0.9],
    [28, -0.9],
  ]),
]
const gutterFloor = floorOf(gutterBed)
const bells: Lantern[] = [6, 9.6, 13, 16.6].map((at) => ({ at, elevation: gutterFloor(at) }))
const bellGutter: RoutePath = {
  id: 'bell-gutter',
  theme: 'snow',
  direction: 1,
  length: 25,
  surface: gutterBed,
  tracks: gutterBed,
  checkpoints: [0, 21.6],
  zones: [{ at: 0, backdrop: 'bellChute', turf: 'fleece', line: 'Ринва дзвіночків' }],
  snow: [{ start: 1, end: 20, banks: [3.6] }],
  lanterns: bells,
  brambles: [],
  secrets: [
    {
      at: 22.6,
      elevation: gutterFloor(22.6),
      kind: 'marmot',
      message: 'Бабак залишив дзвін для мамонта!',
    },
  ],
  gifts: gifts(gutterFloor, [
    [4.6, 'cookie'],
    [11.4, 'apple'],
    [18.4, 'berries'],
    [23.8, 'cookie'],
  ]),
}

// ── The main valley. ──
const valley = [
  slope('mammoth-gate', [
    [-4, 0],
    [2, 0],
    [6, -0.35],
    [10.5, -0.5],
    [13.6, -0.5],
  ]),
  slope('fox-gorge', [
    [13.6, -0.5],
    [16, -0.9],
    [24, -1.3],
    [27, -1.3],
    [30, -1],
    [32.6, -0.9],
  ]),
  slope('form-workshop', [
    [32.6, -0.9],
    [34, -0.9],
    [44, -0.4],
    [46.4, -0.4],
  ]),
  slope('ice-terrace', [
    [46.4, -0.4],
    [68, -0.4],
  ]),
  slope('great-descent', [
    [68, -0.4],
    [72, -0.7],
    [78, -1.3],
    [84, -1.6],
    [86, -1.6],
  ]),
  slope('mammoth-deck', [
    [86, -1.6],
    [87, -1.3],
    [95, -1.3],
  ]),
]
const valleyFloor = floorOf(valley)
const byId = (id: string) => valley.find((piece) => piece.id === id)!

/** The side pocket above the workshop slope, reached only by a jump off the kicker. */
export const formPocket = track(
  'form-pocket',
  'ground',
  [
    [40.4, 0.05],
    [42.8, 0.05],
  ],
  'cloud',
)

const drift = (at: number): Drift => ({ at, track: valley.find((piece) => contains(piece, at))! })

const zones: Zone[] = [
  { at: 0, backdrop: 'snowWorkshop', turf: 'fleece', line: 'Снігова майстерня мамонтів' },
  { at: 13.6, backdrop: 'foxRavine', turf: 'fleece', line: 'Ущелина песця' },
  { at: 32.6, backdrop: 'snowWorkshop', turf: 'fleece', line: 'Майстерня форм' },
  { at: 46.4, backdrop: 'warmTerrace', turf: 'honey', line: 'Тепла стежка під льодом' },
  { at: 64, backdrop: 'snowValley', turf: 'fleece', line: 'Великий спуск' },
]

const path: RoutePath = {
  id: 'snow-mammoth',
  theme: 'snow',
  direction: 1,
  length: 88,
  surface: valley,
  tracks: [...valley, formPocket],
  checkpoints: [0, 11.2, 29.5, 33.2, 44.6, 51.4, 56.8, 65.2],
  zones,
  snow: [
    { start: 3, end: 10, banks: [6.4] },
    { start: 15, end: 29, banks: [17.4, 20.2, 22.8] },
    { start: 34.6, end: 43.4, banks: [35.6] },
    { start: 48, end: 51, banks: [] },
    { start: 53.4, end: 56.4, banks: [] },
    { start: 58.8, end: 61.8, banks: [] },
    { start: 68.6, end: 85, banks: [70.4, 73.6] },
  ],
  drifts: [drift(8.6), drift(25.6), drift(81.6)],
  kickers: [{ at: 39.4, power: 1.95 }],
  brambles: [
    [30.9, 31.26, 0.09, byId('fox-gorge')],
    [52.4, 52.76, 0.09, byId('ice-terrace')],
    [57.8, 58.16, 0.09, byId('ice-terrace')],
  ],
  secrets: [
    {
      at: 28.2,
      elevation: valleyFloor(28.2),
      kind: 'fox',
      message: 'Песець дав повстяну китицю для мамонта!',
    },
    {
      at: 62.8,
      elevation: valleyFloor(62.8),
      kind: 'otter',
      message: 'Видра подарувала клаптиковий плед!',
    },
  ],
  gifts: [
    ...gifts(valleyFloor, [
      [1.4, 'apple'],
      [11.6, 'cookie'],
      [19, 'berries'],
      [31.8, 'apple'],
      [36.8, 'cookie'],
      [45.4, 'berries'],
      [50, 'apple'],
      [55, 'cookie'],
      [60.4, 'berries'],
      [66.4, 'apple'],
      [76, 'cookie'],
      [87.6, 'berries'],
    ]),
    { at: 41.8, kind: 'apple', elevation: 0.05 },
  ],
  finale: { at: 89.2, kind: 'mammoth' },
}

export const snowMammoth: Course = {
  length: path.length,
  path,
  adventures: [
    { at: 12.6, rejoin: 33.8, kind: 'goats', path: goatRidge },
    { at: 45.4, rejoin: 64.6, kind: 'bells', path: bellGutter },
  ],
}
