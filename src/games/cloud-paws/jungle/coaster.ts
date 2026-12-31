import { mix, smooth } from '../course'

export const entrance = 33.5
export const exit = entrance + 38
export const approachSpeed = 5.2
export const spacing = 0.82
// A little more space at low speed keeps faces distinct at the top.
export function delay(time: number) {
  return spacing / approachSpeed + 0.063 * smooth(Math.min(time, ride.duration - time - 0.24) / 0.7)
}
const bottom = -0.87
const lip = 0
const gravity = 9.5
const launchSlope = 1.02
const gap = 4.7
const vx = Math.sqrt((gravity * gap) / (2 * launchSlope))
const lipSpeed = vx * Math.hypot(1, launchSlope)
const radii = [1.21, 1.36, 1.14, 1.3]
const tau = 2 * Math.PI

interface Sample {
  x: number
  y: number
  angle: number
  focus: number
  time: number
  kind: 'tube' | 'loop' | 'flight'
}

// The rails, riders and camera use one time table. On the loop the camera
// follows the mean advance, so it doesn't whip back as the riders invert.
function buildRide() {
  const samples: Sample[] = []
  const tubes: Sample[][] = [[]]
  const launches: Sample[][] = []
  let time = 0
  function add(x: number, y: number, dx: number, dy: number, kind: Sample['kind'], focus = x) {
    const last = samples.at(-1)
    if (last) {
      const distance = Math.hypot(x - last.x, y - last.y)
      // Potential and kinetic energy trade places in the tube. In free flight
      // horizontal velocity stays constant until the receiving lip.
      const speed = Math.sqrt(lipSpeed ** 2 + gravity * (2 * lip - y - last.y))
      time += kind === 'flight' ? (x - last.x) / vx : distance / speed
    }
    const point = { x, y, angle: Math.atan2(-dy, dx), kind, focus, time }
    samples.push(point)
    if (kind !== 'flight') tubes[tubes.length - 1].push(point)
    return point
  }
  function ramp(
    x: number,
    y: number,
    slope: number,
    end: number,
    height: number,
    endSlope: number,
  ) {
    const length = end - x
    const count = Math.ceil(length * 36)
    for (let j = 0; j <= count; j++) {
      const u = j / count,
        v = 1 - u
      const h = mix(y, height, smooth(u)) + length * u * v * (v * slope - u * endSlope)
      const gradient =
        (6 * u * v * (height - y)) / length + v * (1 - 3 * u) * slope + u * (3 * u - 2) * endSlope
      add(x + u * length, h, 1, gradient, 'tube')
    }
  }
  let x = entrance,
    y = 0.95,
    slope = 0
  for (const [index, r] of radii.entries()) {
    const entry = entrance + index * 10 + 3.25
    ramp(x, y, slope, entry, bottom, 0)
    // Offset the exit to the left of the entrance to cross the rails at the foot.
    for (let j = 1; j <= 192; j++) {
      const u = j / 192,
        a = u * tau
      add(
        entry + r * Math.sin(a) - 0.9 * smooth(u),
        bottom + r * (1 - Math.cos(a)),
        tau * r * Math.cos(a) - 5.4 * u * (1 - u),
        tau * r * Math.sin(a),
        'loop',
        entry - 0.45,
      )
    }
    x = entry - 0.9
    if (index === radii.length - 1) {
      ramp(x, bottom, 0, exit, 0.95, 0)
      break
    }
    const launch = entry + 2.06
    ramp(x, bottom, 0, launch, lip, launchSlope)
    const arc: Sample[] = []
    launches.push(arc)
    for (let j = 1; j <= 100; j++) {
      const d = (gap * j) / 100
      arc.push(
        add(
          launch + d,
          lip + launchSlope * d * (1 - d / gap),
          1,
          launchSlope * (1 - (2 * d) / gap),
          'flight',
        ),
      )
    }
    tubes.push([])
    x = launch + gap
    y = lip
    slope = -launchSlope
  }
  // Ease the camera to a halt on each loop, leaving room for both friends.
  for (const point of samples) {
    for (let i = 0; i < radii.length; i++) {
      const center = entrance + i * 10 + 2.8
      const delta = point.focus - center
      if (Math.abs(delta) < 2.8) {
        const u = Math.max(0, (Math.abs(delta) - 0.45) / 2.35)
        point.focus = center + Math.sign(delta) * (2.8 * smooth(u) - 2.35 * u * u * (1 - u))
        break
      }
    }
  }
  return { samples, tubes, launches, duration: time }
}

export const ride = buildRide()

export function ridePose(time: number) {
  const { duration, samples } = ride
  if (time < 0 || time > duration) {
    const x = time < 0 ? entrance + time * approachSpeed : exit + (time - duration) * approachSpeed
    return { x, y: 0.95, angle: 0, focus: x, kind: 'approach' as const }
  }
  let low = 0,
    high = samples.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (samples[mid].time <= time) low = mid
    else high = mid
  }
  const a = samples[low],
    b = samples[high]
  const f = (time - a.time) / (b.time - a.time)
  const turn = b.angle - a.angle
  return {
    x: mix(a.x, b.x, f),
    y: mix(a.y, b.y, f),
    angle: a.angle + f * Math.atan2(Math.sin(turn), Math.cos(turn)),
    focus: mix(a.focus, b.focus, f),
    kind: a.kind,
  }
}
