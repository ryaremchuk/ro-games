// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { resetProgressMemory } from '../../shared/progress'
import { sleepingIsland } from './sleepingIsland'
import { footPose, plantBoot } from './hero'
import { elevationAt, track } from './course'
import { canPlay, completedLevels, levels, recordCompletion } from './levels'
import { CloudPawsRun } from './run'

const jumps: Record<string, number[]> = {
  surface: [
    5.67, 9.39, 12.87, 16.49, 23.57, 27.14, 28.48, 35.87, 42.19, 44.47, 48.14, 52.17, 56.09,
  ],
  sky: [5.78, 17.28, 24.03, 31.2, 35.27, 38.14, 43.57, 46.34],
  cave: [6.85, 10.36, 12.86, 18.22, 27.36, 35.73, 38.76, 42.47],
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
        plan.shift()
        run.tap()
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
      run.tap()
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

  it('extends the reach of a tap jump while shortening and lowering its arc', () => {
    const flat = track('flat', 'ground', [
      [0, 0],
      [5, 0],
    ])
    const path = { ...sleepingIsland.path, surface: [flat], tracks: [flat] }
    const run = new CloudPawsRun({ ...sleepingIsland, path, adventures: [] })
    run.tap()
    run.tap()
    let peak = 0
    for (let i = 0; !run.footing && i < 300; i++) {
      run.advance(1 / 120)
      peak = Math.max(peak, run.altitude)
    }
    expect(run.footing).toBe(flat)
    expect(run.position).toBeCloseTo(1.79, 1)
    expect(run.age).toBeCloseTo(1.35, 1)
    expect(peak).toBeCloseTo(0.28, 2)
  })

  it('clears the first gap and brambles with early taps', () => {
    const run = new CloudPawsRun(sleepingIsland)
    run.tap()
    reach(run, 10.65, [5.14, 9.12])
    expect(run.position).toBeGreaterThanOrEqual(10.65)
    expect(run.phase).toBe('running')
  })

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

  it('keeps future tiles locked until a course exists and the previous level is cleared', () => {
    const [first, second] = levels
    const playableSecond = { ...second, course: sleepingIsland }
    expect(levels).toHaveLength(6)
    expect(canPlay(first, completedLevels())).toBe(true)
    expect(canPlay(playableSecond, completedLevels())).toBe(false)
    recordCompletion(playableSecond)
    expect(completedLevels()).toBe(0)
    recordCompletion(first)
    recordCompletion(first)
    expect(completedLevels()).toBe(1)
    expect(canPlay(first, completedLevels())).toBe(true)
    expect(canPlay(second, completedLevels())).toBe(false)
    expect(canPlay(playableSecond, completedLevels())).toBe(true)
  })

  it('lets the child skip both adventures or play both in one run and rejoin forward', () => {
    const surface = new CloudPawsRun(sleepingIsland)
    const straight = play(surface, false)
    expect(surface.phase).toBe('finish')
    expect(surface.adventuresFinished.size).toBe(0)
    expect(straight.timings.surface).toBeGreaterThan(55)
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
    run.tap()
    reach(run, 23)
    expect(run.bag).toEqual(bag)
  })
})
