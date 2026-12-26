import { contains, elevationAt, mix, smooth } from './course'
import type { MovementProfile, Track } from './course'

export const movementProfiles = {
  standard: { walkSpeed: 1, gravity: 2.1, jumpPower: 1.22 },
  lowGravity: { walkSpeed: 0.84, gravity: 0.87, jumpPower: 0.89 },
} as const satisfies Record<string, MovementProfile>

const standard = movementProfiles.standard
const controls = {
  sprintAfter: 1,
  manualWalkSpeed: 0.78,
  manualRunSpeed: 1.4,
  jumpBuffer: 0.16,
  jumpFullHold: 0.32,
  heldRiseGravity: 0.52,
  edgeGrace: 0.125,
}

const jumpPace = 1.2
const jumpAirtime = 1.4 / jumpPace
const jumpHeight = 0.8
const minimumRiseScale = 0.38
const jumpProfiles = {
  standard: {
    launch: jumpHeight / jumpAirtime,
    gravity: jumpHeight / jumpAirtime ** 2,
    speed: jumpPace * 1.1,
    descentSpeed: 1.15,
  },
  spring: { launch: 1, gravity: 1, speed: 1, descentSpeed: 1 },
}

export type HorizontalDirection = -1 | 1
type MovementProfileOverride = Partial<MovementProfile> | undefined

interface HeldJump {
  start: number
  shortRise: number
  fullRise: number
  age: number
  released: boolean
}

/** Owns the runner's physical pose. Routes supply terrain and movement settings. */
export class CloudPawsMovement {
  position = 0
  altitude = 0
  facing: HorizontalDirection = 1
  footing: Track | null = null
  moving = false
  strideDistance = 0
  private verticalSpeed = 0
  private airProfile = jumpProfiles.spring
  private directionAge = 0
  private edgeGrace = 0
  private jumpBuffer: { remaining: number; held: boolean } | null = null
  private heldJump: HeldJump | null = null
  private airJumpAvailable = false

  beginFrame(): void {
    this.moving = false
  }

  resetPace(): void {
    this.directionAge = 0
  }

  horizontalStep(
    delta: number,
    direction: number,
    accelerate: boolean,
    profile: MovementProfileOverride,
  ): number {
    if (direction === 0) return 0
    const walkSpeed = profile?.walkSpeed ?? standard.walkSpeed
    const runSpeed = accelerate ? this.sprintScale(delta) : 1
    return delta * direction * walkSpeed * runSpeed * this.airProfile.speed
  }

  private sprintScale(delta: number): number {
    this.directionAge = Math.min(controls.sprintAfter, this.directionAge + delta)
    return mix(
      controls.manualWalkSpeed,
      controls.manualRunSpeed,
      smooth(this.directionAge / controls.sprintAfter),
    )
  }

  moveTo(position: number, trackDirection: HorizontalDirection): void {
    const step = position - this.position
    this.position = position
    if (step === 0) return
    this.moving = true
    this.strideDistance += Math.abs(step)
    this.facing = step * trackDirection > 0 ? 1 : -1
  }

  setPose(position: number, altitude: number): void {
    this.position = position
    this.altitude = altitude
  }

  placeOn(position: number, altitude: number, footing: Track | null, facing = this.facing): void {
    this.detach()
    this.resetPace()
    this.setPose(position, altitude)
    this.footing = footing
    this.facing = facing
  }

  detach(): void {
    this.footing = null
    this.verticalSpeed = 0
    this.airProfile = jumpProfiles.spring
    this.edgeGrace = 0
    this.heldJump = null
    this.airJumpAvailable = false
    this.clearJumpBuffer()
  }

  clearJumpBuffer(): void {
    this.jumpBuffer = null
  }

  requestJump(profile: MovementProfileOverride, held: boolean): boolean {
    const fromGround = this.footing !== null || this.edgeGrace > 0
    if (!fromGround && !this.airJumpAvailable) {
      this.jumpBuffer = { remaining: controls.jumpBuffer, held }
      return false
    }

    this.launch(profile?.jumpPower ?? standard.jumpPower, jumpProfiles.standard)
    this.airJumpAvailable = fromGround
    const gravity = (profile?.gravity ?? standard.gravity) * jumpProfiles.standard.gravity
    if (gravity > 0 && this.verticalSpeed > 0) {
      const holdGravity = gravity * controls.heldRiseGravity
      const holdTime = Math.min(controls.jumpFullHold, this.verticalSpeed / holdGravity)
      const speedAfterHold = this.verticalSpeed - holdGravity * holdTime
      const heightDuringHold = ((this.verticalSpeed + speedAfterHold) * holdTime) / 2
      this.heldJump = {
        start: this.altitude,
        shortRise: (minimumRiseScale * this.verticalSpeed ** 2) / (2 * gravity),
        fullRise: heightDuringHold + speedAfterHold ** 2 / (2 * gravity),
        age: 0,
        released: !held,
      }
    }
    return true
  }

