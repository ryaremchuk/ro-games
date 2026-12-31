// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { addStars, getStars, resetProgressMemory } from '../../shared/progress'
import { sleepingIsland } from './sleepingIsland'
import { manualCameraPosition } from './camera'
import { footPose, plantBoot } from './hero'
import { elevationAt, track } from './course'
import { GAME_ID, completedLevelMask, isComplete, levels, recordCompletion } from './levels'
import { CloudPawsRun } from './run'
import { CloudPawsMovement, movementProfiles } from './movement'

const jumps: Record<string, number[]> = {
  surface: [
    5.67, 9.39, 12.87, 16.49, 23.57, 27.14, 28.48, 35.87, 42.19, 44.47, 48.14, 52.17, 56.09,
  ],
  sky: [5.78, 17.28, 24.03, 31.2, 35.27, 38.14, 43.57, 46.34],
  cave: [6.85, 10.36, 12.86, 18.22, 27.36, 35.73, 38.76, 42.47],
}

function fullJump(run: CloudPawsRun) {
  run.releaseJump('test-jump')
  run.pressJump('test-jump')
}

function play(run: CloudPawsRun, enterAdventures: boolean) {
  const plans = new Map(Object.entries(jumps).map(([path, times]) => [path, [...times]]))
  const timings: Record<string, number> = { surface: 0, sky: 0, cave: 0 }
  const forms = new Set<string>()
  const joins: number[] = []
  let previousPath = run.path.id
  run.tap()
  for (let i = 0; i < 12500; i++) {
    if (run.phase === 'finish') return { timings, forms, joins }
    if (run.phase === 'oops' || run.phase === 'restart')
      throw new Error(
        'Collision on ' +
          run.path.id +
          ' at ' +
          run.position.toFixed(3) +
          ' age ' +
          run.age.toFixed(2),
      )
    const plan = plans.get(run.path.id)!
    if (run.phase === 'choice') run.choose(enterAdventures)
    if (run.phase === 'running') {
      timings[run.path.id] += 1 / 60
      if (run.position >= plan[0]) {
        const at = plan.shift()
        if (run.path.id === 'cave' && at === 10.36) {
          run.releaseJump('test-jump')
          run.tap()
        } else {
          fullJump(run)
        }
      }
    }
    if (run.path.id === 'surface' && previousPath !== 'surface') joins.push(run.position)
    previousPath = run.path.id
    forms.add(run.avatar.kind)
    run.advance(1 / 60)
  }
  throw new Error('Run timed out at ' + run.path.id + ' ' + run.position)
}

function reach(run: CloudPawsRun, until: number, times: number[] = []) {
  const planned = [...times]
  for (let i = 0; i < 5200 && run.phase !== 'oops' && run.position < until; i++) {
    if (run.phase === 'choice') run.choose(false)
    if (run.phase === 'running' && run.position >= planned[0]) {
      planned.shift()
      fullJump(run)
    }
    run.advance(1 / 60)
  }
}

