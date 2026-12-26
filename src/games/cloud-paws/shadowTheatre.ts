import { contains, elevationAt, track } from './course'
import type {
  Bramble,
  Course,
  Gift,
  GiftKind,
  Lamp,
  RoutePath,
  Secret,
  Track,
  Zone,
} from './course'

type Point = [number, number]
const deck = (id: string, points: Point[]) => track(id, 'ground', points, 'earth')
const shadow = (id: string, points: Point[]) => track(id, 'ground', points, 'felt')

function floorOf(surface: Track[]) {
  return (at: number) => {
    const bed = surface.find((piece) => contains(piece, at))
    if (!bed) throw new Error('Missing theatre floor at ' + at)
    return elevationAt(bed, at)
  }
}

function gifts(floor: (at: number) => number, list: [number, GiftKind, number?][]): Gift[] {
  return list.map(([at, kind, lift = 0]) => ({ at, kind, elevation: floor(at) + lift }))
}

function lamp(at: number, bed: Track, shape: Lamp['shape'], shadows: Track[], demo?: true): Lamp {
  return { at, track: bed, shape, shadows, ...(demo ? { demo } : {}) }
}

// ── Owl attic: three short climbs up ladder shadows, cool blue cloth. ──
const attic = [
  deck('attic-floor', [
    [-2, 0],
    [4.6, 0],
  ]),
  deck('attic-beam-1', [
    [6, 0.5],
    [9.4, 0.5],
  ]),
  deck('attic-beam-2', [
    [10.8, 1],
    [14.4, 1],
  ]),
  deck('attic-roost', [
    [15.8, 1.5],
    [24, 1.5],
  ]),
]
const atticFloor = floorOf(attic)
const owlAttic: RoutePath = {
  id: 'owl-attic',
  theme: 'theatre',
  direction: 1,
  length: 21,
  surface: attic,
  tracks: attic,
  checkpoints: [0, 6.6, 11, 16.4],
  zones: [{ at: 0, backdrop: 'owlAttic', turf: 'blue', line: 'Горище сови' }],
  lamps: [
    lamp(3.6, attic[0], 'ladder', [
      shadow('ladder-1', [
        [4.6, 0],
        [6, 0.5],
      ]),
    ]),
    lamp(8.6, attic[1], 'ladder', [
      shadow('ladder-2', [
        [9.4, 0.5],
        [10.8, 1],
      ]),
    ]),
    lamp(13.6, attic[2], 'ladder', [
      shadow('ladder-3', [
        [14.4, 1],
        [15.8, 1.5],
      ]),
    ]),
  ],
  // A low tuft with a full run-up from the flag; the cookie hangs on the arc over it.
  brambles: [[12.5, 12.86, 0.09, attic[2]]],
  secrets: [
    {
      at: 18.4,
      elevation: atticFloor(18.4),
      kind: 'owl',
      message: 'Сова подарувала місячну гірлянду для вистави!',
    },
  ],
  gifts: gifts(atticFloor, [
    [1.6, 'apple'],
    [7.4, 'berries'],
    [12.68, 'cookie', 0.3],
    [17, 'apple', 0.3],
    [20, 'berries'],
  ]),
}

// ── Swallow balcony: a fan of cloth up to the rail, a hop to the velvet edge, a net below. ──
const balcony = [
  deck('swallow-ledge', [
    [-2, 0],
    [3.6, 0],
  ]),
  deck('velvet-rail', [
    [6.4, 0.7],
    [8.4, 0.7],
  ]),
  deck('velvet-edge', [
    [9.2, 0.8],
    [13, 0.8],
  ]),
  deck('swallow-nest', [
    [13, 0.8],
    [21, 0.8],
  ]),
]
// The safety net catches a missed hop and climbs back to the nest.
const net = track(
  'safety-net',
  'ground',
  [
    [6.2, -0.3],
    [11.6, -0.3],
    [13, 0.8],
  ],
  'cloud',
)
const balconyFloor = floorOf(balcony)
const swallowBalcony: RoutePath = {
  id: 'swallow-balcony',
  theme: 'theatre',
  direction: 1,
  length: 18,
  surface: balcony,
  tracks: [...balcony, net],
  checkpoints: [0, 13.8],
  zones: [{ at: 0, backdrop: 'swallowBalcony', turf: 'honey', line: 'Балкон ластівки' }],
  lamps: [
    lamp(2.8, balcony[0], 'fan', [
      shadow('cloth-fan', [
        [3.6, 0],
        [6.4, 0.7],
      ]),
    ]),
  ],
  brambles: [],
  secrets: [
    {
      at: 15.6,
      elevation: balconyFloor(15.6),
      kind: 'swallow',
      message: 'Ластівка принесла пір’я для дракона!',
    },
  ],
  gifts: [
    ...gifts(balconyFloor, [
      [1.4, 'cookie'],
      [7.4, 'apple'],
      [11.4, 'cookie'],
      [17, 'apple'],
    ]),
    // Over the hop to the velvet edge.
    { at: 8.8, kind: 'berries', elevation: 1.05 },
  ],
}

