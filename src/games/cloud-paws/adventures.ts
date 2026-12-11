import { track } from './course'
import type { Bramble, RoutePath } from './course'
import { movementProfiles } from './movement'

// Positions advance in travel order on either path. The cave is drawn facing left.
const clouds = [
  track(
    'windward',
    'sky',
    [
      [-2, 0.2],
      [1, 0.24],
      [3.7, 0.35],
      [6.3, 0.45],
    ],
    'cloud',
  ),
  track(
    'kite-ridge',
    'sky',
    [
      [6.76, 0.43],
      [7.9, 0.44],
      [9.2, 0.58],
      [10.53, 0.62],
    ],
    'cloud',
  ),
  track(
    'magnet-ridge',
    'sky',
    [
      [12.27, 1.37],
      [14, 1.39],
      [16.15, 1.62],
      [17.8, 1.64],
    ],
    'cloud',
  ),
  track(
    'sunbreak',
    'sky',
    [
      [18.31, 1.63],
      [20.2, 1.62],
      [22.5, 1.86],
      [24.55, 1.88],
    ],
    'cloud',
  ),
  track(
    'helmet-ledge',
    'sky',
    [
      [25.05, 1.87],
      [26.75, 1.9],
      [28.4, 2.12],
      [31.65, 2.24],
    ],
    'cloud',
  ),
  track(
    'low-orbit',
    'sky',
    [
      [32.72, 2.23],
      [34.1, 2.29],
      [36.5, 2.16],
      [38.6, 2.19],
    ],
    'rock',
  ),
  track(
    'satellites',
    'sky',
    [
      [39.74, 2.21],
      [41.5, 2.35],
      [43.55, 2.5],
      [46.8, 2.58],
    ],
    'rock',
  ),
  track(
    'observatory',
    'sky',
    [
      [47.93, 2.6],
      [49.4, 2.68],
      [52.25, 2.88],
      [58, 2.88],
    ],
    'rock',
  ),
]

export const skyPath: RoutePath = {
  id: 'sky',
  direction: 1,
  length: 55.4,
  surface: clouds,
  tracks: clouds,
  checkpoints: [0, 14.75, 28.7, 42.25],
  zones: [
    { at: 0, backdrop: 'sky', turf: 'blue', movement: { walkSpeed: 0.98 }, line: 'Над хмарами' },
    {
      at: 13,
      backdrop: 'sky',
      turf: 'blue',
      movement: { walkSpeed: 1.02 },
      line: 'Хмарні сходинки',
    },
    {
      at: 28.2,
      backdrop: 'orbit',
      turf: 'blue',
      movement: movementProfiles.lowGravity,
      line: 'Низька гравітація',
    },
  ],
  brambles: [
    [35.8, 36.1, 0.087, clouds[5]],
    [44.05, 44.39, 0.089, clouds[6]],
  ],
  motions: [
    {
      at: 9.88,
      from: clouds[1],
      end: 12.61,
      to: clouds[2],
      duration: 2.35,
      arc: 0.29,
      kind: 'magnet',
    },
  ],
  outfit: { at: 26.14, wear: 'astronaut', message: 'Шолом і скафандр готові до злету!' },
  gifts: [
    { at: 2.02, elevation: 0.278, kind: 'apple' },
    { at: 8.18, elevation: 0.454, kind: 'cookie' },
    { at: 13.98, elevation: 1.39, kind: 'berries' },
    { at: 20.42, elevation: 1.622, kind: 'apple' },
    { at: 27.39, elevation: 1.968, kind: 'cookie' },
    { at: 33.35, elevation: 2.26, kind: 'berries' },
    { at: 37.12, elevation: 2.17, kind: 'cookie' },
    { at: 41.16, elevation: 2.32, kind: 'apple' },
    { at: 50.05, elevation: 2.7, kind: 'berries' },
  ],
  secrets: [
    { at: 40.64, elevation: 2.29, kind: 'whale', message: 'Над орбітою з’явилося сузір’я кита!' },
  ],
  finale: { at: 56.42, kind: 'observatory' },
  connectors: [{ at: 55, piece: clouds[7], kind: 'landing' }],
}

