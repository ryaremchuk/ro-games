import { describe, expect, it } from 'vitest'
import type { RoutePath } from './course'
import { lanternSea } from './lanternSea'
import { CloudPawsRun } from './run'
import { sleepingIsland } from './sleepingIsland'

function jumpPoints(path: RoutePath, held: boolean) {
  const points = path.surface.slice(0, -1).flatMap((bed) => {
    const lift = path.motions?.some(({ from }) => from === bed)
    return lift ? [] : [bed.end - (held ? 0.52 : 0.22)]
  })
  points.push(...path.brambles.map(([at]) => at - (held ? 0.55 : 0.27)))
  if (path === lanternSea.path) points.push(path.lanterns![0].at - 0.28)
  return points.sort((a, b) => a - b)
}

function play(choices: [boolean, boolean], held = true) {
  const run = new CloudPawsRun(lanternSea)
  const paths = [lanternSea.path, ...lanternSea.adventures.map(({ path }) => path)]
  const plans = new Map(paths.map((path) => [path, jumpPoints(path, held)]))
  const rides = new Set<NonNullable<CloudPawsRun['travel']>['kind']>()
  const joins: number[] = []
  let fork = 0

  run.tap()
  for (let frame = 0; frame < 18000; frame++) {
    if (run.phase === 'finish') return { run, rides, joins }
    if (run.phase === 'oops') {
      throw new Error(`Collision at ${run.path.id}/${run.position.toFixed(3)}`)
    }
    if (run.phase === 'choice') run.choose(choices[fork++])
    if (run.phase === 'running') {
      const plan = plans.get(run.path)!
      if (plan.length && run.position >= plan[0]) {
        const at = plan.shift()!
        if (run.position - at < 0.2) {
          run.releaseJump('test')
          if (held) run.pressJump('test')
          else run.tap()
        }
      }
    }
    const ride = run.travel
    if (ride) rides.add(ride.kind)
    run.advance(1 / 60)
    if (ride && ride.from.path !== ride.to.path && !run.travel && run.path === lanternSea.path) {
      joins.push(run.position)
      expect(run.checkpoint).toBe(run.position)
    }
  }
  throw new Error(`Run stopped at ${run.path.id}/${run.position.toFixed(3)}`)
}

describe('Cloud Paws lantern sea', () => {
  it('has a main route 1.5× as long as the garden and two longer detours', () => {
    expect(lanternSea.length).toBe(sleepingIsland.length * 1.5)
    expect(lanternSea.adventures).toHaveLength(2)
    lanternSea.adventures.forEach(({ path }, i) => {
      expect(path.length).toBeGreaterThanOrEqual(sleepingIsland.adventures[i].path.length * 1.5)
    })
  })

  it('can clear the main route, riding bubbles, lighting a lantern and sharing treats', () => {
    const { run, rides } = play([false, false])
    expect(run.adventuresFinished.size).toBe(0)
    expect(rides).toEqual(new Set(['bubble']))
    expect(run.litLanterns.has(lanternSea.path.lanterns![0])).toBe(true)
    expect(run.secrets).toContain('shoal')
    expect(run.bag.length).toBeGreaterThan(8)
    run.give()
    for (let i = 0; i < 40; i++) run.advance(1 / 60)
    expect(run.delivered).toBe(1)
  })

  it('can clear the main route with brief taps', () => {
    const { run } = play([false, false], false)
    expect(run.phase).toBe('finish')
  })

  it.each([
    [[true, false], ['jelly'], [19.5]],
    [[false, true], ['wreck'], [50.15]],
    [
      [true, true],
      ['jelly', 'wreck'],
      [19.5, 50.15],
    ],
  ] as const)('can take either branch or both (%j)', (choices, adventures, rejoins) => {
    const { run, rides, joins } = play([...choices])
    expect(run.adventuresFinished).toEqual(new Set(adventures))
    expect(joins).toEqual(rejoins)
    expect(rides).toEqual(new Set(['bubble', 'currentUp', 'currentDown']))
    if (choices[0]) expect(run.secrets).toContain('jellies')
    if (choices[1]) expect(run.secrets).toContain('wreck')
  })

  it('boards the same bubble in reverse from a manual run', () => {
    const run = new CloudPawsRun(lanternSea, undefined, 'manual')
    const lift = lanternSea.path.motions![0]
    const advance = () => run.advance(1 / 60)
    const finishRide = () => {
      while (run.travel) advance()
    }
    run.holdDirection('right', 1)
    while (run.position < 5.8 && run.phase === 'running') advance()
    run.pressJump('test')
    for (let i = 0; i < 600 && run.phase === 'running'; i++) advance()
    expect(run.travel?.kind).toBe('bubble')
    finishRide()
    run.releaseDirection('right')
    run.holdDirection('left', -1)
    while (run.phase === 'running' && run.position >= lift.end) advance()
    expect(run.travel?.kind).toBe('bubble')
    expect(run.travel?.to.at).toBe(lift.at)
    finishRide()
    expect(run.footing).toBe(lift.from)
  })
})