  releaseJump(): void {
    if (this.heldJump) this.heldJump.released = true
    if (this.jumpBuffer) this.jumpBuffer.held = false
  }

  spring(power: number): void {
    this.launch(power, jumpProfiles.spring)
  }

  private launch(power: number, jump: (typeof jumpProfiles)[keyof typeof jumpProfiles]): void {
    this.detach()
    this.airProfile = jump
    this.verticalSpeed = power * jump.launch
  }

  finishStep(delta: number, profile: MovementProfileOverride, canJump: boolean): boolean {
    const buffer = this.jumpBuffer
    let jumped = false
    if (canJump && buffer && (this.footing || this.edgeGrace > 0))
      jumped = this.requestJump(profile, buffer.held)
    else if (buffer) {
      buffer.remaining -= delta
      if (buffer.remaining <= 0) this.clearJumpBuffer()
    }
    this.edgeGrace = Math.max(0, this.edgeGrace - delta)
    return jumped
  }

  private updateJumpHold(delta: number, gravity: number): number {
    const jump = this.heldJump
    if (!jump) return gravity
    if (this.verticalSpeed <= 0) {
      this.heldJump = null
      return gravity
    }
    if (!jump.released) {
      const assistedTime = Math.min(delta, controls.jumpFullHold - jump.age)
      jump.age += assistedTime
      if (jump.age >= controls.jumpFullHold) this.heldJump = null
      const assist = delta > 0 ? assistedTime / delta : 0
      return gravity * mix(1, controls.heldRiseGravity, assist)
    }

    this.heldJump = null
    if (gravity <= 0) return gravity
    // Keep enough upward speed to reach the chosen apex from the current height.
    const rise = mix(jump.shortRise, jump.fullRise, smooth(jump.age / controls.jumpFullHold))
    const remaining = Math.max(0, jump.start + rise - this.altitude)
    this.verticalSpeed = Math.min(this.verticalSpeed, Math.sqrt(2 * gravity * remaining))
    return gravity
  }

  followTerrain(
    delta: number,
    tracks: readonly Track[],
    profile: MovementProfileOverride,
    previousPosition = this.position,
    catchRisingSurface = false,
  ): void {
    const at = this.position
    if (this.footing && !contains(this.footing, at)) {
      this.footing =
        tracks.find(
          (piece) =>
            contains(piece, at) && Math.abs(elevationAt(piece, at) - this.altitude) < 0.025,
        ) ?? null
      if (!this.footing) this.edgeGrace = controls.edgeGrace
    }
    if (this.footing) {
      this.altitude = elevationAt(this.footing, at)
      return
    }

    const previous = this.altitude
    const gravity = this.updateJumpHold(
      delta,
      (profile?.gravity ?? standard.gravity) * this.airProfile.gravity,
    )
    // A faster descent over the same height scales acceleration by the square of the speed ratio.
    const acceleration =
      this.verticalSpeed <= 0 ? gravity * this.airProfile.descentSpeed ** 2 : gravity
    this.verticalSpeed -= acceleration * delta
    this.altitude += this.verticalSpeed * delta
    if (this.verticalSpeed > 0 && !catchRisingSurface) return

    let landing: Track | null = null
    let landingHeight = -Infinity
    for (const piece of tracks) {
      if (!contains(piece, at)) continue
      const height = elevationAt(piece, at)
      const previousHeight = elevationAt(piece, previousPosition)
      // Forward motion can meet an uphill surface even while the runner still rises.
      if (this.verticalSpeed > 0 && height <= previousHeight) continue
      const tolerance = this.verticalSpeed > 0 ? 0 : 0.018
      if (
        previous >= previousHeight - tolerance &&
        this.altitude <= height &&
        height > landingHeight
      ) {
        landing = piece
        landingHeight = height
      }
    }
    if (landing) {
      this.altitude = landingHeight
      this.verticalSpeed = 0
      this.airProfile = jumpProfiles.spring
      this.heldJump = null
      this.airJumpAvailable = false
      this.footing = landing
    }
  }
}
