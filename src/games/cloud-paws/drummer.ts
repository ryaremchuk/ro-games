import { track } from './course'
import type { Course } from './course'

export const arena = {
  width: 11.3,
  spawn: 4.3,
  dodgeAt: 5,
  rightEdge: 7.5,
  stompAt: 8.4,
  goal: 3,
} as const

export const bellVictory = { drop: 0.4, door: 0.57, release: 1.02, celebrate: 1.88 } as const

const floor = track(
  'drummer-floor',
  'ground',
  [
    [0, 0],
    [arena.width, 0],
  ],
  'rock',
)
export const button = track(
  'drummer-button',
  'ground',
  [
    [6.4, 0.14],
    [7.18, 0.14],
  ],
  'rock',
)
export const buttonHeight = button.points[0][1]
export const openedTracks = [floor, button]
const buttonCenter = (button.start + button.end) / 2

export const drummerCourse: Course = {
  length: arena.width,
  adventures: [],
  encounter: 'drummer',
  path: {
    id: 'robot-drummer',
    theme: 'factory',
    direction: 1,
    length: arena.width,
    surface: [floor],
    tracks: [floor],
    checkpoints: [],
    zones: [
      {
        at: 0,
        backdrop: 'bellHall',
        turf: 'blue',
        line: 'Арена робота-дзвона',
        movement: { walkSpeed: 1.52, jumpPower: 1.62 },
      },
    ],
    brambles: [],
    secrets: [],
    gifts: [],
  },
}

type BeatPhase = 'windup' | 'waves' | 'opening' | 'recover' | 'victory'
type DrummerSignal = 'windup' | 'stomp' | 'heavyWarning' | 'opening' | 'bump' | 'hit' | 'victory'
const windupTime = 1
const beatWindup = 0.55
const waveSpeed = 2.28
const waveEnd = -0.2
const sweepTime = (arena.stompAt - waveEnd) / waveSpeed
const pulse = { height: 0.095, radius: 0.14, heavy: false }
const heavyPulse = { height: 0.21, radius: 0.21, heavy: true }
const rhythms = [[0], [0, 0.8], [0, 0.78, 1.98]] as const

export class DrummerFight {
  phase: BeatPhase = 'windup'
  elapsed = 0
  hits = 0
  private emitted = 0
  private missedOpenings = 0
  private readonly bumpedBy = new Set<number>()

  get windup(): number {
    if (this.phase === 'windup') return this.elapsed / windupTime
    const nextBeat = this.rhythm[this.emitted]
    if (this.phase === 'waves' && nextBeat !== undefined)
      return Math.max(0, (this.elapsed - (nextBeat - beatWindup)) / beatWindup)
    return 0
  }

  get chargingHeavyWave(): boolean {
    return this.phase === 'waves' && this.hits === 2 && this.emitted === 2 && this.windup > 0
  }

  get buttonActive(): boolean {
    return this.phase === 'opening' || this.phase === 'victory'
  }

  get impactAge(): number {
    return this.phase === 'waves' ? this.elapsed - (this.rhythm[this.emitted - 1] ?? 0) : Infinity
  }

  get buttonHitAge(): number {
    return this.phase === 'recover' && this.missedOpenings === 0 ? this.elapsed : Infinity
  }

  get autoTarget(): number {
    return this.phase === 'opening' ? buttonCenter : arena.dodgeAt
  }

  get waves() {
    if (this.phase !== 'waves') return []
    return this.rhythm
      .slice(0, this.emitted)
      .map((beat, index) => ({
        index,
        at: arena.stompAt - (this.elapsed - beat) * waveSpeed,
        ...(this.hits === 2 && index === 2 ? heavyPulse : pulse),
      }))
      .filter(({ at }) => at >= waveEnd)
  }

  private get rhythm(): readonly number[] {
    return rhythms[this.hits] ?? rhythms[2]
  }

  private enter(phase: BeatPhase): void {
    this.phase = phase
    this.elapsed = 0
  }

  advance(delta: number): DrummerSignal | undefined {
    const previous = this.elapsed
    this.elapsed += delta
    switch (this.phase) {
      case 'windup':
        if (this.elapsed >= windupTime) {
          this.emitted = 1
          this.bumpedBy.clear()
          this.enter('waves')
          return 'stomp'
        }
        break
      case 'waves':
        if (this.chargingHeavyWave && previous <= this.rhythm[2] - beatWindup) return 'heavyWarning'
        if (this.elapsed >= this.rhythm[this.emitted]) {
          this.emitted++
          return 'stomp'
        }
        if (this.elapsed >= sweepTime + this.rhythm[this.rhythm.length - 1]) {
          this.enter('opening')
          return 'opening'
        }
        break
      case 'opening':
        if (this.elapsed >= 3.4 + Math.min(2.7, this.missedOpenings * 0.9)) {
          this.missedOpenings++
          this.enter('recover')
        }
        break
      case 'recover':
        if (this.elapsed >= 0.98) {
          this.enter('windup')
          return 'windup'
        }
        break
    }
  }

  resolve(
    position: number,
    altitude: number,
    footing: typeof button | null,
  ): DrummerSignal | undefined {
    if (this.phase === 'opening' && footing === button) {
      this.hits++
      this.missedOpenings = 0
      if (this.hits === arena.goal) {
        this.enter('victory')
        return 'victory'
      }
      this.enter('recover')
      return 'hit'
    }
    if (this.phase !== 'waves') return
    const wave = this.waves.find(
      ({ at, height, radius, index }) =>
        altitude < height && Math.abs(position - at) <= radius && !this.bumpedBy.has(index),
    )
    if (wave) {
      this.bumpedBy.add(wave.index)
      return 'bump'
    }
  }
}
