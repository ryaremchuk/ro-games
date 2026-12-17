import { elevationAt, mix, smooth } from './course'
import type { BirdPatrol, RoutePath, Track } from './course'
import type { PaperMouse } from './paperMouse'

type Position = { at: number; y: number }
type PatrolFlight = { kind: 'patrol'; from: Position; to: Position; duration: number }
type Flight =
  | PatrolFlight
  | { kind: 'swoop'; from: Position; mouse: PaperMouse; gap: Position }
  | { kind: 'carrying'; from: Position; mouse: PaperMouse; gap: Position; duration: number }
  | { kind: 'leaving'; from: Position }

export const paperBirdGrip = 0.13

function openGaps(tracks: readonly Track[]): Position[] {
  const spans = [...tracks].sort((a, b) => a.start - b.start)
  const gaps: Position[] = []
  let right = spans[0]
  for (const next of spans.slice(1)) {
    if (next.start - right.end >= 0.28) {
      gaps.push({
        at: (right.end + next.start) / 2,
        y: Math.max(elevationAt(right, right.end), elevationAt(next, next.start)) + 0.43,
      })
    }
    if (next.end > right.end) right = next
  }
  return gaps
}

export function createPaperBirds(path: RoutePath): readonly PaperBird[] {
  if (!path.birdPatrols?.length) return []
  const gaps = openGaps(path.tracks)
  return path.birdPatrols.map((patrol) => new PaperBird(patrol, gaps))
}

export class PaperBird {
  readonly pose: Position & { facing: 1 | -1 }
  private readonly patrol: BirdPatrol
  private readonly gaps: Position[]
  private flight: Flight
  private elapsed = 0
  private cooldown = 5.2

  constructor(patrol: BirdPatrol, gaps: Position[]) {
    this.patrol = patrol
    this.gaps = gaps
    this.pose = { at: patrol.right, y: patrol.height, facing: -1 }
    this.flight = this.patrolTo(patrol.left)
  }

  private patrolTo(at: number): PatrolFlight {
    return {
      kind: 'patrol',
      from: { ...this.pose },
      to: { at, y: this.patrol.height },
      duration: Math.max(0.8, Math.abs(at - this.pose.at) / 1.6),
    }
  }

  private enter(flight: Flight): void {
    this.flight = flight
    this.elapsed = 0
  }

  advance(delta: number, runnerAt: number, mice: readonly PaperMouse[]): void {
    const bird = this.pose
    this.elapsed += delta
    const flight = this.flight
    if (flight.kind === 'patrol') {
      const t = Math.min(1, this.elapsed / flight.duration)
      const progress = smooth(t)
      this.moveTo(
        mix(flight.from.at, flight.to.at, progress),
        mix(flight.from.y, flight.to.y, progress) + Math.sin(t * Math.PI) * 0.12,
      )
      this.cooldown -= delta
      if (t === 1)
        this.enter(
          this.patrolTo(flight.to.at === this.patrol.left ? this.patrol.right : this.patrol.left),
        )
      if (this.cooldown > 0 || !this.gaps.length) return
      const mouse = mice.find(
        ({ pose, fallen, carried }) =>
          !fallen &&
          !carried &&
          pose.footing &&
          Math.abs(pose.position - bird.at) < 1.35 &&
          Math.abs(pose.position - runnerAt) < 3.1 &&
          bird.y - pose.altitude > 0.14 &&
          bird.y - pose.altitude < 1.15,
      )
      if (mouse) {
        const gap = this.gaps.reduce((nearest, candidate) =>
          Math.abs(candidate.at - mouse.pose.position) < Math.abs(nearest.at - mouse.pose.position)
            ? candidate
            : nearest,
        )
        this.enter({ kind: 'swoop', from: { ...bird }, mouse, gap })
      }
      return
    }

    if (flight.kind === 'swoop') {
      const mouse = flight.mouse
      if (mouse.fallen || mouse.carried) {
        this.enter({ kind: 'leaving', from: { ...bird } })
        return
      }
      const progress = smooth(this.elapsed / 0.74)
      this.moveTo(
        mix(flight.from.at, mouse.pose.position, progress),
        mix(flight.from.y, mouse.pose.altitude + paperBirdGrip, progress),
      )
      if (progress === 1) {
        mouse.grab()
        this.enter({
          kind: 'carrying',
          from: { ...bird },
          mouse,
          gap: flight.gap,
          duration: 1.15 + Math.abs(flight.gap.at - bird.at) / 4.6,
        })
      }
      return
    }

    if (flight.kind === 'carrying') {
      const t = Math.min(1, this.elapsed / flight.duration)
      const progress = smooth(t)
      this.moveTo(
        mix(flight.from.at, flight.gap.at, progress),
        mix(flight.from.y, flight.gap.y, progress) + Math.sin(t * Math.PI) * 0.43,
      )
      flight.mouse.pose.setPose(bird.at, bird.y - paperBirdGrip)
      if (t === 1) {
        flight.mouse.drop()
        this.enter({ kind: 'leaving', from: { ...bird } })
      }
      return
    }

    bird.at += bird.facing * 2.35 * delta
    bird.y = flight.from.y + this.elapsed * 0.52
    if (this.elapsed >= 1.15) {
      const { left, right } = this.patrol
      const destination = Math.abs(bird.at - left) < Math.abs(bird.at - right) ? left : right
      this.cooldown = 5.8
      this.enter(this.patrolTo(destination))
    }
  }

  private moveTo(at: number, y: number): void {
    const bird = this.pose
    if (Math.abs(at - bird.at) > 0.001) bird.facing = at > bird.at ? 1 : -1
    bird.at = at
    bird.y = y
  }
}
