import { elevationAt } from './course'
import type { MouseSpawn, Track } from './course'
import { CloudPawsMovement } from './movement'
import type { HorizontalDirection } from './movement'

type MouseTarget = { at: number; y: number; footing?: Track | null }
type MousePatrol = { center: number; direction: HorizontalDirection }

export class PaperMouse {
  readonly pose = new CloudPawsMovement()
  fallen = false
  carried = false
  private readonly speed: number
  private chasing = false
  private dropped = false
  private patrol: MousePatrol | null = null

  constructor(spawn: MouseSpawn) {
    this.speed = spawn.speed
    this.pose.placeOn(spawn.at, elevationAt(spawn.track, spawn.at), spawn.track, -1)
  }

  grab(): void {
    this.carried = true
    this.chasing = false
    this.patrol = null
    this.pose.beginFrame()
    this.pose.detach()
  }

  drop(): void {
    this.carried = false
    this.dropped = true
  }

  advance(
    delta: number,
    tracks: readonly Track[],
    fallLimit: number,
    target?: MouseTarget,
  ): boolean {
    if (this.fallen || this.carried) return false
    const pose = this.pose
    const stride = this.speed * delta
    const distance = target ? target.at - pose.position : pose.facing * stride
    if (target && !this.dropped) {
      const height = target.y - pose.altitude
      const inSight = Math.abs(distance) < 2.55
      const shouldPace =
        height >= 0.1 &&
        (Math.abs(distance) < 0.18 ||
          (target.footing ? target.footing !== pose.footing : this.patrol !== null))
      const wasChasing = this.chasing
      if (shouldPace || Math.abs(distance) > 4.2) this.chasing = false
      else if (inSight && Math.abs(height) < 0.42) this.chasing = true

      if (this.chasing) this.patrol = null
      else if (!this.patrol && pose.footing && ((inSight && shouldPace) || wasChasing)) {
        this.patrol = { center: pose.position, direction: pose.facing }
      }
    }

    pose.beginFrame()
    if (this.chasing) {
      const step = Math.sign(distance) * Math.min(stride, Math.abs(distance))
      pose.moveTo(pose.position + step, 1)
    } else if (this.patrol && pose.footing) {
      this.pace(pose.footing, this.patrol, stride * 0.65)
    }
    pose.followTerrain(delta, tracks, undefined)
    this.fallen = pose.altitude < fallLimit

    if (this.fallen || this.dropped || !target) return false
    const height = target.y - pose.altitude
    return Math.abs(target.at - pose.position) < 0.25 && height > -0.13 && height < 0.1
  }

  private pace(track: Track, patrol: MousePatrol, stride: number): void {
    const at = this.pose.position
    const margin = Math.min(0.13, (track.end - track.start) * 0.25)
    const leftEdge = track.start + margin
    const rightEdge = track.end - margin
    const center = Math.max(leftEdge, Math.min(rightEdge, patrol.center))
    const left = Math.max(leftEdge, center - 1.05)
    const right = Math.min(rightEdge, center + 1.05)
    if (patrol.direction < 0 && at <= left) patrol.direction = 1
    else if (patrol.direction > 0 && at >= right) patrol.direction = -1
    const next = patrol.direction > 0 ? Math.min(right, at + stride) : Math.max(left, at - stride)
    this.pose.moveTo(next, 1)
  }
}
