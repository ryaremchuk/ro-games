import { expect, it } from 'vitest'
import { delay, entrance, exit, ride, ridePose } from './coaster'

it('aligns each airborne arc with both tube mouths, including the tangent', () => {
  expect(ride.tubes).toHaveLength(4)
  expect(ride.launches).toHaveLength(3)
  for (const [i, flight] of ride.launches.entries()) {
    const start = ride.tubes[i].at(-1)!
    const end = ride.tubes[i + 1][0]
    const mid = ridePose((start.time + end.time) / 2)
    expect(mid.kind).toBe('flight')
    expect(mid.x).toBeCloseTo((start.x + end.x) / 2)
    expect(mid.y).toBeGreaterThan(start.y + 1)
    expect(flight.at(-1)!.x).toBeCloseTo(end.x)
    expect(flight.at(-1)!.y).toBeCloseTo(end.y)
    expect(flight.at(-1)!.angle).toBeCloseTo(end.angle)
    expect(ridePose(start.time + 0.001).angle).toBeCloseTo(start.angle)
  }
})

it('keeps both friends in frame through four full turns without reversing the camera', () => {
  let focus = entrance,
    minSpacing = Infinity,
    margin = Infinity
  const flips = [0, 0]
  const inverted = [false, false]
  for (let frame = 0; frame <= Math.floor(120 * ride.duration); frame++) {
    const t = frame / 120
    const pair = [ridePose(t), ridePose(t + delay(t))]
    expect(pair[0].focus).toBeGreaterThanOrEqual(focus - 1e-7)
    focus = pair[0].focus
    for (const [i, p] of pair.entries()) {
      const upsideDown = Math.cos(p.angle) < 0
      if (upsideDown && !inverted[i]) flips[i]++
      inverted[i] = upsideDown
      margin = Math.min(
        margin,
        4.125 - Math.abs(p.x - focus - 1.05),
        0.575 * 6.25 - p.y - 0.22,
        0.425 * 6.25 + p.y + 0.22,
      )
    }
    minSpacing = Math.min(minSpacing, Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y))
  }
  expect(flips).toEqual([4, 4])
  expect(margin).toBeGreaterThan(0.6)
  expect(minSpacing).toBeGreaterThan(0.68)
  expect(ridePose(ride.duration).x).toBeCloseTo(exit)
})
