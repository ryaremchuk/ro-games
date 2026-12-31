import { entrance, exit } from './coaster'
import { mix, smooth } from '../course'

// World units, positive upwards. The two lanes sample the same terrain at their own x.
const stops = [9, 22, 57, 68, 83] as const
const burrows = [4.6, 39, 63.3, 71.2]
const crawlers = [11.9, 29.8, 36, 54.5, 78.6]
const checkpoints = [0, 12.4, 24.3, 40.3, 59.6, 70.6]
const gaps = [
  [15, 18],
  [43, 47.2],
  [73.4, 76.4],
] as const

// The log over each ravine starts beyond the bank. A missed jump drops below it.
// Other branches run above a safe lower trail and bypass the snakes.
const branches = [
  [2.6, 6.1],
  [15.32, 18.1],
  [27.5, 32.8],
  [43.55, 47.35],
  [61.2, 64.7],
  [73.72, 76.5],
] as const

const hills = [
  [0, 0],
  [1.9, 0.38],
  [3, 0.38],
  [4.7, -0.42],
  [6.4, 0],
  [10.8, 0],
  [12.6, 0.48],
  [14, 0],
  [18.7, 0],
  [19.6, -0.32],
  [20.6, 0],
  [23.8, 0],
  [26, 0.54],
  [28, 0.54],
  [30.5, -0.57],
  [33, 0.21],
  [34, 0.21],
  [37, -0.55],
  [40, 0.21],
  [41.4, 0],
  [47.6, 0],
  [49.5, 0.88],
  [51.8, -0.73],
  [53.4, 0.18],
  [54.6, 0],
  [59.1, 0],
  [61, 0.3],
  [62, 0.3],
  [63.5, -0.4],
  [66, 0],
  [69.7, 0],
  [71, -0.39],
  [72.3, 0],
  [76.6, 0],
  [78.2, 0.5],
  [80.8, 0],
  [86, 0],
]

function elevation(x: number, profile: readonly (readonly number[])[] = hills) {
  for (let i = 1; i < profile.length; i++) {
    const [end, height] = profile[i]
    if (x <= end) {
      const [start, y] = profile[i - 1]
      return mix(y, height, smooth((x - start) / (end - start)))
    }
  }
  return 0
}

// Every player rides between the forks. A second ride is an optional trip.
const bank = entrance - 3
const offset = exit + 3 - bank
const world = (x: number) => (x > bank ? x + offset : x)
type Span = readonly [number, number]
const span = ([a, b]: Span): Span => [world(a), world(b)]

export const forks = [
  { at: world(24.3), up: 'toucan', down: 'snakes' },
  { at: world(59.6), up: 'coaster', down: 'mushrooms' },
] as const
export type Way = 'up' | 'down'
export type Trip = (typeof forks)[number][Way]
export const milestones = stops.map(world)
export const flags = checkpoints.map(world)

const outings = {
  coaster: {
    end: exit + 3,
    branches: [[29, 32.7]],
    snakes: [],
    crawlers: [],
    pipes: [],
    hills: [
      [27, 0],
      [29, 0.34],
      [32, -0.3],
      [33.5, 0],
    ],
  },
  snakes: {
    end: 13,
    branches: [[4.8, 7.8]],
    snakes: [6.6],
    crawlers: [3.7, 10.6],
    pipes: [],
    hills: [
      [0, 0],
      [2, -0.45],
      [5, 0.15],
      [7, -0.52],
      [9, -0.26],
      [11, -0.56],
      [13, 0],
    ],
  },
  toucan: {
    end: 16,
    branches: [
      [2.8, 6.2],
      [9, 13.4],
    ],
    snakes: [],
    crawlers: [],
    pipes: [],
    hills: [
      [0, 0],
      [3, 0.56],
      [5, 0],
      [8, 0.75],
      [9, 0.75],
      [11, 0],
      [14, 0.46],
      [16, 0],
    ],
  },
  mushrooms: {
    end: 17,
    branches: [[2.5, 5.1]],
    snakes: [],
    crawlers: [],
    pipes: [
      [6, 10],
      [11, 15],
    ],
    hills: [
      [0, 0],
      [2.5, 0.22],
      [4, -0.34],
      [6, 0.6],
      [8, -0.74],
      [10, 0.5],
      [11, 0.5],
      [13, -0.76],
      [15, 0.58],
      [17, 0],
    ],
  },
} as const

export class Trail {
  readonly trip: Trip | null
  readonly start: number
  readonly end: number
  readonly branches: readonly Span[]
  readonly snakes: readonly number[]
  readonly crawlers: readonly number[]
  readonly pipes: readonly Span[]
  readonly gaps: readonly Span[]
  readonly bridge: Span = [world(34), world(40)]
  readonly cuts: Span[]
  readonly scared = new Map<number, number>()
  constructor(trip: Trip | null = null) {
    this.trip = trip
    const side = trip ? outings[trip] : null
    this.start = trip === 'coaster' ? 27 : 0
    this.end = side?.end ?? milestones[4]
    this.branches = side?.branches ?? branches.map(span)
    this.crawlers = side?.crawlers ?? crawlers.map(world)
    this.snakes = [...(side?.snakes ?? burrows.map(world)), ...this.crawlers].sort((a, b) => a - b)
    this.pipes = side?.pipes ?? [span([49.3, 53.2])]
    this.gaps = side ? [] : gaps.map(span)
    this.cuts = side ? [] : [this.gaps[0], this.bridge, ...this.gaps.slice(1)]
    if (this.hasRide) this.cuts.splice(side ? 0 : 1, 0, [entrance, exit])
  }
  get hasRide() {
    return !this.trip || this.trip === 'coaster'
  }
  coaster(x: number) {
    return this.hasRide && x >= entrance && x <= exit
  }
  sprinting(x: number) {
    return this.turbo(x) || (!this.trip && x >= world(26) && x < world(50))
  }
  turbo(x: number) {
    return this.hasRide && (x >= bank || this.trip === 'coaster') && x < exit + 1.25
  }
  pipe(x: number) {
    return this.pipes.some(([a, b]) => x >= a && x <= b)
  }
  elevation(x: number) {
    if (this.hasRide && x >= bank && x <= exit + 3)
      return mix(
        this.trip ? 0 : elevation(bank),
        0.95,
        smooth(Math.min(x - bank, exit + 3 - x) / 3),
      )
    if (this.trip) return elevation(x, outings[this.trip].hills)
    return elevation(x > exit ? x - offset : x)
  }
  overWater(x: number) {
    return this.gaps.some(([a, b]) => x >= a && x < b)
  }
  branchHeight(x: number) {
    const branch = this.branches.find(([a, b]) => x >= a && x <= b)
    if (!branch) return -Infinity
    const [a, b] = branch
    return 0.89 + this.elevation(a) - 0.18 * smooth((x - a) / (b - a))
  }
}
export const rainStart = world(51)
export const rainEnd = world(60)