// ── The main stage. ──
const stage = [
  deck('stage-front', [
    [-4, 0],
    [5.2, 0],
  ]),
  // The apron is a step up, so the first shadows climb and drop instead of lying flat.
  deck('apron', [
    [6.6, 0.3],
    [9, 0.3],
  ]),
  deck('fork-dais', [
    [10.6, 0],
    [14.4, 0],
  ]),
  deck('pantry', [
    [14.4, 0],
    [15.4, -0.3],
    [18.6, -0.3],
  ]),
  deck('pantry-tunnel', [
    [21.4, -0.62],
    [25, -0.62],
    [26.2, -0.5],
    [28.4, -0.5],
  ]),
  deck('pantry-stairs', [
    [28.4, -0.5],
    [30.6, -0.12],
    [32, 0],
  ]),
  deck('wide-dais', [
    [32, 0],
    [35.6, 0],
  ]),
  deck('middle-dais', [
    [37.2, 0.45],
    [39.6, 0.45],
  ]),
  deck('balcony', [
    [41.2, 0.9],
    [45.6, 0.9],
  ]),
  deck('cable-steps', [
    [45.6, 0.9],
    [47.4, 0.2],
    [49.4, -0.3],
  ]),
  deck('drum-deck', [
    [49.4, -0.3],
    [51.4, -0.3],
  ]),
  deck('hedgehog-yard', [
    [55.6, -0.3],
    [58, -0.3],
    [59.6, 0.3],
    [62, 0.3],
  ]),
  deck('dragon-dais', [
    [62, 0.3],
    [64.6, 0.3],
  ]),
  deck('grand-balcony', [
    [72.4, 1.2],
    [80, 1.2],
  ]),
]
const stageFloor = floorOf(stage)
const byId = (id: string) => stage.find((piece) => piece.id === id)!

/** The dragon's shadow: tail up to its back, a dip, a rise by the head onto the balcony. */
export const dragonSpine = shadow('dragon-spine', [
  [64.6, 0.3],
  [66.6, 0.85],
  [68.6, 0.75],
  [71.2, 1.2],
  [72.4, 1.2],
])

const lamps: Lamp[] = [
  // The mouse shows the spoon first; the child does the next lamp alone.
  lamp(
    3.4,
    byId('stage-front'),
    'spoon',
    [
      shadow('spoon', [
        [5.2, 0],
        [6.6, 0.3],
      ]),
    ],
    true,
  ),
  lamp(8.1, byId('apron'), 'spoon', [
    shadow('ladle', [
      [9, 0.3],
      [10.6, 0],
    ]),
  ]),
  lamp(17.8, byId('pantry'), 'wheel', [
    shadow('wheel-slope', [
      [18.6, -0.3],
      [21.4, -0.62],
    ]),
  ]),
  lamp(34.8, byId('wide-dais'), 'fan', [
    shadow('rehearsal-low', [
      [35.6, 0],
      [37.2, 0.45],
    ]),
  ]),
  lamp(38.8, byId('middle-dais'), 'fan', [
    shadow('rehearsal-high', [
      [39.6, 0.45],
      [41.2, 0.9],
    ]),
  ]),
  lamp(50.6, byId('drum-deck'), 'drum', [
    shadow('drum-bridge', [
      [51.4, -0.3],
      [55.6, -0.3],
    ]),
  ]),
  lamp(63.8, byId('dragon-dais'), 'dragon', [dragonSpine]),
]

const zones: Zone[] = [
  { at: 0, backdrop: 'theatreStage', turf: 'plum', line: 'Театр кишенькових тіней' },
  { at: 14.4, backdrop: 'mouseStorage', turf: 'honey', line: 'Комори мишей' },
  { at: 32, backdrop: 'theatreStage', turf: 'plum', line: 'Репетиція' },
  { at: 45.6, backdrop: 'hedgehogUnderstage', turf: 'blue', line: 'Підсцення їжака' },
  { at: 62, backdrop: 'theatreFinale', turf: 'plum', line: 'Дракон на всю сцену' },
]

const brambles: Bramble[] = [
  [23.6, 23.96, 0.09, byId('pantry-tunnel')],
  // On the flat floor of the yard, well before its slope, with a flag a full run-up behind.
  [57, 57.36, 0.09, byId('hedgehog-yard')],
]

const secrets: Secret[] = [
  {
    at: 27.4,
    elevation: stageFloor(27.4),
    kind: 'pantryMice',
    message: 'Мишки з комори дали маріонетку для вистави!',
  },
  {
    at: 58.6,
    elevation: stageFloor(58.6),
    kind: 'hedgehog',
    message: 'Їжак віддав котушку золотих брязкалець!',
  },
]

const path: RoutePath = {
  id: 'shadow-theatre',
  theme: 'theatre',
  direction: 1,
  length: 75.2,
  surface: stage,
  tracks: stage,
  checkpoints: [0, 7.2, 11, 21.8, 32.6, 41.8, 55.9, 62.4],
  zones,
  lamps,
  brambles,
  secrets,
  gifts: gifts(stageFloor, [
    [1.6, 'apple'],
    [7.6, 'cookie'],
    [13.2, 'berries'],
    [16.4, 'apple'],
    [23.78, 'cookie', 0.3],
    [25.8, 'berries', 0.36],
    [30, 'apple'],
    [38.2, 'cookie'],
    [44.4, 'berries'],
    [48.4, 'apple'],
    [57.18, 'berries', 0.3],
    [60.6, 'apple'],
    [74, 'apple'],
  ]).concat({ at: 53.6, kind: 'cookie', elevation: 0.06 }),
  finale: { at: 76.4, kind: 'shadowBow' },
}

export const shadowTheatre: Course = {
  length: path.length,
  path,
  adventures: [
    { at: 11.8, rejoin: 33.2, kind: 'owl', path: owlAttic },
    { at: 42.8, rejoin: 62.8, kind: 'swallow', path: swallowBalcony },
  ],
}
