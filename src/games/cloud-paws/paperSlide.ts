import { elevationAt, mix, smooth } from './course'
import type { PaperSlide } from './course'

// The same curve puts the paws on the slide and draws the paper under them.
export function paperSlidePoint(slide: PaperSlide, progress: number) {
  const { curve } = slide
  const step = progress * curve.length
  const index = Math.min(curve.length - 1, Math.floor(step))
  const start = index === 0 ? [slide.at, elevationAt(slide.from, slide.at)] : curve[index - 1][2]
  const [first, second, end] = curve[index]
  const t = step - index
  const u = 1 - t
  const blend = (a: number, b: number, c: number, d: number) =>
    u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d
  return {
    at: blend(start[0], first[0], second[0], end[0]),
    y: blend(start[1], first[1], second[1], end[1]),
  }
}

export function paperSlideProgress(time: number) {
  return mix(time, smooth(time), 0.67)
}
