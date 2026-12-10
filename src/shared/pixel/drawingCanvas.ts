import { drawingToGrid } from './artStore'
import type { Drawing } from './artStore'
import { PAPER } from './palette'

/**
 * Render a drawing to an offscreen canvas at 1 px per cell. Paper cells stay
 * fully transparent: what the child SEES on the pad is warm paper, what we
 * STORE and export is alpha 0 — the one place those deliberately differ, because
 * every reuse path needs real transparency.
 */
export function drawingToCanvas(
  drawing: Drawing,
  canvas = document.createElement('canvas'),
): HTMLCanvasElement {
  const grid = drawingToGrid(drawing)
  canvas.width = grid.w
  canvas.height = grid.h
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const image = ctx.createImageData(grid.w, grid.h)
  for (let i = 0; i < grid.cells.length; i++) {
    const index = grid.cells[i]
    if (index === PAPER) continue
    const hex = drawing.palette[index]
    if (typeof hex !== 'string') continue
    const value = parseInt(hex.slice(1), 16)
    const at = i * 4
    image.data[at] = (value >> 16) & 0xff
    image.data[at + 1] = (value >> 8) & 0xff
    image.data[at + 2] = value & 0xff
    image.data[at + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}
