import { expect, it } from 'vitest'
import { Journey, players } from './journey'
import type { Cue } from './journey'

function game() {
  const cues: Cue[] = []
  const run = new Journey((cue) => cues.push(cue))
  run.skip()
  function until(done: () => boolean) {
    for (let i = 0; i < 1200 && !done(); i++) run.tick(1 / 60)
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
  expect(run.scared.has(4.6)).toBe(true)
  until(() => run.progress === run.at)
  run.act(0)
  expect(run.step).toBe(0)
  run.act(1)
  expect(run.action(0)).toBe('reach')
  run.act(0)
  until(() => run.stop === 1)
  expect(run.progress).toBeGreaterThan(9)
})

it.each(players)('returns both friends to the flag when only player %i misses', (miss) => {
  const { run, until } = game()
  until(() => run.ready)
  run.act(1)
  run.act(0)
  const other = miss === 0 ? 1 : 0
  until(() => run.progress >= 13.1 && run.jumpHint(other))
  run.act(other)
  until(() => !!run.rescue)
  expect(run.team[miss].height).toBeLessThan(-0.7)
  expect(run.team[other].height).toBeGreaterThan(0)
  until(() => !run.rescue)
  expect(run.progress).toBe(12.4)
  expect(run.moving).toBe(true)
  expect(run.team.every((p) => !p.air)).toBe(true)
})

for (const first of ['up', 'down'] as const)
  for (const second of ['up', 'down'] as const) {
    it.each([20, 60])(`completes ${first}/${second} on the hints at %i fps`, (fps) => {
      const { run, cues } = game()
      let maxSpeed = 0,
        waited = false
      for (let i = 0; i < fps * 120 && !run.finished; i++) {
        if (run.position(1) === run.nextFork + 0.46 && !run.choice) waited = true
        if (run.choice) {
          expect(waited).toBe(true)
          expect(run.progress).toBe(run.nextFork)
          run.choose(run.trail.choices.length ? second : first)
          waited = false
        }
        for (const id of players) {
          const action = run.action(id)
          if ((action !== 'jump' && action !== 'wait') || run.jumpHint(id)) run.act(id)
        }
        maxSpeed = Math.max(maxSpeed, run.speed)
        run.tick(1 / fps)
        expect(run.rescue, 'at ' + run.progress).toBe(0)
      }
      expect(run.progress).toBe(first === 'up' ? 121 : 83)
      expect(run.keys).toBe(2)
      expect(maxSpeed).toBe(6.6)
      expect(cues.filter((c) => c === 'win')).toHaveLength(1)
    })
  }
