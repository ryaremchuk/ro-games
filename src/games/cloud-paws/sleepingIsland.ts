import { cavePath, skyPath } from './adventures'
import { track } from './course'
import type { Bramble, Course, Gift, RoutePath, Secret } from './course'

const ground = [
  track('meadow', 'ground', [
    [-3, 0],
    [0.65, 0],
    [1.44, -0.053],
    [2.88, -0.165],
    [4.93, -0.165],
    [5.68, -0.095],
    [6.2, -0.078],
  ]),
  track('hill', 'ground', [
    [6.58, -0.08],
    [7.8, -0.168],
    [8.75, -0.168],
    [9.75, -0.06],
    [10.49, 0.105],
    [11.4, 0.16],
    [12.2, 0.117],
    [13.4, 0.015],
  ]),
  track('grove', 'ground', [
    [13.83, -0.02],
    [14.77, -0.113],
    [16, -0.113],
    [17.55, 0.071],
    [18.7, 0.08],
    [19.75, 0],
    [21.1, 0],
    [22.5, 0.102],
    [23.33, 0.085],
    [24.1, -0.04],
  ]),
  track('pipe-hill', 'ground', [
    [24.55, -0.05],
    [25.14, -0.151],
    [26.85, -0.151],
    [27.45, -0.074],
    [28.75, 0.08],
    [29.8, 0.08],
    [30.81, -0.019],
    [32.2, -0.019],
  ]),
  track('mushroom-hill', 'ground', [
    [33.1, 0.032],
    [34, 0.169],
    [34.8, 0.172],
    [35.65, 0.09],
    [36.4, 0.089],
  ]),
  track('moon-start', 'ground', [
    [36.93, 0.01],
    [38, -0.11],
    [38.74, -0.105],
    [39.8, 0],
    [41, 0],
    [41.77, -0.08],
    [43.2, -0.113],
    [44.2, -0.052],
    [45, 0.013],
  ]),
  track('moon-valley', 'ground', [
    [45.47, 0.003],
    [46.43, 0.112],
    [47.54, 0.146],
    [48.65, 0.016],
    [49.59, -0.08],
    [50.47, -0.17],
    [51.86, -0.17],
    [52.7, -0.115],
  ]),
  track('summit', 'ground', [
    [53.24, -0.093],
    [54.48, 0.004],
    [55.5, 0.102],
    [57.25, 0.096],
    [57.78, 0.083],
    [58.91, 0.165],
    [62.6, 0.165],
  ]),
]

const ledges = [
  track(
    'lantern-ledge',
    'ground',
    [
      [21.65, 0.283],
      [22.58, 0.32],
      [23.4, 0.32],
    ],
    'felt',
  ),
  track(
    'mushroom-ledge',
    'ground',
    [
      [28.93, 0.283],
      [29.6, 0.33],
      [30.42, 0.32],
    ],
    'felt',
  ),
  track(
    'moon-steps',
    'ground',
    [
      [41.73, 0.158],
      [42.35, 0.19],
      [43.04, 0.19],
    ],
    'felt',
  ),
  track(
    'moon-bridge',
    'ground',
    [
      [43.27, 0.27],
      [44.33, 0.27],
      [45.86, 0.206],
    ],
    'felt',
  ),
  track(
    'moon-shelf',
    'ground',
    [
      [48.9, 0.222],
      [49.44, 0.3],
      [50.46, 0.285],
    ],
    'felt',
  ),
  track(
    'moon-islet',
    'ground',
    [
      [50.78, 0.238],
      [52.12, 0.225],
      [53.42, 0.23],
    ],
    'felt',
  ),
]

const brambles: Bramble[] = [
  [9.9, 10.22, 0.082, ground[1]],
  [17, 17.38, 0.092, ground[2]],
  [27.65, 28.0, 0.1, ground[3]],
  [42.7, 43.07, 0.09, ground[5]],
  [48.65, 49.08, 0.098, ground[6]],
  [56.6, 57, 0.095, ground[7]],
]
const secrets: Secret[] = [
  {
    at: 4.16,
    elevation: -0.15,
    kind: 'snail',
    message: 'Під верхнім містком спав равлик із ліхтариком!',
  },
  { at: 30.04, elevation: 0.36, kind: 'choir', message: 'Ти розбудив грибний хор!' },
]
const gifts: Gift[] = [
  { at: 0.72, elevation: 0, kind: 'apple' },
  { at: 3.16, elevation: -0.165, kind: 'berries' },
  { at: 11.82, elevation: 0.15, kind: 'cookie' },
  { at: 18.62, elevation: 0.08, kind: 'apple' },
  { at: 22.62, elevation: 0.1, kind: 'berries' },
  { at: 29.89, elevation: 0.32, kind: 'apple' },
  { at: 38.3, elevation: -0.105, kind: 'berries' },
  { at: 43.8, elevation: 0.27, kind: 'cookie' },
  { at: 46.86, elevation: 0.14, kind: 'apple' },
  { at: 50.82, elevation: -0.17, kind: 'berries' },
  { at: 52.04, elevation: 0.225, kind: 'cookie' },
  { at: 58.1, elevation: 0.15, kind: 'cookie' },
]

const path: RoutePath = {
  id: 'surface',
  direction: 1,
  length: 60,
  surface: ground,
  tracks: [...ground, ...ledges],
  checkpoints: [0, 20, 40],
  zones: [
    { at: 0, backdrop: 'meadow', turf: 'grass', line: 'Квіткові луки' },
    { at: 20, backdrop: 'grove', turf: 'honey', line: 'Грибовий гай' },
    { at: 40, backdrop: 'moon', turf: 'blue', line: 'Місячні скелі' },
  ],
  spring: [
    { at: 31.84, track: ground[3], power: 1.47 },
    { at: 33.42, track: ground[4], power: 1.47, backwards: true },
  ],
  brambles,
  gifts,
  secrets,
  finale: { at: 61, kind: 'party' },
  connectors: [
    { at: 3.66, piece: ground[0], kind: 'landing' },
    { at: 25.99, piece: ground[3], kind: 'pipe', art: 'connector' },
  ],
  millAt: 1.4,
  waterfall: { at: 22.88, from: ledges[0], to: ground[2] },
}

export const sleepingIsland: Course = {
  length: path.length,
  path,
  adventures: [
    { at: 1.46, rejoin: 3.66, kind: 'sky', path: skyPath },
    { at: 25.47, rejoin: 26.63, kind: 'cave', path: cavePath },
  ],
}
