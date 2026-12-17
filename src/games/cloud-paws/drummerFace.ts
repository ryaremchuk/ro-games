const spriteWidth = 640
const spriteHeight = 609
const face = { x: 184, y: 219, width: 272, height: 155 }

export function createDrummerFace(ctx: CanvasRenderingContext2D, bell: HTMLImageElement) {
  const felt = document.createElement('canvas')
  felt.width = face.width
  felt.height = face.height
  const backing = felt.getContext('2d')
  if (backing && bell.naturalWidth) {
    // Sample the blank felt below the mouth, at the same horizontal position.
    backing.drawImage(bell, face.x, 361, face.width, 83, 0, 0, face.width, face.height)
    backing.globalCompositeOperation = 'destination-in'
    const horizontal = backing.createLinearGradient(0, 0, face.width, 0)
    const vertical = backing.createLinearGradient(0, 0, 0, face.height)
    for (const gradient of [horizontal, vertical]) {
      gradient.addColorStop(0, '#0000')
      gradient.addColorStop(0.07, '#000')
      gradient.addColorStop(0.93, '#000')
      gradient.addColorStop(1, '#0000')
    }
    backing.fillStyle = horizontal
    backing.fillRect(0, 0, face.width, face.height)
    backing.fillStyle = vertical
    backing.fillRect(0, 0, face.width, face.height)
  }

  function oval(x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }

  function curve(x: number, y: number, cx: number, cy: number, endX: number, endY: number) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, cy, endX, endY)
  }

  function eye(x: number, height: number, y = 292) {
    if (height === 0) {
      curve(x - 23, y, x - 1, y - 17, x + 23, y)
      ctx.strokeStyle = '#203137'
      ctx.lineWidth = 9
      ctx.stroke()
      return
    }
    const glass = ctx.createRadialGradient(x, y + height * 0.72, 0, x, y, height + 8)
    glass.addColorStop(0, '#a75a23')
    glass.addColorStop(0.54, '#50301e')
    glass.addColorStop(1, '#241d20')
    oval(x, y, 29, height + 4, '#193237')
    oval(x, y, 26, height, glass)
    oval(x - 7, y - height * 0.43, 6.4, Math.min(7.3, height * 0.34), '#ffe7a8')
  }

  function brow(x: number, outsideY: number, insideY: number, side: number) {
    curve(x - side * 28, outsideY, x, Math.min(outsideY, insideY) - 11, x + side * 28, insideY)
    ctx.strokeStyle = '#24434a'
    ctx.lineWidth = 13
    ctx.stroke()
    ctx.strokeStyle = '#d9ad81'
    ctx.lineWidth = 7
    ctx.setLineDash([11, 8])
    ctx.stroke()
    ctx.setLineDash([])
  }

  return (hits: number, age: number, reduced: boolean, height: number) => {
    if (hits === 0 || !backing) return
    const reacting = !reduced && age < 0.23
    const settled = hits >= 3 && age >= 0.42
    const battered = hits >= 2
    const scale = height / spriteHeight
    ctx.save()
    ctx.translate(-(spriteWidth * scale) / 2, -height)
    ctx.scale(scale, scale)
    ctx.drawImage(felt, face.x, face.y)
    ctx.lineCap = 'round'

    if (reacting || settled) {
      eye(237, 0, 297)
      eye(402, 0, 298)
      brow(237, reacting ? 246 : 256, reacting ? 260 : 250, 1)
      brow(402, reacting ? 246 : 256, reacting ? 260 : 250, -1)
    } else {
      eye(237, battered ? 26 : 37)
      eye(402, battered ? 13 : 35, battered ? 299 : 291)
      brow(237, battered ? 254 : 250, battered ? 244 : 245, 1)
      brow(402, battered ? 270 : 250, battered ? 257 : 242, -1)
    }

    if (reacting || battered) {
      curve(298, 348, 319, settled ? 361 : 331, 342, 348)
      ctx.strokeStyle = '#412924'
      ctx.lineWidth = 8
      ctx.stroke()
    } else {
      oval(320, 345, 17, 13, '#392723')
      oval(321, 350, 8, 4, '#b66d52')
    }
    ctx.restore()
  }
}
