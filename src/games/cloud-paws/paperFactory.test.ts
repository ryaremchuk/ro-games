import { describe, expect, it } from 'vitest'
import { hazardAt, track } from './course'
import type { Course, MovingHazard, RoutePath } from './course'
import { factoryCourse } from './factoryCourse'
import { paperCourse } from './paperCourse'
import { CloudPawsRun } from './run'

function jumpPlan(path: RoutePath): { at: number; hazard?: MovingHazard }[] {
  const gaps = path.surface
    .slice(0, -1)
    .filter(
      (bed) => !path.motions?.some(({ from }) => from === bed) && path.wallClimb?.[0]?.from !== bed,
    )
    .map(({ end }) => ({ at: end - 0.52 }))
  const obstacles = path.brambles.map(([at]) => ({ at: at - 0.55 }))
  const moving = (path.movingHazards ?? []).map((hazard) => ({
    at: (hazard.kind === 'laser' ? hazard.at : hazard.from) - 0.56,
    hazard,
  }))
  return [...gaps, ...obstacles, ...moving].sort((a, b) => a.at - b.at)
}

function play(course: Course, wait = 0) {
  const run = new CloudPawsRun(course)
  const plan = jumpPlan(course.path)
  const rides: string[] = []
  const climb: { at: number; height: number; direction: number }[] = []
  const step = 1 / 60
  for (let t = 0; t < wait; t += step) run.advance(step)
  run.tap()
  for (let i = 0; i < 12000 && run.phase !== 'finish'; i++) {
    if (run.phase === 'oops')
      throw new Error(
        `Collision on ${run.path.id} at ${run.position.toFixed(3)} after ${run.age.toFixed(3)}s`,
      )
    if (run.phase === 'climb') {
      const at = run.position
      const height = run.altitude
      climb.push({ at, height, direction: run.facing })
      // The runner can wait on any perch and each tap launches just one hop.
      run.advance(0.064)
      expect(run.position).toBe(at)
      expect(run.altitude).toBe(height)
      run.tap()
      expect(run.travel?.kind).toBe('wallHop')
      rides.push('wallHop')
    }
    const next = plan[0]
    if (next && run.phase === 'running') {
      const hazard = next.hazard
      const threshold =
        hazard?.kind === 'patrol' ? hazardAt(hazard, run.age + 0.36).at - 0.58 : next.at
      if (run.position >= threshold) {
        plan.shift()
        run.releaseJump('test')
        run.pressJump('test')
      }
    }
    const ride = run.travel
    run.advance(step)
    if (!ride && run.travel) rides.push(run.travel.kind)
  }
  expect(run.phase).toBe('finish')
  return { run, rides, climb }
}

describe('Cloud Paws paper and factory courses', () => {
  it('climbs the paper tower one hop at a time and crosses both folding bridges', () => {
    const { run, rides, climb } = play(paperCourse)
    expect(rides).toEqual(['fold', 'wallHop', 'wallHop', 'wallHop', 'wallHop', 'wallHop', 'fold'])
    expect(climb.map(({ direction }) => direction)).toEqual([1, -1, 1, -1, 1])
    expect(climb.map(({ height }) => height)).toEqual([0.28, 0.62, 0.96, 1.3, 1.64])
    expect(climb[1].at).toBeGreaterThan(climb[2].at)
    expect(run.secrets).toEqual(new Set(['paperBird', 'paperStars']))
    expect(run.bag.length).toBeGreaterThan(6)
  })

  it.each([0, 0.82, 2.1])(
    'reaches the big robot through all three lifts, with a %ss delay',
    (wait) => {
      const { run, rides } = play(factoryCourse, wait)
      expect(rides).toEqual(['lift', 'lift', 'lift'])
      expect(run.checkpoint).toBe(107.5)
      expect(run.secrets).toContain('factoryGears')
      run.give()
      expect(run.giftFlight).toBeTruthy()
    },
  )

  it('warns before a beam can collide and cycles a patrol between its endpoints', () => {
    const items = factoryCourse.path.movingHazards!
    const laser = items.find((item) => item.kind === 'laser')!
    const patrol = items.find((item) => item.kind === 'patrol')!
    expect(hazardAt(laser, laser.period - laser.offset).state).toBe('idle')
    expect(hazardAt(laser, 0.63 * laser.period - laser.offset).state).toBe('warning')
    expect(hazardAt(laser, 0.85 * laser.period - laser.offset).state).toBe('active')
    expect(hazardAt(patrol, patrol.period - patrol.offset).at).toBeCloseTo(patrol.from)
    expect(hazardAt(patrol, 1.5 * patrol.period - patrol.offset).at).toBeCloseTo(patrol.to)
  })

  it.each([false, true])('stops the runner only while the beam is live (%s)', (active) => {
    const bed = track('test-gate', 'ground', [
      [-1, 0],
      [5, 0],
    ])
    const path: RoutePath = {
      ...factoryCourse.path,
      surface: [bed],
      tracks: [bed],
      length: 3,
      checkpoints: [0],
      zones: [factoryCourse.path.zones[0]],
      motions: [],
      gifts: [],
      secrets: [],
      movingHazards: [
        {
          kind: 'laser',
          at: 1,
          width: 0.3,
          height: 0.082,
          period: 6,
          offset: active ? 4.72 : 0,
          track: bed,
        },
      ],
    }
    const run = new CloudPawsRun({ length: path.length, path, adventures: [] })
    run.tap()
    for (let i = 0; i < 80 && run.phase === 'running'; i++) run.advance(1 / 60)
    expect(run.phase).toBe(active ? 'oops' : 'running')
    if (active) expect(run.position).toBeGreaterThan(0.84)
    else expect(run.position).toBeGreaterThan(1.15)
  })
})