const tunnels = [
  track(
    'moss-inlet',
    'cave',
    [
      [-2, -0.65],
      [1.25, -0.65],
      [3.83, -0.83],
      [7.4, -1.08],
    ],
    'rock',
  ),
  track(
    'quartz-slope',
    'cave',
    [
      [7.84, -1.08],
      [9.7, -1.17],
      [12.1, -1.4],
      [13.4, -1.42],
    ],
    'rock',
  ),
  track(
    'mine-shaft',
    'cave',
    [
      [13.86, -1.4],
      [16.1, -1.5],
      [18.85, -1.73],
      [21.58, -1.77],
    ],
    'rock',
  ),
  track(
    'lava-shore',
    'cave',
    [
      [23.78, -3.36],
      [25.5, -3.31],
      [27.13, -3.22],
      [29.1, -3.33],
      [31.6, -3.37],
    ],
    'rock',
  ),
  track(
    'steam-gardens',
    'cave',
    [
      [32.71, -3.31],
      [34.1, -3.2],
      [36.7, -3.12],
      [39.3, -3.05],
    ],
    'rock',
  ),
  track(
    'fire-opal-ridge',
    'cave',
    [
      [39.81, -3.09],
      [42.35, -3.16],
      [44.1, -3.33],
      [46.27, -3.26],
    ],
    'rock',
  ),
  track(
    'drill-dock',
    'cave',
    [
      [47.67, -2.84],
      [49.42, -2.76],
      [51.94, -2.69],
      [58, -2.69],
    ],
    'rock',
  ),
]
const caveThorns: Bramble[] = [
  [10.9, 11.25, 0.092, tunnels[1]],
  [18.76, 19.11, 0.082, tunnels[2]],
  [27.9, 28.24, 0.095, tunnels[3]],
  [36.27, 36.63, 0.096, tunnels[4]],
  [43.01, 43.42, 0.106, tunnels[5]],
]

export const cavePath: RoutePath = {
  id: 'cave',
  direction: -1,
  length: 55.6,
  surface: tunnels,
  tracks: tunnels,
  checkpoints: [0, 14.86, 25.15, 40.19],
  zones: [
    {
      at: 0,
      backdrop: 'cave',
      turf: 'blue',
      movement: { walkSpeed: 1.13 },
      line: 'Підземні галереї',
    },
    {
      at: 21.85,
      backdrop: 'magma',
      turf: 'plum',
      movement: { walkSpeed: 0.98 },
      line: 'Лавове озеро',
    },
  ],
  brambles: caveThorns,
  motions: [
    {
      at: 21.03,
      from: tunnels[2],
      end: 24.55,
      to: tunnels[3],
      duration: 2.65,
      arc: -0.22,
      kind: 'drop',
    },
    {
      at: 45.64,
      from: tunnels[5],
      end: 48.22,
      to: tunnels[6],
      duration: 1.72,
      arc: 0.29,
      kind: 'geyser',
    },
  ],
  spring: [
    { at: 31.18, track: tunnels[3], power: 1.82 },
    { at: 33.03, track: tunnels[4], power: 1.82, backwards: true },
  ],
  outfit: { at: 16.67, wear: 'miner', message: 'Шолом із ліхтариком освітлює шахту.' },
  gifts: [
    { at: 2.29, elevation: -0.723, kind: 'cookie' },
    { at: 8.57, elevation: -1.1, kind: 'apple' },
    { at: 14.83, elevation: -1.438, kind: 'berries' },
    { at: 20.34, elevation: -1.756, kind: 'apple' },
    { at: 26.16, elevation: -3.277, kind: 'cookie' },
    { at: 33.97, elevation: -3.2, kind: 'berries' },
    { at: 40.92, elevation: -3.107, kind: 'apple' },
    { at: 49.87, elevation: -2.741, kind: 'cookie' },
    { at: 53.27, elevation: -2.69, kind: 'berries' },
  ],
  secrets: [
    { at: 12.27, elevation: -1.404, kind: 'crystal', message: 'У печері виріс букет кристалів!' },
  ],
  finale: { at: 56.55, kind: 'workshop' },
  connectors: [
    { at: 0, piece: tunnels[0], kind: 'pipe', art: 'caveConnector' },
    { at: 55, piece: tunnels[6], kind: 'landing' },
  ],
  crystalsAt: 12.37,
}
