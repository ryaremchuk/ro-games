import { expect, it } from 'vitest'
import { Journey, players } from './journey'
import type { Cue } from './journey'

function game() {
  const cues: Cue[] = []
  const run = new Journey((cue) => cues.push(cue))
  run.skip()
  function advance(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 60); i++) run.tick(1 / 60)
  }
  return { run, advance, cues }
}

it('keeps the partners on screen and waits for both before a boost', () => {
  const { run, advance } = game()
  run.walk(1)
  advance(6)
  expect(run.team[1].distance).toBeLessThan(1.2)
  expect(run.ready).toBe(false)
  run.walk(0)
  advance(8)
  expect(run.ready).toBe(true)
  run.act(0)
  expect(run.step).toBe(0)
  run.act(1)
  expect(run.action(0)).toBe('reach')
  run.act(1)
  advance(3)
  expect(run.stop).toBe(0)
  run.act(0)
  advance(3)
  expect(run.stop).toBe(1)
})

it('a jump avoids the snake and a missed jump recovers on its own', () => {
  const { run, advance, cues } = game()
  for (const i of players) run.walk(i)
  advance(1.75)
  run.act(1)
  advance(1)
  expect(cues).toContain('clear')
  expect(run.team[0].stun).toBeGreaterThan(0)
  advance(4)
  expect(run.ready).toBe(true)
})

it('changes pace on the bridge and in the shower, and restores the quick walk', () => {
  const { run } = game()
  for (const [at, speed] of [
    [0, 1.5],
    [24, 3.1],
    [35, 1.5],
    [41, 0.85],
    [49, 1.5],
  ]) {
    for (const p of run.team) p.distance = at
    expect(run.speed).toBeCloseTo(speed)
  }
})

it('alternates catchers, gives each a key and requires both locks exactly once', () => {
  const { run, advance, cues } = game()
  for (const stop of [0, 1, 2, 3, 4]) {
    expect(run.stop).toBe(stop)
    for (const i of players) run.walk(i)
    advance(32)
    if (stop === 4) break
    const lead = stop === 0 || stop === 2 ? 1 : 0
    const other = lead === 1 ? 0 : 1
    if (run.monkey) {
      expect(run.action(lead)).toBe('catch')
      advance(2.2)
      run.act(lead)
      advance(1.6)
      expect(run.action(other)).toBe('peel')
      run.act(other)
      expect(run.action(lead)).toBe('give')
      run.act(lead)
    } else {
      run.act(lead)
      run.act(other)
    }
    advance(3)
  }
  expect(run.keys).toBe(2)
  run.act(0)
  run.act(0)
  advance(3)
  expect(run.finished).toBe(false)
  run.act(1)
  advance(3)
  expect(run.finished).toBe(true)
  expect(cues.filter((c) => c === 'win')).toHaveLength(1)
})