describe('Cloud Paws', () => {
  beforeEach(() => {
    localStorage.clear()
    resetProgressMemory()
  })

  it('keeps foot position, lift and speed continuous when a stride loops and when a foot leaves the ground', () => {
    const reach = 0.24
    const step = 0.0001
    const contactVelocity = (-2 * reach) / 0.55

    expect(footPose(0, reach)).toEqual(footPose(1, reach))
    for (const transition of [0.55, 1]) {
      const before = footPose(transition - step, reach)
      const center = footPose(transition, reach)
      const after = footPose(transition + step, reach)
      expect(center.lift).toBe(0)
      expect(before.lift).toBeLessThan(0.000001)
      expect(after.lift).toBeLessThan(0.000001)
      expect((center.x - before.x) / step).toBeCloseTo(contactVelocity, 2)
      expect((after.x - center.x) / step).toBeCloseTo(contactVelocity, 2)
    }
  })

  it('keeps both boots on steep slopes without lengthening the legs', () => {
    const ankle = 0.085
    const reach = 0.204
    for (const grade of [-0.9, -0.4, 0, 0.4, 0.9]) {
      const floor = (x: number) => x * grade
      for (const hipX of [-0.08, 0.079]) {
        const hip = { x: hipX, y: -0.2 }
        for (const stride of [-0.244, 0, 0.244]) {
          const boot = plantBoot(hip, hip.x + stride, floor, ankle, reach)
          expect(boot.y).toBeCloseTo(floor(boot.x), 6)
          expect(Math.hypot(boot.x - hip.x, boot.y - ankle - hip.y)).toBeLessThanOrEqual(reach)
        }
      }
    }
  })

  it('gives a held jump a higher apex and descends 15% faster at that height', () => {
    const flat = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const path = { ...sleepingIsland.path, surface: [flat], tracks: [flat] }
    const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] })
    run.tap()
    fullJump(run)
    let peak = 0
    let peakAt = 0
    for (let i = 0; !run.footing && i < 300; i++) {
      run.advance(1 / 120)
      if (run.altitude > peak) {
        peak = run.altitude
        peakAt = run.age
      }
    }
    expect(run.footing).toBe(flat)
    expect(run.position).toBeCloseTo(2, 1)
    expect(peakAt).toBeCloseTo(0.825, 2)
    expect(peak).toBeCloseTo(0.39, 2)
    const ascentGravity = (movementProfiles.standard.gravity * 0.8) / (1.4 / 1.2) ** 2
    const unassistedFall = Math.sqrt((2 * peak) / ascentGravity)
    expect(unassistedFall / (run.age - peakAt)).toBeCloseTo(1.15, 1)
  })

  it('shares jump handling across gravity profiles while keeping spring launches independent', () => {
    const floor = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const normal = new CloudPawsMovement()
    const lunar = new CloudPawsMovement()
    const spring = new CloudPawsMovement()
    const moon = movementProfiles.lowGravity
    const delta = 1 / 120

    normal.placeOn(0, 0, floor)
    lunar.placeOn(0, 0, floor)
    spring.placeOn(0, 0, floor)
    expect(normal.requestJump(undefined, true)).toBe(true)
    expect(lunar.requestJump(moon, true)).toBe(true)
    spring.spring(1.47)
    expect(spring.horizontalStep(delta, 1, false, undefined) / delta).toBe(1)
    expect(lunar.horizontalStep(delta, 1, false, moon) / delta).toBeCloseTo(0.84 * 1.2 * 1.1)

    spring.followTerrain(delta, [floor], undefined)
    expect(spring.altitude / delta).toBeCloseTo(1.47 - movementProfiles.standard.gravity * delta)
    for (let i = 0; i < 216; i++) {
      normal.followTerrain(delta, [floor], undefined)
      lunar.followTerrain(delta, [floor], moon)
    }
    expect(normal.footing).toBe(floor)
    expect(lunar.footing).toBeNull()
    expect(lunar.altitude).toBeGreaterThan(0.25)
  })

  it('clears the first gap and brambles with early held jumps', () => {
    const run = new CloudPawsRun(sleepingIsland)
    run.tap()
    reach(run, 10.65, [5.14, 9.12])
    expect(run.position).toBeGreaterThanOrEqual(10.65)
    expect(run.phase).toBe('running')
  })

  it('raises the apex with hold duration up to the established maximum', () => {
    const flat = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const path = { ...sleepingIsland.path, surface: [flat], tracks: [flat] }
    const heights = [0, 0.16, 0.34, 1].map((hold) => {
      const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] }, undefined, 'manual')
      const delta = 1 / 120
      run.pressJump('jump')
      let peak = 0
      for (let frame = 0; !run.footing && frame < 240; frame++) {
        if (frame * delta >= hold) run.releaseJump('jump')
        run.advance(delta)
        peak = Math.max(peak, run.altitude)
      }
      return peak
    })
    expect(heights[0]).toBeCloseTo(0.106, 2)
    expect(heights[1]).toBeGreaterThan(heights[0] + 0.07)
    expect(heights[2]).toBeGreaterThan(heights[1] + 0.07)
    expect(heights[2]).toBeCloseTo(0.39, 2)
    expect(heights[3]).toBe(heights[2])
  })

  it.each([
    { phase: 'ascent', frames: 18, held: false, extraRise: 0.106 },
    { phase: 'ascent', frames: 18, held: true, extraRise: 0.39 },
    { phase: 'descent', frames: 66, held: false, extraRise: 0.106 },
    { phase: 'descent', frames: 66, held: true, extraRise: 0.39 },
  ])(
    'allows one extra jump during $phase with held=$held',
    ({ phase, frames, held, extraRise }) => {
      const floor = track('flat', 'ground', [
        [0, 0],
        [5, 0],
      ])
      const movement = new CloudPawsMovement()
      const delta = 1 / 120
      const advance = () => movement.followTerrain(delta, [floor], undefined)
      movement.placeOn(0, 0, floor)
      expect(movement.requestJump(undefined, false)).toBe(true)
      for (let i = 0; i < frames; i++) advance()

      const previous = movement.altitude
      advance()
      const boostAt = movement.altitude
      expect(movement.footing).toBeNull()
      if (phase === 'descent') expect(boostAt).toBeLessThan(previous)
      else expect(boostAt).toBeGreaterThan(previous)
      expect(movement.requestJump(undefined, held)).toBe(true)
      expect(movement.altitude).toBe(boostAt)
      advance()
      expect(movement.altitude).toBeGreaterThan(boostAt)
      expect(movement.requestJump(undefined, true)).toBe(false)

      let peak = movement.altitude
      for (let i = 0; i < 240 && !movement.footing; i++) {
        advance()
        peak = Math.max(peak, movement.altitude)
      }
      expect(peak - boostAt).toBeCloseTo(extraRise, 2)
      expect(movement.footing).toBe(floor)
      expect(movement.requestJump(undefined, false)).toBe(true)
      advance()
      expect(movement.requestJump(undefined, false)).toBe(true)
    },
  )

  it('clears the first uphill bramble with a brief hold', () => {
    const run = new CloudPawsRun(sleepingIsland)
    run.tap()
    reach(run, 9.55, [5.67])
    run.releaseJump('test-jump')
    run.pressJump('bramble')
    for (let i = 0; i < 10; i++) run.advance(1 / 60)
    run.releaseJump('bramble')
    reach(run, 10.65)
    expect(run.position).toBeGreaterThanOrEqual(10.65)
    expect(run.phase).toBe('running')
  })

  it('keeps a released landing-buffer jump short', () => {
    const floor = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const movement = new CloudPawsMovement()
    movement.placeOn(0, 0, floor)
    movement.requestJump(undefined, true)
    const delta = 1 / 120
    const advance = () => {
      movement.followTerrain(delta, [floor], undefined)
      return movement.finishStep(delta, undefined, true)
    }
    for (let i = 0; i < 90 && movement.altitude < 0.22; i++) advance()
    expect(movement.requestJump(undefined, true)).toBe(true)
    for (let i = 0; i < 300 && movement.altitude > 0.06; i++) advance()
    expect(movement.footing).toBeNull()
    expect(movement.altitude).toBeLessThanOrEqual(0.06)
    expect(movement.requestJump(undefined, true)).toBe(false)
    movement.releaseJump()
    let jumped = false
    for (let i = 0; i < 18 && !jumped; i++) jumped = advance()
    expect(jumped).toBe(true)
    let peak = 0
    for (let i = 0; i < 240 && !movement.footing; i++) {
      advance()
      peak = Math.max(peak, movement.altitude)
    }
    expect(peak).toBeCloseTo(0.106, 2)
  })
  it('stands, jumps in place, and follows the most recently held direction in manual mode', () => {
    const run = new CloudPawsRun(sleepingIsland, undefined, 'manual')
    const step = () => run.advance(1 / 20)
    run.holdDirection('right', 1)
    for (let i = 0; i < 10; i++) step()
    const stoppedAt = run.position
    expect(stoppedAt).toBeGreaterThan(0)
    run.releaseDirection('right')
    run.tap()
    step()
    expect(run.altitude).toBeGreaterThan(0)
    expect(run.position).toBe(stoppedAt)
    for (let i = 0; i < 35; i++) step()
    expect(run.footing).not.toBeNull()
    expect(run.position).toBe(stoppedAt)

    run.holdDirection('right', 1)
    run.holdDirection('left', -1)
    step()
    expect(run.facing).toBe(-1)
    expect(run.position).toBeLessThan(stoppedAt)
    run.releaseDirection('left')
    step()
    expect(run.facing).toBe(1)
    expect(run.position).toBeCloseTo(stoppedAt)

    run.setMode('auto')
    step()
    expect(run.position).toBeGreaterThan(stoppedAt)
    run.setMode('manual')
    const paused = run.position
    step()
    expect(run.position).toBe(paused)
  })

  it.each(levels.slice(0, 4))('walks past the spawn to the edge of $title', ({ course }) => {
    if (typeof course === 'string') throw new Error('Expected a side-scrolling course')
    const run = new CloudPawsRun(course, undefined, 'manual')
    const edge = course.path.surface[0].start
    run.holdDirection('left', -1)
    for (let frame = 0; frame < 480 && run.position >= edge; frame++) run.advance(1 / 120)
    expect(run.position).toBeLessThan(edge)
    expect(run.footing).toBeNull()
    expect(run.phase).toBe('running')
    for (let frame = 0; frame < 120 && run.phase === 'running'; frame++) run.advance(1 / 120)
    expect(run.phase).toBe('oops')
  })

  it('keeps the terrain edge in view while the runner moves away from the centre', () => {
    const { path } = sleepingIsland
    const left = path.surface[0].start
    const camera = manualCameraPosition(path, left, 5)
    expect(manualCameraPosition(path, 0, 5)).toBe(0)
    expect(manualCameraPosition(path, left - 0.4, 5)).toBe(camera)
    const screenPosition = 0.5 + (left - camera) / 5
    expect(screenPosition).toBeGreaterThan(0)
    expect(screenPosition).toBeLessThan(0.2)
  })

  it('offers a detour from either direction without stopping the manual runner', () => {
    const [fork] = sleepingIsland.adventures
    const run = new CloudPawsRun(sleepingIsland, undefined, 'manual')
    run.holdDirection('right', 1)
    reach(run, fork.at + 0.8)
    expect(run.position).toBeGreaterThan(fork.at)
    expect(run.phase).toBe('running')
    expect(run.choice).toBeNull()
    run.releaseDirection('right')
    run.holdDirection('left', -1)
    for (let frame = 0; frame < 120 && !run.choice; frame++) run.advance(1 / 120)
    expect(run.choice).toBe(fork)
    expect(run.facing).toBe(-1)
    run.releaseDirection('left')
    run.choose(true)
    expect(run.travel?.to.path).toBe(fork.path)
  })

  it('lands on a rising surface when the jump crosses it between steps', () => {
    const ramp = track('ramp', 'ground', [
      [1, 0.1],
      [1.02, 0.19],
    ])
    const movement = new CloudPawsMovement()
    movement.placeOn(1, 0.15, null)
    movement.moveTo(1.02, 1)
    movement.followTerrain(1 / 120, [ramp], undefined, 1)
    expect(movement.footing).toBe(ramp)
    expect(movement.altitude).toBe(0.19)
  })

  it('can jump over a lift entrance and come back to board it on foot', () => {
    const floor = track('floor', 'ground', [
      [0, 0],
      [3, 0],
    ])
    const deck = track('deck', 'ground', [
      [4, 0.4],
      [7, 0.4],
    ])
    const path = {
      ...sleepingIsland.path,
      surface: [floor, deck],
      tracks: [floor, deck],
      motions: [
        { kind: 'lift' as const, at: 2, from: floor, end: 4.2, to: deck, duration: 1, arc: 0 },
      ],
    }
    const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] }, undefined, 'manual')
    run.holdDirection('right', 1)
    reach(run, 1.75)
    run.pressJump('jump')
    reach(run, 2.45)
    run.releaseDirection('right')
    run.releaseJump('jump')
    expect(run.phase).toBe('running')
    expect(run.footing).toBeNull()
    for (let frame = 0; frame < 120 && !run.footing; frame++) run.advance(1 / 120)
    run.holdDirection('left', -1)
    for (let frame = 0; frame < 120 && run.position > 1.75; frame++) run.advance(1 / 120)
    run.releaseDirection('left')
    run.holdDirection('right', 1)
    for (let frame = 0; frame < 120 && !run.travel; frame++) run.advance(1 / 120)
    expect(run.travel?.kind).toBe('lift')
    expect(run.travel?.to.at).toBe(4.2)
  })

  it('ramps a held direction to 140% speed and restarts the ramp after a turn or release', () => {
    const flat = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const path = { ...sleepingIsland.path, surface: [flat], tracks: [flat] }
    const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] }, undefined, 'manual')
    const delta = 1 / 120
    const speed = () => {
      const before = run.position
      run.advance(delta)
      return (run.position - before) / delta
    }
    run.holdDirection('right', 1)
    expect(speed()).toBeCloseTo(0.78, 2)
    for (let i = 0; i < 58; i++) run.advance(delta)
    expect(speed()).toBeCloseTo(1.09, 2)
    for (let i = 0; i < 59; i++) run.advance(delta)
    expect(speed()).toBeCloseTo(1.4, 2)
    expect(speed()).toBeCloseTo(1.4, 2)

    run.holdDirection('left', -1)
    expect(speed()).toBeCloseTo(-0.78, 2)
    run.releaseDirection('left')
    expect(speed()).toBeCloseTo(0.78, 2)
    run.releaseDirection('right')
    expect(speed()).toBe(0)
    run.holdDirection('right', 1)
    for (let i = 0; i < 70; i++) run.advance(delta)
    run.releaseDirection('right')
    run.holdDirection('right', 1)
    expect(speed()).toBeCloseTo(0.78, 2)

    run.setMode('auto')
    expect(speed()).toBeCloseTo(1, 2)
  })

  it('uses screen directions in the cave and lets the shaft lift carry the player back up', () => {
    const cave = sleepingIsland.adventures[1]
    const route = { ...sleepingIsland, path: cave.path, adventures: [] }
    const run = new CloudPawsRun(route, undefined, 'manual')
    run.holdDirection('left', -1)
    for (let i = 0; i < 10; i++) run.advance(1 / 20)
    expect(run.position).toBeGreaterThan(0)
    expect(run.facing).toBe(-1)
    run.holdDirection('right', 1)
    const before = run.position
    run.advance(1 / 20)
    expect(run.position).toBeLessThan(before)
    expect(run.facing).toBe(1)

    const [shaft] = cave.path.motions!
    run.setMode('auto')
    reach(
      run,
      shaft.end + 0.08,
      jumps.cave.filter((at) => at < shaft.at),
    )
    expect(run.footing).toBe(shaft.to)
    run.setMode('manual')
    run.holdDirection('right', 1)
    for (let i = 0; i < 6 && !run.travel; i++) run.advance(1 / 20)
    expect(run.travel?.kind).toBe('geyser')
    run.releaseDirections()
    for (let i = 0; i < 60; i++) run.advance(1 / 20)
    expect(run.phase).toBe('running')
    expect(run.position).toBe(shaft.at)
    expect(run.footing).toBe(shaft.from)
    run.holdDirection('left', -1)
    run.advance(1 / 20)
    expect(run.travel?.kind).toBe('drop')
  })

  it.each(['direction', 'jump'])(
    'uses the first manual %s input directly at a checkpoint',
    (input) => {
      const floor = track('checkpoint', 'ground', [
        [0, 0],
        [1.5, 0],
      ])
      const path = {
        ...sleepingIsland.path,
        length: 4,
        surface: [floor],
        tracks: [floor],
        checkpoints: [0, 0.8],
      }
      const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] }, undefined, 'manual')
      run.holdDirection('right', 1)
      reach(run, path.length)
      expect(run.phase).toBe('oops')
      for (let i = 0; i < 180 && run.phase === 'oops'; i++) run.advance(1 / 60)
      expect(run.phase).toBe('restart')
      expect(run.position).toBe(0.8)

      if (input === 'direction') run.holdDirection('right', 1)
      else run.pressJump('jump')
      run.advance(1 / 60)
      expect(run.phase).toBe('running')
      if (input === 'direction') expect(run.position).toBeGreaterThan(0.8)
      else expect(run.altitude).toBeGreaterThan(0)
    },
  )

  it('starts the celebration after landing if the player jumps into the finish', () => {
    const platform = track('finish', 'ground', [
      [0, 0],
      [4, 0],
    ])
    const path = { ...sleepingIsland.path, length: 2, surface: [platform], tracks: [platform] }
    const run = new CloudPawsRun({ ...sleepingIsland, length: path.length, path, adventures: [] })
    run.tap()
    reach(run, 1.85)
    run.tap()
    reach(run, path.length)
    expect(run.footing).toBeNull()
    expect(run.phase).toBe('running')
    for (let i = 0; i < 120; i++) run.advance(1 / 60)
    expect(run.phase).toBe('finish')
    expect(run.footing).toBe(platform)
    expect(run.position).toBe(path.length)
  })

  it('can move and jump past the celebration marker and walk back in manual mode', () => {
    const platform = track('party', 'ground', [
      [-2, 0],
      [5, 0],
    ])
    const path = { ...sleepingIsland.path, length: 2, surface: [platform], tracks: [platform] }
    const signals: string[] = []
    const run = new CloudPawsRun(
      { length: path.length, path, adventures: [] },
      ({ signal }) => signals.push(signal),
      'manual',
    )
    run.holdDirection('right', 1)
    reach(run, 2.5)
    expect(run.phase).toBe('finish')
    expect(run.position).toBeGreaterThan(2)
    run.releaseDirection('right')
    run.tap()
    run.advance(1 / 60)
    expect(run.altitude).toBeGreaterThan(0)
    run.holdDirection('left', -1)
    for (let frame = 0; frame < 180 && run.position > 1; frame++) run.advance(1 / 120)
    expect(run.phase).toBe('running')
    run.releaseDirection('left')
    run.holdDirection('right', 1)
    reach(run, 2.5)
    expect(run.phase).toBe('finish')
    expect(signals.filter((signal) => signal === 'finish')).toHaveLength(1)
  })

  it('awards one star per course even when played out of order', () => {
    const [first, , , fourth] = levels
    recordCompletion(fourth)
    recordCompletion(fourth)
    expect(getStars(GAME_ID)).toBe(1)
    expect(isComplete(fourth, completedLevelMask())).toBe(true)
    expect(isComplete(first, completedLevelMask())).toBe(false)
    recordCompletion(first)
    expect(getStars(GAME_ID)).toBe(2)
    expect(levels.filter((level) => isComplete(level, completedLevelMask()))).toEqual([
      first,
      fourth,
    ])
  })

  it('keeps earlier sequential clears when a new course is completed out of order', () => {
    const [first, second, , fourth] = levels
    addStars(GAME_ID, 2)
    expect(levels.filter((level) => isComplete(level, completedLevelMask()))).toEqual([
      first,
      second,
    ])
    recordCompletion(first)
    recordCompletion(fourth)
    expect(getStars(GAME_ID)).toBe(3)
    expect(levels.filter((level) => isComplete(level, completedLevelMask()))).toEqual([
      first,
      second,
      fourth,
    ])
  })

  it('lets the child skip both adventures or play both in one run and rejoin forward', () => {
    const surface = new CloudPawsRun(sleepingIsland)
    const straight = play(surface, false)
    expect(surface.phase).toBe('finish')
    expect(surface.adventuresFinished.size).toBe(0)
    expect(straight.timings.surface).toBeGreaterThan(54)
    expect(surface.secrets).toContain('snail')

    const scenic = new CloudPawsRun(sleepingIsland)
    const adventure = play(scenic, true)
    expect(scenic.phase).toBe('finish')
    expect(scenic.adventuresFinished).toEqual(new Set(['sky', 'cave']))
    expect(adventure.forms).toEqual(new Set(['runner', 'rocket', 'drill']))
    expect(adventure.joins[0]).toBeGreaterThan(1.46)
    expect(adventure.joins[1]).toBeGreaterThan(25.47)
    expect(adventure.timings.sky).toBeGreaterThan(50)
    expect(adventure.timings.cave).toBeGreaterThan(43)
    expect(scenic.secrets).toContain('crystal')
    expect(scenic.secrets).toContain('whale')
    expect(scenic.secrets).toContain('snail')
    expect(scenic.checkpoint).toBe(40)
    expect(scenic.bag.length).toBeGreaterThanOrEqual(3)

    const total = scenic.bag.length
    for (let i = 0; i < total; i++) {
      scenic.give()
      expect(scenic.giftFlight?.friend).toBe(i % 3)
      scenic.give()
      expect(scenic.bag).toHaveLength(total - i - 1)
      for (let step = 0; step < 36; step++) scenic.advance(1 / 60)
      expect(scenic.giftFlight).toBeNull()
    }
    scenic.give()
    expect(scenic.giftFlight).toBeNull()
    expect(scenic.delivered).toBe(total)
    expect(scenic.cheers.every((cheer) => cheer > 0)).toBe(true)
  })

  it('rewinds to the flag without replaying the terrain and retains collected gifts', () => {
    const run = new CloudPawsRun(sleepingIsland)
    run.tap()
    reach(
      run,
      23,
      jumps.surface.filter((jump) => jump < 20),
    )
    const gift = sleepingIsland.path.gifts.findIndex((item) => item.at === 22.62)
    expect(run.collected.has(run.giftKey(gift))).toBe(true)
    const bag = [...run.bag]
    reach(run, 29)
    expect(run.phase).toBe('oops')
    expect(run.avatar.kind).toBe('balloon')
    expect(run.checkpoint).toBe(20)
    const impact = run.position
    const camera = run.cameraY
    const altitude = run.altitude
    for (let i = 0; i < 48; i++) run.advance(1 / 60)
    expect(run.position).toBeLessThan(impact)
    expect(run.position).toBeGreaterThan(20)
    const destination = sleepingIsland.path.surface[2]
    const atFlag = elevationAt(destination, 20)
    const offset = (impact - run.position) / (impact - 20)
    expect(run.cameraY).toBeCloseTo(camera + (atFlag * 0.6 - camera) * offset, 8)
    expect(run.altitude).toBeCloseTo(altitude + (atFlag - altitude) * offset, 8)
    for (let i = 0; i < 160 && run.phase === 'oops'; i++) run.advance(1 / 60)
    expect(run.phase).toBe('restart')
    expect(run.position).toBe(20)
    expect(run.bag).toEqual(bag)
    run.advance(1 / 20)
    expect(run.phase).toBe('restart')
    expect(run.position).toBe(20)
    run.tap()
    reach(run, 23)
    expect(run.bag).toEqual(bag)
  })
})
