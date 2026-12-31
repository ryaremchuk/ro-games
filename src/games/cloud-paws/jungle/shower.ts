import { clamp } from '../course'

const { sin, cos, PI } = Math
function random(i: number) {
  const n = sin(i * 917.37) * 15937
  return n - Math.floor(n)
}

// A single cached lens. The pale lower rim and offset highlight stay on the glass
// while the world scrolls behind them.
function bead() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 64
  const c = tile.getContext('2d')!
  const g = c.createRadialGradient(26, 22, 0, 32, 32, 28)
  g.addColorStop(0, '#15385012')
  g.addColorStop(0.67, '#0e334535')
  g.addColorStop(0.92, '#0b34466e')
  g.addColorStop(1, '#aff1ff7a')
  c.fillStyle = g
  c.beginPath()
  c.arc(32, 32, 28, 0, 2 * PI)
  c.fill()
  c.beginPath()
  c.arc(32, 32, 23, 0.53, 2.23)
  c.lineWidth = 5
  c.strokeStyle = '#d5ffffb0'
  c.stroke()
  c.fillStyle = '#ffffffd9'
  c.beginPath()
  c.ellipse(20, 17, 8, 4, -0.57, 0, 2 * PI)
  c.fill()
  return tile
}
export function shower(c: CanvasRenderingContext2D) {
  const drop = bead()
  return (
    t: number,
    w: number,
    h: number,
    top: number,
    strength: number,
    floor: (x: number) => number,
  ) => {
    c.save()
    c.translate(0, -top)
    c.globalAlpha = strength
    const wind = sin(t * 0.85) * 0.14 - 0.16
    for (let i = 0; i < w * 0.56; i++) {
      const depth = random(i + 19)
      const speed = 328 + 530 * depth
      const y = (t * speed + random(i + 52) * h) % (h + 28)
      const tilt = wind + 0.13 * cos(i * 7.3 + t)
      const x = (random(i + 16) * w + y * tilt + w) % w
      const size = 3 + depth * depth * 16
      if (y > floor(x) + top + random(i) * 38) continue
      c.globalAlpha = strength * (0.16 + 0.4 * depth)
      const radius = 0.5 + depth
      c.fillStyle = '#d8f6ff'
      c.beginPath()
      c.moveTo(x - size * tilt, y - size)
      c.lineTo(x + radius, y)
      c.quadraticCurveTo(x, y + radius * 2, x - radius, y)
      c.fill()
      if (depth > 0.78) c.drawImage(drop, x - radius, y - radius, radius * 2, radius * 3)
    }
    for (let i = 0; i < w / 14; i++) {
      const phase = t * 2.7 + i * 0.367
      const f = phase % 1
      const x = w * random(i * 17 + Math.floor(phase))
      const y = floor(x) + top + random(i) * 40
      c.globalAlpha = strength * (1 - f) * 0.87
      c.strokeStyle = '#c6f6ff'
      c.lineWidth = 1.3
      c.beginPath()
      c.ellipse(x, y, 1 + 13 * f, 1 + 3 * f, 0, 0, 2 * PI)
      c.stroke()
      for (const side of [-1, 1]) c.drawImage(drop, x + side * 9 * f, y - 8 * sin(f * PI), 4, 5)
    }
    for (let i = 0; i < w / 5; i++) {
      const cycle = t * (0.13 + 0.21 * random(i)) + i * 0.614
      const f = cycle % 1
      c.globalAlpha = strength * 0.9 * sin(PI * f)
      const r = 1.6 + random(i + 43) ** 3 * 9
      c.drawImage(drop, w * random(i + 22), h * random(i + 150) + r * f * f * 2, r, r * 1.14)
    }
    // Rivulets gather, hesitate, then accelerate down slightly different winding paths.
    for (let i = 0; i < w / 31; i++) {
      const cycle = t * (0.16 + random(i + 70) * 0.18) + i * 0.729
      const f = cycle % 1
      const seed = i * 11 + Math.floor(cycle)
      const x = w * random(seed + 91)
      const y = h * (random(seed + 32) * 0.6 + f * f * 1.16)
      const r = 3 + random(seed + 60) * 5
      const bend = (v: number) => x + 3 * sin(v * 0.045 + i) + 1.6 * cos(v * 0.086 + i)
      const alpha = strength * clamp(f * 8) * 0.86
      if (y > h + 148) continue
      const length = Math.min(f * f * h, 64 + r * 11)
      for (let j = 0; j < 15; j++) {
        const v = y - (length * j) / 15
        c.globalAlpha = alpha * (1 - j / 15) ** 2
        c.lineWidth = r * (1 - j / 19)
        c.strokeStyle = '#c6f8ff43'
        c.beginPath()
        c.moveTo(bend(v), v)
        c.lineTo(bend(v - length / 15), v - length / 15)
        c.stroke()
        c.lineWidth = 1
        c.strokeStyle = '#eefaff83'
        c.stroke()
      }
      c.globalAlpha = alpha
      c.drawImage(drop, bend(y) - r, y - 1.4 * r, 2 * r, r * (2.3 + f))
    }
    c.restore()
  }
}
