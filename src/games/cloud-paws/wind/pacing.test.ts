import { describe, it, expect } from 'vitest'
import { Pacing } from './pacing'

describe('Wind render scale', () => {
  function frames(quality: Pacing, count: number, hz: number) {
    let changes = 0
    for (let f = 0; f < count; f++) if (quality.sample(1 / hz)) changes++
    return changes
  }
  it('ignores compilation, a pause and an isolated dropped frame', () => {
    const p = new Pacing()
    frames(p, 12, 20)
    frames(p, 90, 60)
    p.sample(1)
    p.sample(0.067)
    expect(frames(p, 120, 60)).toBe(0)
    expect(p.scale).toBe(1)
  })
  it('responds to sustained 48 fps and cautiously recovers at 60', () => {
    const p = new Pacing()
    frames(p, 60, 60)
    expect(frames(p, 45, 48)).toBe(1)
    expect(p.scale).toBeLessThan(1)
    expect(frames(p, 180, 60)).toBe(0)
    expect(frames(p, 450, 60)).toBe(1)
    expect(p.scale).toBe(1)
  })
  it('keeps a floor on a display capped at 30 fps', () => {
    const p = new Pacing()
    expect(frames(p, 600, 30)).toBe(3)
    expect(p.scale).toBeGreaterThan(0.6)
  })
})
