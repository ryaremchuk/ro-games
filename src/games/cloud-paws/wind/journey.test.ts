import { describe, expect, it } from 'vitest'
import {
  Journey,
  critters,
  garlands,
  holes,
  pads,
  rings,
  lanterns,
  cueStart,
  targetsInSky,
  hubs,
  branches,
} from './journey'
import type { Route } from './journey'
function play(plan: number[], manual = false) {
  const seen = new Set<Route>()
  const saves: number[] = []
  const events: string[] = []
  const game = new Journey(manual ? 'manual' : 'auto', (e) => events.push(e))
  game.tap()
  let prev = -1,
    skip = -1
  for (let i = 0; i < 30000; i++) {
    if (game.phase === 'finish') break
    if (game.phase === 'fall') throw Error('unexpected fall at ' + game.route + ' ' + game.distance)
    if (game.phase === 'choose') game.pick(plan.shift() ?? 0)
    if (game.phase === 'move') {
      seen.add(game.route)
      game.forward = 1
      game.lateral = 0
      if (
        manual &&
        game.route === 'garden' &&
        hubs.some((d) => game.distance >= d + 1 && game.distance < d + 2) &&
        plan.length &&
        game.distance > skip
      ) {
        game.forward = 0
        game.lateral = plan[0]
        if (!plan[0]) {
          skip = game.distance + 2
          game.forward = 1
          plan.shift()
        } else if (Math.abs(game.x) > 3.38) plan.shift()
      }
      const speed = manual ? 5.7 : 4
      const targets = [
        ...garlands(game.route),
        ...critters(game.route),
        ...holes(game.route).filter((a) => !pads(game.route).includes(a - 4)),
        ...targetsInSky(game.route),
      ]
      if (
        targets.some((a) => a - game.distance > 0.5 * speed && a - game.distance <= 0.53 * speed)
      ) {
        game.tap()
        game.held = false
      }
      if (prev !== game.save) {
        prev = game.save
        saves.push(prev)
      }
    }
    game.advance(1 / 60)
  }
  expect(game.phase).toBe('finish')
  expect(events.filter((e) => e === 'finish')).toHaveLength(1)
  return { game, events, seen, saves }
}
describe('Wind garden', () => {
  for (const mode of ['manual', 'auto'] as const) {
    for (const route of ['garden', 'forest', 'river'] as const) {
      it('allows exactly one midair jump in ' + route + ' ' + mode, () => {
        const sounds: string[] = []
        const g = new Journey(mode, (s) => sounds.push(s))
        g.route = route
        g.phase = 'move'
        g.tap()
        g.advance(0.55)
        expect(g.vy).toBeLessThan(2)
        g.tap()
        g.advance(0.15)
        expect(g.vy).toBeGreaterThan(4)
        expect(g.y).toBeGreaterThan(2)
        g.tap()
        g.advance(0.1)
        expect(g.jumps).toBe(2)
        expect(sounds).toEqual(['jump', 'double'])
        g.advance(1.65)
        expect(g.jumps).toBe(0)
        g.tap()
        g.advance(0.1)
        expect(g.jumps).toBe(1)
      })
    }
  }
  it('keeps rapid taps and distinguishes a collision from a fall', () => {
    const g = new Journey('auto', () => {})
    g.tap()
    g.tap()
    g.tap()
    g.advance(0.1)
    expect(g.jumps).toBe(2)
    g.advance(2)
    g.distance = 125
    g.advance(0.3)
    expect(g.phase).toBe('fall')
    expect(g.impact).toBe(true)
  })
  it('a single tap at the first ground cue clears both lips and a crossing beetle', () => {
    for (const at of [84, 22]) {
      const g = new Journey('auto', () => {})
      g.tap()
      g.distance = at - cueStart(g.route)
      g.time = 10.86
      g.tap()
      g.advance(1.4)
      expect(g.phase).toBe('move')
      expect(g.distance).toBeGreaterThan(at + 1)
    }
  })
  it('releases each pair of lanterns with one burner pulse and only awards it once', () => {
    const g = new Journey('auto', () => {})
    g.tap()
    g.route = 'balloon'
    g.distance = lanterns[0] - 4
    g.tap()
    g.advance(0.3)
    g.tap()
    g.advance(0.3)
    expect(g.ignited.size).toBe(1)
    expect(g.stars).toBe(4)
  })
  it('allows the short path, no costume required', () => {
    const { game, seen, saves } = play([0, 0])
    expect([...seen]).toEqual(['garden'])
    expect(game.done).toBe(0)
    expect(saves).toContain(436)
  })
  it('visits every detour in either order, with no forced replay', () => {
    for (const dir of [-1, 1]) {
      const { game, seen, events } = play([dir, -dir, 0, -dir, dir, 0])
      expect(seen.size).toBe(5)
      expect(game.done).toBe(15)
      expect(game.outfits).toEqual([2, 2])
      expect(events.filter((e) => e === 'gate')).toHaveLength(rings.length + lanterns.length)
    }
  })
  it('can walk, jump and steer through all four in manual', () => {
    const { game } = play([-1, 1, 0, 1, -1, 0], true)
    expect(game.done).toBe(15)
  })
  it('moves in both directions and falls off the side in manual', () => {
    const g = new Journey('manual', () => {})
    g.forward = 1
    g.advance(2)
    g.forward = -1
    g.advance(1)
    expect(g.distance).toBeCloseTo(5.7)
    g.forward = 0
    g.lateral = -1
    g.advance(0.8)
    expect(g.phase).toBe('fall')
    g.advance(1)
    expect(g.x).toBe(0)
    expect(g.phase).toBe('move')
  })
  it('does not award a helmet on repeat visits', () => {
    const { game } = play([1, 1, 0, -1, 0])
    expect(game.outfits).toEqual([1, 1])
  })
  it('gives a bridge after two misses and preserves the last flag', () => {
    const g = new Journey('auto', () => {})
    g.tap()
    g.distance = 80
    g.advance(2)
    expect(g.phase).toBe('retry')
    expect(g.distance).toBe(44)
    g.tap()
    g.distance = 80
    g.advance(2)
    expect(g.assisted(84)).toBe(true)
    g.tap()
    g.distance = 80
    g.advance(2)
    expect(g.distance).toBeCloseTo(88)
  })
  it('keeps input live when leaving choice via a mode change', () => {
    for (const [j, r] of branches.entries()) {
      const g = new Journey('auto', () => {})
      g.tap()
      g.distance = hubs[j >> 1] - 0.4
      g.advance(0.12)
      expect(g.phase).toBe('choose')
      g.setMode('manual')
      g.lateral = j % 2 ? 1 : -1
      g.advance(2.6)
      expect(g.route).toBe(r)
      expect(g.x).toBe(0)
    }
  })
})
