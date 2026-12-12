import type { ArtKey } from './art'
import { mix, smooth } from './course'
import type { Backdrop, SecretKind } from './course'
import type { stageDrawing } from './drawing'

const reefColors = {
  lagoon: ['#184c5a', '#4ca997', '#b3edd0'],
  jellyGarden: ['#3d385d', '#8375ba', '#e1bcf1'],
  sunkenShip: ['#443b3f', '#a57859', '#f8d09b'],
  lanternCity: ['#332c54', '#7964a6', '#edc6f2'],
} as const

const teal = reefColors.lagoon
export const oceanColors = (zone: Backdrop) => reefColors[zone as keyof typeof reefColors] ?? teal

export function createOcean(
  ctx: CanvasRenderingContext2D,
  { sprite, contactShadow }: ReturnType<typeof stageDrawing>,
) {
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }

  function glow(x: number, y: number, r: number, color: string, alpha: number) {
    const lamp = ctx.createRadialGradient(x, y, r * 0.05, x, y, r)
    lamp.addColorStop(0, color)
    lamp.addColorStop(0.43, color + '77')
    lamp.addColorStop(1, color + '00')
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.fillStyle = lamp
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.restore()
  }

  function bubble(x: number, y: number, r: number, alpha = 1, shell = false) {
    if (alpha <= 0 || r < 1) return
    ctx.save()
    ctx.translate(x, y)
    ctx.globalAlpha *= alpha
    const sheen = ctx.createLinearGradient(-r, -r, r, r)
    sheen.addColorStop(0, '#f4fff2')
    sheen.addColorStop(0.31, '#b4f1e8')
    sheen.addColorStop(0.67, '#a8d6f09e')
    sheen.addColorStop(1, '#f6a8ee')
    if (!shell) {
      const foam = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.2, 0, 0, r)
      foam.addColorStop(0, '#c5ffff28')
      foam.addColorStop(0.72, '#95d7ea21')
      foam.addColorStop(1, '#95f4f48a')
      circle(0, 0, r)
      ctx.fillStyle = foam
      ctx.fill()
    }
    circle(0, 0, r)
    ctx.lineWidth = Math.max(1, r * 0.033)
    ctx.strokeStyle = sheen
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.81, 3.69, 4.47)
    ctx.strokeStyle = '#fffef2'
    ctx.lineWidth = Math.max(0.7, r * 0.072)
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }

  function water(w: number, h: number, time: number, position: number, awake: number) {
    ctx.save()
    const layerAlpha = ctx.globalAlpha
    if (awake > 0) {
      ctx.globalCompositeOperation = 'screen'
      glow(w * 0.72, h * 0.49, Math.max(w, h) * 0.71, '#f1ad64', awake * 0.46)
    }
    for (let i = 0; i < 18; i++) {
      const x = w * ((((i * 0.619 + 0.92 - position * 0.033) % 1) + 1) % 1)
      const t = (time * (0.054 + (i % 3) * 0.021) + i * 0.189) % 1
      const y = h * (1 - t)
      const r = h * (0.0024 + (i % 4) * 0.00155)
      const opacity = Math.sin(t * Math.PI)
      if (i % 4 === 0) {
        bubble(x, y, r * 1.4, opacity * 0.44)
      } else {
        circle(x, y, r)
        ctx.fillStyle = awake > 0.4 ? '#ffe4a276' : '#bbfff34a'
        ctx.globalAlpha = layerAlpha * opacity * 0.82
        ctx.fill()
        ctx.globalAlpha = layerAlpha
      }
    }
    ctx.restore()
  }

  function bubbleRide(
    x: number,
    y: number,
    size: number,
    t: number,
    reduced: boolean,
    front: boolean,
  ) {
    const f = reduced ? 1 : smooth(t / 0.16) * smooth((1 - t) / 0.16)
    const r = size * mix(0.46, 0.76, f)
    bubble(x, y - size * 0.49, r, (front ? 0.86 : 0.57) * f, front)
    if (front && !reduced) {
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7 + t * 0.64
        const spread = r * (1.08 + (1 - f) * 0.72)
        bubble(
          x + Math.cos(a) * spread,
          y - size * 0.49 + Math.sin(a) * spread,
          r * (0.079 + (i % 3) * 0.036),
          Math.sin(Math.PI * t) * 0.59,
        )
      }
    }
  }

  function inlet(x: number, y: number, s: number, time: number) {
    glow(x, y - s * 0.15, s * 1.5, '#8debe0', 0.36)
    contactShadow(x, y + s * 0.07, s * 0.58, 0.68)
    ctx.save()
    ctx.translate(x, y)
    const rim = ctx.createLinearGradient(0, -s * 0.15, 0, s * 0.15)
    rim.addColorStop(0, '#eefff0')
    rim.addColorStop(0.55, '#88dbcc')
    rim.addColorStop(1, '#317d8c')
    ctx.beginPath()
    ctx.ellipse(0, 0, s * 0.43, s * 0.13, 0, 0, Math.PI * 2)
    ctx.lineWidth = s * 0.08
    ctx.strokeStyle = rim
    ctx.stroke()
    const pulse = (time * 0.71 + 0.32) % 1
    bubble(0, -s * (0.44 + pulse * 0.85), s * (0.31 + pulse * 0.13), (1 - pulse) * 0.92)
    bubble(-s * 0.26, -s * (0.36 + pulse * 0.53), s * 0.11, 0.74)
    bubble(s * 0.3, -s * (0.2 + pulse * 0.35), s * 0.08, 0.69)
    ctx.restore()
  }

  function lantern(x: number, y: number, s: number, lit: boolean, time: number, flash: number) {
    const pulse = Math.sin(time * 3)
    if (lit) glow(x, y, s * (1.18 + pulse * 0.11 + flash * 0.54), '#ffcc77', 0.64)
    else glow(x, y, s * 0.66, '#dfc6f9', 0.23 + pulse * 0.07)
    sprite('beacon', x, y, s * 0.7, s * 0.88, 0.5, 0, lit ? 1 : 0.77)
    if (lit) glow(x, y + s * 0.073, s * 0.27, '#fff1b5', 0.69)
    if (!lit) sprite('spark', x + s * 0.46, y - s * 0.24, s * 0.23, s * 0.23, 0.5, 0, 0.7)
    for (let i = 0; flash > 0 && i < 6; i++) {
      const angle = (i * Math.PI) / 3
      const distance = s * mix(1.1, 0.43, flash)
      sprite(
        'spark',
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance,
        s * 0.25,
        s * 0.25,
        0.5,
        angle,
        flash,
      )
    }
  }

  function beacon(x: number, y: number, s: number, awake: number, time: number) {
    const pane = y - s * 0.42
    const shine = awake * (0.91 + Math.sin(time * 2.4) * 0.09)
    if (shine > 0) {
      glow(x, pane, s * 1.37, '#ffc378', shine * 0.71)
      for (let i = 0; i < 11; i++) {
        const a = 3.32 + i * 0.284
        const r = s * (0.55 + (i % 3) * 0.17 + 0.07 * Math.sin(i * 2 + time * 2))
        sprite(
          'spark',
          x + Math.cos(a) * r,
          pane + Math.sin(a) * r,
          s * (0.049 + (i % 3) * 0.016),
          s * (0.06 + (i % 3) * 0.016),
          0.5,
          a,
          shine * (0.62 + (i % 4) * 0.1),
        )
      }
    }
    contactShadow(x, y + 2, s * 0.56, 0.63)
    sprite('beacon', x, y, s, s)
    if (awake < 1) glow(x, pane, s * 0.26, '#392850', (1 - awake) * 0.65)
    glow(x, pane, s * 0.33, '#fff2b2', shine * 0.93)
  }

  function coral(x: number, y: number, s: number, index: number, time: number) {
    const colors = [
      ['#f7b493', '#b56370'],
      ['#e7b2d4', '#92699b'],
      ['#9ed8bb', '#428781'],
      ['#eddea4', '#8d9662'],
    ]
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.sin(time * 1.9 + index) * 0.09)
    ctx.lineCap = 'round'
    for (let i = -1; i <= 1; i++) {
      const tip = -s * (i ? 0.5 : 0.86)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(i * s * 0.18, -s * 0.18, i * s * 0.34, tip)
      ctx.strokeStyle = '#352e4669'
      ctx.lineWidth = s * 0.23
      ctx.stroke()
      const [light, dark] = colors[(index + i + 1) % colors.length]
      const thread = ctx.createLinearGradient(0, tip, 0, 0)
      thread.addColorStop(0, light)
      thread.addColorStop(1, dark)
      ctx.strokeStyle = thread
      ctx.lineWidth = s * 0.175
      ctx.stroke()
      circle(i * s * 0.34 - s * 0.024, tip, s * 0.035)
      ctx.fillStyle = '#fff6d299'
      ctx.fill()
    }
    ctx.restore()
  }

  function urchins(x: number, y: number, w: number, h: number) {
    glow(x, y - h * 0.3, Math.max(w * 0.72, h), '#e76585', 0.32)
    contactShadow(x, y, w * 0.62, 0.63)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w / h, 1)
    for (const [offset, scale] of [
      [-0.26, 0.65],
      [0.25, 0.72],
      [0, 1],
    ]) {
      const cx = h * offset
      const cy = -h * 0.28 * scale
      const r = h * 0.31 * scale
      ctx.lineCap = 'round'
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i * Math.PI) / 8
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62)
        ctx.lineTo(cx + Math.cos(a) * r * 1.54, cy + Math.sin(a) * r * 1.82)
        ctx.lineWidth = r * 0.29
        ctx.strokeStyle = i % 2 ? '#e08a9b' : '#f5b3a4'
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.ellipse(cx, cy, r, r * 0.83, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#794568'
      ctx.fill()
      circle(cx - r * 0.21, cy - r * 0.2, r * 0.13)
      ctx.fillStyle = '#f6b9c1'
      ctx.fill()
    }
    ctx.restore()
  }

  function fork(icon: ArtKey, x: number, y: number, s: number, time: number) {
    glow(x, y - s, s * 1.64, icon === 'ship' ? '#ffc282' : '#f4a6df', 0.57)
    sprite(icon, x, y + Math.sin(time * 2.1) * s * 0.07, s * 2, s * 2.13, 1, 0, 0.94)
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.34 + i / 4) % 1
      bubble(
        x - s * (0.45 + (i % 2) * 0.41),
        y - s * (0.16 + t * 1.86),
        s * (0.07 + t * 0.06),
        0.73 * Math.sin(t * Math.PI),
      )
    }
  }

  function reveal(
    kind: SecretKind,
    x: number,
    y: number,
    width: number,
    h: number,
    age: number,
    reduced: boolean,
  ) {
    const fade = smooth(age / 0.38) * smooth((3.05 - age) / 0.58)
    const unit = Math.min(h, width * 0.29)
    if (kind === 'wreck') {
      glow(x, y, unit * 1.97, '#ffc950', fade * 0.83)
      sprite('ship', x, y, unit * 2.53, unit * 1.85, 0.53, -0.05, fade)
      for (let i = 0; i < 3; i++)
        glow(x + (i - 1) * unit * 0.25, y + unit * 0.43, unit * 0.29, '#ffd177', fade * 0.88)
    } else if (kind === 'jellies') {
      for (let i = 0; i < 5; i++) {
        const cx = x + (i - 2) * unit * 0.72
        const cy = y + Math.sin(i * 1.98 + (reduced ? 0 : age * 2.7)) * unit * 0.28
        glow(cx, cy, unit * 0.67, '#f0aadf', fade * 0.56)
        sprite('jellyfish', cx, cy, unit * 0.72, unit * 0.93, 0.5, 0.052 * (i - 2), fade)
      }
    } else {
      ctx.save()
      ctx.globalAlpha *= fade
      for (let i = 0; i < 7; i++) {
        const drift = reduced ? 0 : age * unit * 0.42
        const cx = x + unit * (i - 4) * 0.34 + drift
        const cy = y + Math.sin(i * 2.2 + (reduced ? 0 : age * 3.4)) * unit * 0.22
        const r = unit * (0.11 + (i % 3) * 0.021)
        ctx.fillStyle = ['#ffe0a2', '#ffaabc', '#9bebdd'][i % 3]
        ctx.beginPath()
        ctx.ellipse(cx, cy, r, r * 0.58, 0, 0, Math.PI * 2)
        ctx.moveTo(cx - r * 0.64, cy)
        ctx.lineTo(cx - r * 1.54, cy - r * 0.52)
        ctx.quadraticCurveTo(cx - r * 1.7, cy, cx - r * 1.54, cy + r * 0.52)
        ctx.closePath()
        ctx.fill()
        circle(cx + r * 0.46, cy - r * 0.1, r * 0.11)
        ctx.fillStyle = '#433453'
        ctx.fill()
      }
      ctx.restore()
    }
  }

  return { water, bubble, bubbleRide, inlet, lantern, beacon, coral, urchins, fork, reveal }
}
