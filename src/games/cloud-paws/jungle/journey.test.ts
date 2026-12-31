import { expect, it } from 'vitest'
import { flags, forks, milestones } from './trail'
import { Journey, players } from './journey'
import type { Cue } from './journey'

function game() {
  const cues: Cue[] = []
  const run = new Journey((cue) => cues.push(cue))
  run.skip()
  function until(done: () => boolean) {
    for (let i = 0; i < 2400 && !done(); i++) run.tick(1 / 60)
    expect(done()).toBe(true)
  }
  return { run, cues, until }
}
it('runs from the start, splits across two paths and barks for both friends', () => {
  const { run, until, cues } = game()
  until(() => run.jumpHint(0))
  run.act(0)
  until(() => run.action(1) === 'bark')
  run.act(1)
  until(() => run.progress > 4.7)
  expect(run.team[0].upper).toBe(true)
  expect(run.team[1].upper).toBe(false)
  expect(cues).not.toContain('bump')
  expect(run.trail.scared.has(4.6)).toBe(true)
  until(() => run.progress === run.at)
  run.act(0)
  expect(run.step).toBe(0)
  run.act(1)
  expect(run.action(0)).toBe('reach')
  run.act(0)
  until(() => run.stop === 1)
  expect(run.progress).toBeGreaterThan(milestones[0])
})

it.each(players)('returns both friends to the flag when only player %i misses', (miss) => {
  const { run, until } = game()
  until(() => run.ready)
  run.act(1)
  run.act(0)
  const other = miss === 0 ? 1 : 0
  until(() => run.progress >= flags[1] + 0.7 && run.jumpHint(other))
  run.act(other)
  until(() => !!run.rescue)
  expect(run.team[miss].height).toBeLessThan(-0.7)
  expect(run.team[other].height).toBeGreaterThan(0)
  until(() => !run.rescue)
  expect(run.progress).toBe(flags[1])
  expect(run.moving).toBe(true)
  expect(run.team.every((p) => !p.air)).toBe(true)
})

for (const first of ['up', 'down'] as const)
  for (const second of ['up', 'down'] as const) {
    it.each([20, 60])(`completes ${first}/${second} on the hints at %i fps`, (fps) => {
      const { run, cues } = game()
      let returns = 0,
        mainLoops = 0,
        extraLoops = 0,
        inLoop = false
      let maxSpeed = 0,
        waited = false
      for (let i = 0; i < fps * 120 && !run.finished; i++) {
        if (run.position(1) === run.nextFork + 0.46 && !run.choice) waited = true
        if (run.choice) {
          expect(waited).toBe(true)
          expect(run.progress).toBe(run.nextFork)
          run.choose(run.forkIndex ? second : first)
          waited = false
        }
        for (const id of players) {
          const action = run.action(id)
          if ((action !== 'jump' && action !== 'wait') || run.jumpHint(id)) run.act(id)
        }
        maxSpeed = Math.max(maxSpeed, run.speed)
        const trip = run.trail.trip
        const loop = run.rider(0)?.kind === 'loop'
        if (loop && !inLoop) {
          if (trip) extraLoops++
          else mainLoops++
        }
        inLoop = loop
        run.tick(1 / fps)
        if (trip && !run.trail.trip) {
          const flag = forks[returns++].at
          expect(run.progress).toBeCloseTo(flag + 0.18)
          expect(run.checkpoint).toBe(flag)
          expect(run.nextFork).toBeGreaterThan(run.progress)
        }
        expect(run.rescue, 'at ' + run.progress).toBe(0)
      }
      expect(returns).toBe(2)
      expect(mainLoops).toBe(4)
      expect(extraLoops).toBe(second === 'up' ? 4 : 0)
      expect(run.progress).toBe(milestones[4])
      expect(run.keys).toBe(2)
      expect(maxSpeed).toBe(6.6)
      expect(cues.filter((c) => c === 'win')).toHaveLength(1)
    })
  }

it('automatically rides all three flights after the first trip with no more taps', () => {
  const { run, until } = game()
  until(() => {
    for (const id of players) {
      if (run.action(id) !== 'jump' || run.jumpHint(id)) run.act(id)
    }
    return run.choice
  })
  run.choose('down')
  let flights = 0,
    air = false
  until(() => {
    const airborne = run.rider(0)?.kind === 'flight'
    if (airborne && !air) flights++
    air = airborne
    return !!run.rescue
  })
  expect(flights).toBe(3)
  expect(run.forkIndex).toBe(1)
  expect(run.checkpoint).toBe(flags[3])
})

it('moves the green snake towards the puppy and scares it away before contact', () => {
  const { run, until, cues } = game()
  until(() => run.ready)
  run.act(1)
  run.act(0)
  const at = run.trail.crawlers[0]
  expect(run.snakeRise(at)).toBe(1)
  const start = run.snakeX(at)
  until(() => run.action(1) === 'bark')
  expect(run.snakeX(at)).toBeLessThan(start)
  expect(run.snakeX(at)).toBeGreaterThan(run.position(1))
  run.act(1)
  expect(run.trail.scared.has(at)).toBe(true)
  const index = cues.length
  until(() => run.progress > at)
  expect(run.snakeRise(at)).toBe(0)
  expect(cues.slice(index)).not.toContain('bump')
})

it('reveals a snake from an empty hole before offering a bark', () => {
  const { run, until } = game()
  const at = run.trail.snakes[0]
  until(() => run.position(1) > at - 2.8)
  expect(run.snakeRise(at)).toBe(0)
  until(() => run.snakeRise(at) > 0.35)
  expect(run.snakeRise(at)).toBeLessThan(0.6)
  until(() => run.action(1) === 'bark')
  expect(run.snakeRise(at)).toBeGreaterThan(0.95)
  run.act(1)
  until(() => run.snakeRise(at) === 0)
})
