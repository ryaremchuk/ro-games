import { contains, elevationAt, track } from './course'
import type { Course, GiftKind, RoutePath, SecretKind, Zone } from './course'

type Point = [at: number, elevation: number]
type Bubble = [from: number, to: number, arc: number]
type SeaSecret = [at: number, kind: SecretKind, message: string]

interface ReefPlan {
  id: string
  direction: RoutePath['direction']
  length: number
  beds: Point[][]
  zones: Zone[]
  checkpoints: number[]
  hazards: number[]
  bubbles: Bubble[]
  lamps: number[]
  treats: [at: number, kind: GiftKind][]
  secrets: SeaSecret[]
  finale?: RoutePath['finale']
}

function reef(plan: ReefPlan): RoutePath {
  const { id, direction, length, zones, checkpoints } = plan
  const surface = plan.beds.map((points, index) => track(id + '-' + index, 'ground', points))
  const bedAt = (at: number) => {
    const bed = surface.find((piece) => contains(piece, at))
    if (!bed) throw new Error('Missing reef at ' + id + '/' + at)
    return bed
  }
  const floor = (at: number) => elevationAt(bedAt(at), at)

  return {
    id,
    theme: 'ocean',
    direction,
    length,
    surface,
    tracks: surface,
    zones,
    checkpoints,
    brambles: plan.hazards.map((at) => [at, at + 0.31, 0.075, bedAt(at)]),
    motions: plan.bubbles.map(([at, end, arc]) => ({
      kind: 'bubble',
      at,
      end,
      arc,
      duration: 1.9 + (end - at) * 0.16,
      from: bedAt(at),
      to: bedAt(end),
    })),
    gifts: plan.treats.map(([at, kind]) => ({ at, elevation: floor(at), kind })),
    lanterns: plan.lamps.map((at) => ({ at, elevation: floor(at) + 0.19 })),
    secrets: plan.secrets.map(([at, kind, message]) => ({
      at,
      elevation: floor(at),
      kind,
      message,
    })),
    finale: plan.finale,
  }
}

const city = reef({
  id: 'lantern-sea',
  direction: 1,
  length: 90,
  beds: [
    [
      [-4, 0],
      [2.2, 0],
      [4, -0.12],
      [6.3, -0.12],
    ],
    [
      [6.66, -0.11],
      [9.5, 0.04],
      [11.4, 0.04],
    ],
    [
      [14, -0.21],
      [16.2, -0.21],
      [19.5, -0.26],
      [22.8, -0.16],
    ],
    [
      [23.2, -0.16],
      [25.5, 0.02],
      [28, 0.03],
      [31.1, -0.07],
    ],
    [
      [31.52, -0.08],
      [34.8, -0.14],
      [37.6, -0.02],
    ],
    [
      [40.2, 0.18],
      [42.3, 0.18],
      [44.9, 0.03],
    ],
    [
      [45.25, 0.03],
      [48.4, -0.13],
      [50.15, -0.13],
      [54, 0.04],
    ],
    [
      [54.4, 0.04],
      [57.4, 0.01],
      [60.9, -0.13],
      [63.3, -0.13],
    ],
    [
      [66.7, -0.36],
      [68.7, -0.33],
      [71.8, -0.39],
    ],
    [
      [72.2, -0.38],
      [75.1, -0.19],
      [78.7, -0.22],
    ],
    [
      [79.15, -0.2],
      [82.4, 0],
      [85.4, 0.07],
    ],
    [
      [85.79, 0.07],
      [88.2, 0.13],
      [94, 0.13],
    ],
  ],
  zones: [
    { at: 0, backdrop: 'lagoon', turf: 'blue', line: 'Сонячна лагуна' },
    {
      at: 24,
      backdrop: 'jellyGarden',
      turf: 'blue',
      line: 'Стежка крізь зарості',
      movement: { walkSpeed: 1.08 },
    },
    { at: 52, backdrop: 'lagoon', turf: 'blue', line: 'Коралові тераси' },
    {
      at: 65.8,
      backdrop: 'lanternCity',
      turf: 'plum',
      line: 'Місто сплячих ліхтариків',
      movement: { walkSpeed: 1.06 },
    },
  ],
  checkpoints: [0, 14.9, 24.9, 35.2, 46.1, 59.4, 67.7, 76, 86.6],
  hazards: [26.95, 33.45, 47.02, 51.55, 56.38, 69.43, 75.01, 82.18],
  bubbles: [
    [10.75, 14.55, 0.29],
    [36.98, 40.85, 0.24],
    [62.72, 67.2, 0.32],
  ],
  lamps: [3.42, 24.15, 41.62, 61.74, 77.37, 88.17],
  treats: [
    [1.12, 'apple'],
    [8.63, 'cookie'],
    [15.42, 'berries'],
    [21.63, 'apple'],
    [29.5, 'berries'],
    [34.52, 'cookie'],
    [43.93, 'apple'],
    [46.67, 'berries'],
    [51.04, 'cookie'],
    [58.2, 'apple'],
    [60.82, 'berries'],
    [68.37, 'cookie'],
    [75.68, 'apple'],
    [82.67, 'cookie'],
    [87.72, 'berries'],
  ],
  secrets: [[20.42, 'shoal', 'Між коралами затанцювала зграйка рибок!']],
  finale: { at: 91, kind: 'lanternParty' },
})

