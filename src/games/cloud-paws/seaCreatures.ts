import type { StageArt } from './art'
import { clamp, smooth } from './course'
import type { stageDrawing } from './drawing'
import { createPaperInk } from './paperInk'

const reefColors = ['#87f7d8', '#ffc998', '#e3adfc', '#88e7ff']
const rainbow = ['#ff9ba8', '#ffe297', '#a9ebc1', '#a4cffa']

export function createSeaCreatures(
  ctx: CanvasRenderingContext2D,
  drawing: ReturnType<typeof stageDrawing>,
  textures: Pick<StageArt, 'reefWhale'>,
) {
  const { place, end, shape, ellipse } = createPaperInk(ctx)

  function surface(width: number, height: number, y: number, time: number, reveal: number) {
    if (y < -16 || reveal <= 0) return
    ctx.save()
    ctx.globalAlpha *= reveal
    const horizon = new Path2D()
    horizon.moveTo(0, 0)
    horizon.lineTo(width, 0)
    for (let x = width; x >= 0; x -= width / 48) {
      horizon.lineTo(x, y + Math.sin(x * 0.017 + time * 2) * 5)
    }
    horizon.lineTo(0, y)
    horizon.closePath()
    ctx.clip(horizon)
    drawing.backdrop('sky', width, height, Math.sin(time * 0.17) * 0.16, 0)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha *= reveal
    ctx.strokeStyle = '#c9ffef'
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let i = 0; i <= 48; i++) {
      const x = (i * width) / 48
      ctx.lineTo(x, y + Math.sin(x * 0.017 + time * 2) * 5)
    }
    ctx.stroke()
    ctx.restore()
  }

  function whale(
    x: number,
    y: number,
    size: number,
    direction: number,
    time: number,
    spout: number,
    bank = 0,
  ) {
    place(x, y, size, bank, direction)
    ctx.scale(1, 1 + Math.sin(time * 2.8) * 0.021)
    const whaleTexture = textures.reefWhale
    const width = whaleTexture.naturalWidth
    const height = whaleTexture.naturalHeight
    const scale = Math.min(2.7 / width, 1.35 / height)
    const left = -width * scale * 0.53
    const back = -height * scale * 0.338
    const tail = Math.round(width * 0.29)
    const slices = 24
    for (let i = 0; i < slices; i++) {
      const start = Math.round((i * tail) / slices)
      const span = Math.round(((i + 1) * tail) / slices) - start + 1
      const lift = Math.sin(time * 4.7) * 0.13 * (1 - i / slices) ** 2
      ctx.drawImage(
        whaleTexture,
        start,
        0,
        span,
        height,
        left + start * scale,
        back + lift,
        span * scale,
        height * scale,
      )
    }
    ctx.drawImage(
      whaleTexture,
      tail,
      0,
      width - tail,
      height,
      left + tail * scale,
      back,
      (width - tail) * scale,
      height * scale,
    )
    if (spout > 0) {
      ctx.globalAlpha *= spout
      rainbow.forEach((color, i) => {
        ctx.beginPath()
        ctx.moveTo(0.8, -0.17)
        ctx.bezierCurveTo(0.79, -0.36 - i * 0.11, 1.09, -0.71 - i * 0.1, 1.43 + i * 0.1, -0.37)
        ctx.strokeStyle = color
        ctx.lineWidth = 0.045
        ctx.lineCap = 'round'
        ctx.stroke()
        ellipse(1.45 + i * 0.1, -0.28 + Math.sin(time * 9 + i) * 0.034, 0.033, 0.043, color)
      })
    }
    end()
  }

  function whaleSchool(x: number, y: number, size: number, direction: number, progress: number) {
    const swim = clamp((progress - 0.09) / 0.39)
    if (swim === 0 || swim === 1) return
    const fade = smooth(swim / 0.22) * smooth((1 - swim) / 0.24)
    place(x, y, size, 0, direction)
    ctx.globalAlpha *= fade
    for (let i = 0; i < 7; i++) {
      const dx = -2.24 + swim * 3.9 + (i - 3) * 0.21
      const dy = Math.sin(swim * 6 + i * 0.71) * 0.16 - 0.58 + (i % 3) * 0.13
      place(dx, dy, 0.14 + (i % 3) * 0.024, 0.1 * Math.sin(i + swim * 8))
      const color = ['#e0bf9c', '#9de6cb', '#e4b4de'][i % 3]
      shape('M-.32 0 Q-.93 -.55 -.9 -.39 L-.88 .39 Q-.61 .31 -.32 .06Z', color, 0.035, '#759ca5')
      ellipse(0.08, 0, 0.54, 0.32, color)
      shape('M-.15 .024 Q-.01 .2 .14 .2 M-.28 -.111 Q-.08 -.26 .24 -.21', '', 0.049, '#fff6db')
      ellipse(0.39, -0.046, 0.058, 0.067, '#466379')
      end()
    }
    end()
  }

  function splash(x: number, y: number, size: number, progress: number) {
    if (progress <= 0 || progress >= 1) return
    place(x, y, size)
    ctx.globalAlpha *= 1 - progress
    const spread = 0.32 + progress * 1.65
    ctx.lineWidth = 0.033
    ctx.strokeStyle = '#cafff0'
    ctx.beginPath()
    ctx.ellipse(0, 0.025, spread, 0.04 + progress * 0.14, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1
      const scatter = 0.32 + (i % 6) * 0.12
      const rise = Math.sin(progress * Math.PI) * (0.24 + (i % 5) * 0.13)
      ellipse(side * (0.24 + scatter * spread), -rise, 0.028 + (i % 3) * 0.008, 0.042, '#ecfff3')
    }
    end()
  }

  function reefGlow(
    x: number,
    y: number,
    size: number,
    light: number,
    index: number,
    time: number,
  ) {
    const color = reefColors[index % reefColors.length]
    const aura = ctx.createRadialGradient(x, y - size * 0.45, 0, x, y - size * 0.45, size * 1.2)
    aura.addColorStop(0, color + 'bc')
    aura.addColorStop(1, color + '00')
    ctx.save()
    ctx.globalAlpha *= light * 0.65
    ctx.fillStyle = aura
    ctx.fillRect(x - size * 1.2, y - size * 1.7, size * 2.4, size * 2.4)
    ctx.restore()
    place(x, y, size, Math.sin(time * 1.55 + index) * 0.08)
    shape(
      'M0 .02 Q.04 -.51 -.05 -.76 M.018 -.19 Q.22 -.37 .34 -.43 M0 -.34 Q-.23 -.43 -.35 -.53',
      '',
      0.09,
      light > 0.3 ? color : '#73a8a8',
    )
    for (const [a, b] of [
      [-0.05, -0.76],
      [0.34, -0.43],
      [-0.35, -0.53],
    ]) {
      ellipse(a, b, 0.105, 0.13, color + (light > 0.3 ? 'ff' : '78'))
      if (light > 0.3) ellipse(a - 0.024, b - 0.031, 0.034, 0.042, '#fff8d4')
    }
    end()
  }

  function turtle(x: number, y: number, size: number, facing: number, time: number, swim = false) {
    const paddle = Math.sin(time * 6.8)
    place(x, y - paddle * size * (swim ? 0.05 : 0.012), size, paddle * (swim ? 0.1 : 0.032), facing)
    ctx.scale(1 + paddle * 0.018, 1 - paddle * 0.025)
    drawing.sprite('reefTurtle', 0, 0, 1.44, 0.97, [0.51, 0.96])
    end()
  }

  return { surface, whale, whaleSchool, splash, reefGlow, turtle }
}
