import type { ArtKey, StageArt } from './art'

export type Point = readonly [x: number, y: number]

export function stageDrawing(ctx: CanvasRenderingContext2D, art: Partial<StageArt>) {
  /** A fitted sprite with a normalized pivot, centred horizontally when given only a height fraction. */
  function sprite(
    image: ArtKey,
    x: number,
    y: number,
    width: number,
    height: number,
    pivot: Point | number = 1,
    angle = 0,
    opacity = 1,
  ) {
    const texture = art[image]
    if (!texture?.naturalWidth) return
    const scale = Math.min(width / texture.naturalWidth, height / texture.naturalHeight)
    const w = texture.naturalWidth * scale
    const h = texture.naturalHeight * scale
    const originX = typeof pivot === 'number' ? 0.5 : pivot[0]
    const originY = typeof pivot === 'number' ? pivot : pivot[1]
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.globalAlpha *= opacity
    ctx.drawImage(texture, -w * originX, -h * originY, w, h)
    ctx.restore()
  }

  function backdrop(
    image: ArtKey,
    width: number,
    height: number,
    driftX: number,
    driftY: number,
    opacity = 1,
  ) {
    const texture = art[image]
    if (!texture?.naturalWidth || opacity <= 0) return
    const scale = Math.max(width / texture.naturalWidth, height / texture.naturalHeight) * 1.11
    const w = texture.naturalWidth * scale
    const h = texture.naturalHeight * scale
    ctx.save()
    ctx.globalAlpha *= opacity
    ctx.drawImage(texture, (width - w) * (0.5 + driftX), (height - h) * (0.52 + driftY), w, h)
    ctx.restore()
  }

  function thread(points: Point[], color: string | CanvasGradient, width: number) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.strokeStyle = color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = width
    ctx.stroke()
  }

  function contactShadow(x: number, y: number, width: number, opacity = 0.36) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(1, 0.27)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, width)
    gradient.addColorStop(0, '#34263a')
    gradient.addColorStop(1, '#34263a00')
    ctx.globalAlpha *= opacity
    ctx.fillStyle = gradient
    ctx.fillRect(-width, -width, width * 2, width * 2)
    ctx.restore()
  }

  return { sprite, backdrop, thread, contactShadow }
}
