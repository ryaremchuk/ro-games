import { mix, smooth } from '../course'

// World units, positive upwards. The two lanes sample the same terrain at their own x.
const stops = [9, 22, 57, 68, 83] as const
const sprint = [26, 50] as const
const bridge = [34, 40] as const
const snakes = [4.6, 11.9, 29.8, 36, 39, 54.5, 63.3, 71.2, 78.6]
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

function elevation(x: number) {
  for (let i = 1; i < hills.length; i++) {
    const [end, height] = hills[i]
    if (x <= end) {
      const [start, y] = hills[i - 1]
      return mix(y, height, smooth((x - start) / (end - start)))
    }
  }
  return 0
}

const forks = [
  [24.3, 40.3],
  [59.6, 66.3],
] as const
export type Way = 'up' | 'down'
const extra = 32
type Span = readonly [number, number]
export class Trail {
  choices: Way[] = []
  stops: number[] = [...stops]
  checkpoints = [...checkpoints]
  gaps: Span[] = [...gaps]
  branches: Span[] = [...branches]
  bridge: Span = bridge
  pipes: Span[] = [[49.3, 53.2]]
  snakes = [...snakes]
  forks: Span[] = [...forks]

  // Insert the roller coaster between the canopy and the bridge. All subsequent
  // scenery, landing tests and checkpoints use actual distance travelled.
  world(x: number) {
    return this.choices[0] === 'up' && x > 33.5 ? x + extra : x
  }
  choose(way: Way) {
    this.choices.push(way)
    const shift = (x: number) => this.world(x)
    const span = ([a, b]: Span): Span => [shift(a), shift(b)]
    this.stops = stops.map(shift)
    this.checkpoints = checkpoints.map(shift)
    this.gaps = gaps.map(span)
    this.branches = branches.map(span)
    this.bridge = span(bridge)
    this.forks = forks.map(span)
    this.snakes = snakes.map(shift).filter((x) => this.route(x) !== 'up')
    this.pipes = [span([49.3, 53.2])]
    if (this.choices[0] === 'up') this.pipes.unshift([33.5, 41.5], [45.5, 53.5], [57.5, 65.5])
  }
  route(x: number) {
    return this.choices[this.forks.findIndex(([start, end]) => x > start + 0.5 && x < end)]
  }
  sprinting(x: number) {
    return x >= sprint[0] && x < this.world(sprint[1])
  }
  turbo(x: number) {
    return this.choices[0] === 'up' && x >= 26 && x < 68
  }
  pipe(x: number) {
    return this.pipes.some(([start, end]) => x >= start && x <= end)
  }
  elevation(x: number) {
    if (this.choices[0] === 'up' && x > 33.5 && x < 65.5) {
      const u = ((x - 33.5) * Math.PI) / 4
      return 0.95 - 0.85 * (1 - Math.cos(u)) + 0.16 * Math.sin(2 * u)
    }
    const base = elevation(this.choices[0] === 'up' && x >= 65.5 ? x - extra : x)
    const idx = this.forks.findIndex(([a, b]) => x > a + 0.5 && x < b)
    const way = this.choices[idx]
    if (!way) return base
    const [a, b] = this.forks[idx]
    const ramp = smooth(Math.min(x - a - 0.5, b - x) / 1.65)
    return base + (way === 'up' ? 0.74 : -0.38) * ramp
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
