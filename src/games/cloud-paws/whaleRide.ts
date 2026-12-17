import { clamp, mix, smooth } from './course'

export const whaleSwimSpeed = 1.15
export const whaleSurface = 0.73
export const whaleBreach = 0.55
export const whaleSplash = 0.79

const heightBeats = [
  [0, 0],
  [0.13, 0.12],
  [0.33, -0.43],
  [0.42, -0.36],
  [0.62, 1],
  [0.69, 0.93],
  [0.87, -0.15],
  [1, 0],
] as const

export function whaleRise(progress: number): number {
  const t = clamp(progress)
  const index = Math.max(
    1,
    heightBeats.findIndex(([time]) => time >= t),
  )
  const [from, low] = heightBeats[index - 1]
  const [to, high] = heightBeats[index]
  return mix(low, high, smooth((t - from) / (to - from)))
}

export function whaleBank(progress: number, direction: number): number {
  const slope = whaleRise(clamp(progress + 0.008)) - whaleRise(clamp(progress - 0.008))
  return -direction * 0.22 * Math.tanh(slope * 17)
}
