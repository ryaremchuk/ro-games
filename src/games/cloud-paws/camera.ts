import type { RoutePath } from './course'

export function manualCameraPosition(path: RoutePath, at: number, viewWidth: number): number {
  let left = Infinity
  let right = -Infinity
  for (const piece of path.tracks) {
    left = Math.min(left, piece.start)
    right = Math.max(right, piece.end)
  }
  // Leave room to see the edge and the start of a fall when the ground runs out.
  const inset = Math.min(viewWidth * 0.36, (right - left) / 2)
  const first = left + inset
  const last = right - inset
  return Math.max(first, Math.min(last, at))
}