const jellyGarden = reef({
  id: 'jelly-garden',
  direction: 1,
  length: 83.5,
  beds: [
    [
      [-3, 0.04],
      [2.5, 0.04],
      [5.13, -0.06],
      [7.8, 0.04],
    ],
    [
      [8.22, 0.04],
      [11.05, 0.16],
      [13.2, 0.18],
    ],
    [
      [15.8, 0.53],
      [19.4, 0.62],
      [22.7, 0.53],
    ],
    [
      [23.16, 0.55],
      [25.3, 0.66],
      [28.6, 0.71],
    ],
    [
      [29, 0.71],
      [32.5, 0.6],
      [35.6, 0.65],
    ],
    [
      [38.7, 0.98],
      [41.9, 1.02],
      [45.7, 0.96],
    ],
    [
      [46.19, 0.98],
      [48.7, 1.14],
      [52.8, 1.21],
    ],
    [
      [53.3, 1.18],
      [56.4, 1.03],
      [59.8, 1.06],
    ],
    [
      [63, 1.48],
      [66.3, 1.54],
      [69.6, 1.41],
    ],
    [
      [70.05, 1.42],
      [72.5, 1.31],
      [76.36, 1.31],
    ],
    [
      [76.81, 1.32],
      [79.9, 1.47],
      [87, 1.47],
    ],
  ],
  zones: [
    {
      at: 0,
      backdrop: 'jellyGarden',
      turf: 'blue',
      line: 'Сад медуз',
      movement: { walkSpeed: 1.02 },
    },
    {
      at: 30.4,
      backdrop: 'lanternCity',
      turf: 'plum',
      line: 'Фіолетові зарості',
      movement: { walkSpeed: 1.05 },
    },
    {
      at: 62.5,
      backdrop: 'jellyGarden',
      turf: 'blue',
      line: 'Танок медуз',
      movement: { walkSpeed: 1.08 },
    },
  ],
  checkpoints: [0, 10.19, 17.12, 25.03, 34.12, 43.56, 55.45, 64.4, 73.42, 77.76],
  hazards: [18.6, 25.86, 32.53, 42.71, 49.56, 57.21, 66.91, 72.89, 80.48],
  bubbles: [
    [12.64, 16.48, 0.23],
    [35.13, 39.35, 0.29],
    [59.23, 63.81, 0.25],
  ],
  lamps: [4.46, 20.92, 30.43, 41.12, 55.07, 71.31, 81.8],
  treats: [
    [2.78, 'berries'],
    [9.14, 'apple'],
    [16.94, 'cookie'],
    [21.04, 'berries'],
    [24.99, 'apple'],
    [34.14, 'cookie'],
    [40.18, 'berries'],
    [47.23, 'cookie'],
    [51.35, 'apple'],
    [58.08, 'berries'],
    [66.12, 'cookie'],
    [73.04, 'apple'],
    [82.54, 'berries'],
  ],
  secrets: [[64.91, 'jellies', 'Ціла зграйка медуз спалахнула й закружляла!']],
})

