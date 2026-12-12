import { clamp, mix, smooth } from './course'
import type { hazardAt, Backdrop, SecretKind } from './course'
import type { stageDrawing } from './drawing'

type Drawing = ReturnType<typeof stageDrawing>
type BeamState = ReturnType<typeof hazardAt>['state']

const palettes = {
  assemblyHall: ['#965b45', '#e6aa67', '#ffe8b1'],
  testingHall: ['#4c4775', '#75aebb', '#d1eff0'],
  liftTower: ['#564066', '#b788a6', '#f5cf9f'],
  dispatchHall: ['#83445a', '#e9a67f', '#ffdfac'],
} as const
export const factoryPalette = (key: Backdrop) =>
  palettes[key as keyof typeof palettes] ?? palettes.assemblyHall

export function createFactory(
  ctx: CanvasRenderingContext2D,
  { sprite, thread, contactShadow }: Drawing,
) {
  function glimmer(x: number, y: number, radius: number, color: string, strength: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.44, color + '6d')
    gradient.addColorStop(1, color + '00')
    ctx.save()
    ctx.globalAlpha *= strength
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    ctx.restore()
  }

  function oval(x: number, y: number, a: number, b: number, color: string) {
    ctx.beginPath()
    ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }

  function beam(x: number, y: number, w: number, h: number, s: number, state: BeamState) {
    const focus = y - h * 0.69
    const left = x - w * 0.5
    const right = x + w * 0.5
    const active = state === 'active'
    const color = active ? '#ff689c' : state === 'warning' ? '#ffd066' : '#a3e8d8'
    for (const at of [left, right]) {
      contactShadow(at, y + s * 0.04, s * 0.36, 0.4)
      sprite('laserPost', at, y + s * 0.07, s * 0.49, s * 0.76)
      glimmer(at, focus, s * (active ? 0.56 : 0.38), color, state === 'idle' ? 0.41 : 0.89)
      oval(at, focus, s * 0.052, s * 0.045, color)
    }
    ctx.save()
    if (!active) ctx.setLineDash([s * 0.07, s * 0.084])
    else {
      ctx.shadowColor = color
      ctx.shadowBlur = s * 0.2
    }
    thread(
      [
        [left, focus],
        [right, focus],
      ],
      color,
      s * (active ? 0.15 : 0.04),
    )
    if (active)
      thread(
        [
          [left, focus],
          [right, focus],
        ],
        '#fff3ef',
        s * 0.047,
      )
    ctx.restore()
    if (state === 'warning') {
      sprite('spark', x, focus - s * 0.36, s * 0.36, s * 0.36, 0.5, 0, 0.94)
    }
  }

  function patrol(x: number, y: number, w: number, h: number, s: number, angle: number) {
    const span = Math.max(w * 1.31, s * 0.51)
    const tall = Math.max(h, s * 0.59)
    contactShadow(x, y + s * 0.02, s * 0.37, 0.49)
    glimmer(x, y - tall * 0.4, s * 0.65, '#ffc683', 0.35)
    sprite('patrolRobot', x, y, span, tall, 1, angle)
  }

  function deck(x: number, y: number, w: number, s: number, destination: boolean) {
    const c = ctx.createLinearGradient(0, y, 0, y + s * 0.39)
    c.addColorStop(0, '#e9ba8e')
    c.addColorStop(0.58, '#a76357')
    c.addColorStop(1, '#6d4358')
    ctx.beginPath()
    ctx.roundRect(x - w * 0.5, y, w, s * 0.39, s * 0.16)
    ctx.strokeStyle = '#5d4059'
    ctx.lineWidth = s * 0.035
    ctx.fillStyle = c
    ctx.fill()
    ctx.stroke()
    thread(
      [
        [x - w * 0.34, y + s * 0.055],
        [x + w * 0.34, y + s * 0.055],
      ],
      '#ffedcc',
      s * 0.042,
    )
    for (const i of [-1, 0, 1]) {
      oval(
        x + i * w * 0.24,
        y + s * 0.197,
        s * 0.062,
        s * 0.052,
        destination ? '#99dfcd' : '#ffc776',
      )
    }
  }

  function station(x: number, y: number, s: number, arrival: boolean) {
    contactShadow(x, y + 1, s * 0.7)
    glimmer(x, y - s * 0.44, s, arrival ? '#91ddd2' : '#ffca8e', 0.45)
    deck(x, y, s * 1.62, s * 0.58, arrival)
    for (const direction of [-1, 1]) {
      const px = x + direction * s * 0.55
      sprite('laserPost', px, y + s * 0.04, s * 0.4, s * 0.69, 1, 0, 0.9)
    }
  }

  function carriage(x: number, feet: number, s: number, progress: number, reduced: boolean) {
    const t = reduced ? 0.5 : progress
    const shield = Math.sin(Math.PI * t)
    const y = feet + s * 0.015
    glimmer(x, y, s * 1.52, '#ffda9b', 0.42 * shield)
    for (const direction of [-1, 1]) {
      const px = x + direction * s * 0.65
      thread(
        [
          [px, y - s * 1.4],
          [px, y + s * 0.16],
        ],
        '#704e66a6',
        s * 0.065,
      )
      oval(px, y - s * 1.31, s * 0.097, s * 0.086, '#eaab78')
    }
    deck(x, y, s * 1.65, s, false)
  }

  function gear(x: number, y: number, r: number, angle: number, shell: string, rim: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.beginPath()
    for (let i = 0; i <= 40; i++) {
      const rot = (i * Math.PI * 2) / 40
      const radius = r * (i % 4 === 0 || i % 4 === 3 ? 0.77 : 1)
      ctx.lineTo(Math.cos(rot) * radius, Math.sin(rot) * radius)
    }
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.fillStyle = shell
    ctx.strokeStyle = '#754d635e'
    ctx.lineWidth = r * 0.045
    ctx.fill()
    ctx.stroke()
    oval(0, 0, r * 0.6, r * 0.6, rim)
    oval(0, 0, r * 0.33, r * 0.33, shell)
    oval(-r * 0.1, -r * 0.1, r * 0.071, r * 0.071, '#fff0c4')
    ctx.restore()
  }

  function reveal(
    kind: SecretKind,
    x: number,
    y: number,
    h: number,
    age: number,
    reduced: boolean,
  ) {
    const fade = smooth(age / 0.34) * smooth((3.05 - age) / 0.5)
    const wave = reduced ? 0 : Math.sin(age * 4) * 0.09
    ctx.save()
    ctx.globalAlpha *= fade
    glimmer(x, y, h * 1.86, '#ffcb80', 0.63)
    if (kind === 'factoryBot') {
      sprite('bigRobot', x, y + h * 0.35, h * 1.69, h * 1.92, 0.55, wave)
      sprite('spark', x + h * 0.87, y - h * 0.22, h * 0.34, h * 0.34, 0.5, wave)
    } else {
      for (let i = 0; i < 5; i++)
        gear(
          x + h * 0.52 * (i - 2),
          y + h * (i % 2 ? 0.23 : -0.08),
          h * (0.25 + (i % 3) * 0.1),
          i + (reduced ? 0 : age * (i % 2 ? -1 : 1)),
          '#c78e74',
          '#f8dca7',
        )
    }
    ctx.restore()
  }

  function finale(x: number, y: number, s: number, awake: number, age: number, reduced: boolean) {
    const pulse = reduced ? 0.5 : 0.5 + Math.sin(age * 4) * 0.5
    const feet = y - s * (awake * 0.044 + awake * pulse * 0.03)
    const lightY = feet - s * 0.46
    glimmer(x, lightY, s * 1.11, '#ffcb88', awake * 0.91)
    contactShadow(x, y + s * 0.012, s * 0.42, 0.61)
    sprite('bigRobot', x, feet, s, s, 1, awake * (pulse - 0.5) * 0.046)
    glimmer(x, lightY, s * 0.145, '#ffd37d', awake * 0.87)
    for (let i = 0; awake > 0 && i < 13; i++) {
      const t = reduced ? 0.62 : (age * 0.39 + i * 0.169) % 1
      const opacity = awake * clamp(Math.sin(Math.PI * t))
      const px = x + (i - 6) * s * 0.107 + t * s * 0.07 * Math.cos(i * 2)
      const py = feet - s * (0.16 + (i % 5) * 0.091 + t * 0.63)
      sprite(
        'spark',
        px,
        py,
        s * (0.044 + (i % 3) * 0.018),
        s * (0.044 + (i % 3) * 0.018),
        0.5,
        t,
        opacity,
      )
    }
  }

  function air(w: number, h: number, time: number, position: number) {
    for (let i = 0; i < 12; i++) {
      const x = w * ((((i * 0.619 - position * 0.031) % 1) + 1) % 1)
      const t = (time * 0.103 + i * 0.173) % 1
      const y = h * (0.2 + (1 - t) * 0.67)
      const opacity = Math.sin(t * Math.PI) * 0.45
      if (i % 3 === 0) sprite('spark', x, y, h * 0.023, h * 0.023, 0.5, t, opacity)
      else oval(x, y, h * 0.0027, h * 0.0031, '#fff1bf60')
    }
  }

  return { beam, patrol, carriage, station, gear, reveal, finale, air }
}

export const factoryWake = (phaseAge: number, delivered: number, reduced: boolean) =>
  mix(0.7, 1, clamp(delivered / 6)) * (reduced ? 1 : smooth(phaseAge / 1.08))