const shipwreck = reef({
  id: 'sunken-wreck',
  direction: -1,
  length: 84,
  beds: [
    [
      [-3, 0],
      [2.1, 0],
      [5, -0.14],
      [8.2, -0.18],
    ],
    [
      [8.59, -0.17],
      [11.4, -0.09],
      [14.7, -0.12],
    ],
    [
      [17.4, -0.53],
      [20.37, -0.55],
      [23.6, -0.66],
    ],
    [
      [24.05, -0.66],
      [27.2, -0.52],
      [30.65, -0.52],
    ],
    [
      [31.09, -0.52],
      [33.9, -0.62],
      [37.79, -0.61],
    ],
    [
      [38.24, -0.61],
      [41.25, -0.42],
      [44.6, -0.46],
    ],
    [
      [47.6, -0.94],
      [49.24, -0.94],
      [53.78, -0.91],
    ],
    [
      [54.2, -0.91],
      [57.36, -0.72],
      [60.7, -0.82],
    ],
    [
      [61.13, -0.81],
      [63.9, -0.93],
      [66.81, -0.91],
    ],
    [
      [69.9, -0.64],
      [72.4, -0.64],
      [75.75, -0.52],
    ],
    [
      [76.15, -0.51],
      [78.3, -0.43],
      [87, -0.43],
    ],
  ],
  zones: [
    {
      at: 0,
      backdrop: 'sunkenShip',
      turf: 'honey',
      line: 'До затонулого корабля',
      movement: { walkSpeed: 1.05 },
    },
    { at: 38.5, backdrop: 'lanternCity', turf: 'plum', line: 'Трюм із потаємними вогниками' },
    {
      at: 69,
      backdrop: 'sunkenShip',
      turf: 'honey',
      line: 'Вогники на палубі',
      movement: { walkSpeed: 1.08 },
    },
  ],
  checkpoints: [0, 10.4, 18.81, 26.08, 35.62, 40.06, 49.67, 56.22, 64.5, 71.57, 77.84],
  hazards: [5.75, 12.7, 21.05, 27.7, 35.13, 42.49, 51.13, 58.27, 63.12, 73.19, 79.11],
  bubbles: [
    [14.05, 18.07, 0.24],
    [43.91, 48.23, 0.35],
    [66.22, 70.54, 0.26],
  ],
  lamps: [3.36, 11.72, 19.49, 32.15, 40.61, 56.77, 71.7, 81.55],
  treats: [
    [1.36, 'cookie'],
    [9.58, 'apple'],
    [19.9, 'berries'],
    [25.43, 'cookie'],
    [29.48, 'berries'],
    [33.18, 'apple'],
    [39.61, 'cookie'],
    [49.61, 'berries'],
    [55.6, 'apple'],
    [59.55, 'cookie'],
    [65.41, 'berries'],
    [72.19, 'apple'],
    [82.44, 'cookie'],
  ],
  secrets: [[50.12, 'wreck', 'Під палубою прокинулися корабельні вогники!']],
})

export const lanternSea: Course = {
  length: city.length,
  path: city,
  adventures: [
    { at: 16.2, rejoin: 19.5, kind: 'jelly', path: jellyGarden },
    { at: 48.4, rejoin: 50.15, kind: 'wreck', path: shipwreck },
  ],
}
