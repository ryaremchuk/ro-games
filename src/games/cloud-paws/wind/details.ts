import { type Loom, cream, coral, gold, plum, teal, wood } from './felt'
import {
  type Journey,
  cueStart,
  ease,
  hubs,
  garlands,
  critters,
  holes,
  pads,
  targetsInSky,
  length,
} from './journey'
import { bend, hill, rear } from './scenery'

const { sin, cos, PI } = Math
// Crisp thread loops and an embroidered spiral, all batched into the same instance buffers.
export function snail(l: Loom, x: number, y: number, z: number, t: number) {
  const p = l.shape.bind(l)
  p('egg', '#ffd46d', x, y + 0.18, z, 0.49, 0.17, 0.69)
  p('egg', '#ffce57', x, y + 0.38, z + 0.33, 0.324, 0.31, 0.33)
  p('egg', '#cf6b44', x, y + 0.58, z - 0.29, 0.47, 0.48, 0.36)
  for (const i of [-1, 1]) {
    for (let j = 0; j < 26; j++) {
      const a = j * 0.439,
        r = 0.03 + 0.014 * j
      p('bud', cream, x + i * 0.412, y + 0.56 + r * cos(a), z - 0.28 + r * sin(a), 0.044)
    }
    const u = x + i * 0.18 + 0.032 * sin(4 * t)
    l.cord('#fbc053', 0.039, x + i * 0.139, y + 0.48, z + 0.419, u, y + 0.78, z + 0.48)
    p('bud', cream, u, y + 0.78, z + 0.48, 0.111)
    p('bud', plum, u, y + 0.78, z + 0.575, 0.064)
    p('glow', cream, u - 0.018, y + 0.807, z + 0.63, 0.019)
  }
}
export function details(l: Loom, game: Journey) {
  const p = l.shape.bind(l),
    { route: r, distance: d, time: t } = game
  const start = Math.max(0, Math.floor((d - rear(game)) / 6))
  for (let j = start; j * 6 <= Math.min(length(r) - 2, d + 44); j++) {
    const a = j * 6,
      i = j % 2 ? 1 : -1,
      y = hill(r, a),
      x = bend(r, a),
      z = -a
    if (r === 'garden' && hubs.some((h) => Math.abs(a - h) < 10)) continue
    if (
      r === 'garden' &&
      a % 24 === 0 &&
      a < 474 &&
      ![3, 4].includes(Math.floor((a + 4) / 8) % 6)
    ) {
      snail(l, x + i * 2.79, y + 0.27, z + 0.39 * sin(t * 0.5 + j), t)
    }
    if (r === 'river') {
      // Pools of floating lily leaves and diving koi
      const q = x + i * (1.6 + 0.74 * sin(t * 1.65 + j))
      const u = y + 0.063 + Math.max(0, sin(t * 1.62 + j * 13) - 0.62) * 2.76
      const c = j % 2 ? '#ff964a' : '#76d1e3'
      p('egg', c, q, u, z, 0.225, 0.162, 0.428)
      for (const side of [-1, 1]) {
        p(
          'bud',
          c,
          q + side * 0.098 + 0.068 * sin(7 * t),
          u,
          z - 0.418,
          0.111,
          0.12,
          0.195,
          0,
          side * 0.41,
        )
        p('bud', plum, q + side * 0.113, u + 0.082, z + 0.265, 0.046)
        p('bud', cream, q + side * 0.195, u, z - 0.026, 0.084, 0.04, 0.18, 0, side * 0.4)
      }
      for (let h = 0; h < 4; h++) {
        const a = t * 1.76 + h * 1.53
        p('bud', '#8be5ea', q + 0.17 * sin(a), y + 0.04, z - 0.44 - 0.28 * h, 0.085, 0.046, 0.11)
      }
      p('egg', '#359b8a', x - i * 2.57, y + 0.05, z, 0.56, 0.036, 0.45)
      for (let k = 0; k < 6; k++)
        p(
          'bud',
          '#ffa1cb',
          x - i * 2.57 + 0.14 * cos((k * PI) / 3),
          y + 0.165,
          z + 0.14 * sin((k * PI) / 3),
          0.095,
          0.164,
          0.098,
          0.6 * cos((k * PI) / 3),
        )
      p('glow', '#ffdb67', x - i * 2.57, y + 0.23, z, 0.1)
      if (j % 4 === 2) {
        for (const side of [-1, 1]) p('egg', '#467298', x + side * 5, y - 1.61, z, 2, 1.92, 2.18)
        for (let n = 0; n < 11; n++) {
          const a = (PI * n) / 10,
            u = x + 4.69 * cos(a),
            b = y + 5.71 * sin(a)
          p('egg', '#45659b', u, b, z, 1.03, 1, 1.26)
          p('glow', '#78e9ea', u, b, z + 1.19, 0.097)
          if (n > 1 && n < 9) {
            l.cord(wood, 0.027, u, b, z, u, b - 1.49, z)
            p('egg', coral, u, b - 1.39, z, 0.208, 0.3, 0.209)
            p('glow', '#ffe379', u, b - 1.49, z, 0.228, 0.258, 0.221)
          }
        }
      }
    }
    if (r === 'forest') {
      p('egg', '#48628c', x + 4.54 * i, y - 1.31, z + 0.83, 2.23, 1.37, 2.72)
      for (let k = 0; k < 5; k++) {
        const height = 1.1 + 0.41 * cos(j + k * 5)
        const u = x + i * (3.85 + 0.32 * k)
        const c = k % 2 ? '#68ebf7' : '#e887fc'
        p('cone', c, u, y + 0.3, z + k * 0.41, 0.34, height * 2, 0.34, k * 0.14 - 0.25)
        p('glow', '#ffe99f', u, y + height + 0.4, z + k * 0.41, 0.085 + 0.034 * sin(t * 4 + k))
      }
    }
    if (r === 'balloon' && j % 2 === 0) {
      // Lantern ships rising from the sea of clouds
      const h = y + 3.8 * sin(0.53 * t + j),
        u = x + (j % 4 ? -1 : 1) * (22 + sin(j) * 3)
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4
        p(
          'egg',
          k % 2 ? cream : j % 4 ? teal : '#e6764d',
          u + 0.91 * cos(a),
          h,
          z + 0.91 * sin(a),
          0.61,
          1.95,
          0.61,
        )
        l.cord(
          wood,
          0.029,
          u + 0.92 * cos(a),
          h - 0.5,
          z + 0.92 * sin(a),
          u + 0.43 * cos(a),
          h - 2.71,
          z + 0.43 * sin(a),
        )
      }
      p('glow', '#ffec95', u, h - 2.04, z, 0.25)
      p('stick', wood, u, h - 2.94, z, 0.57, 0.53, 0.57)
    }
  }
  if (r === 'balloon') {
    for (const a of targetsInSky(r)) {
      if (a - d > 50 || a - d < -rear(game)) continue
      const x = bend(r, a),
        y = hill(r, a),
        on = game.collected.has(game.key(a))
      for (const i of [-1, 1]) {
        // The burner releases the lanterns into a rising fan. Unlit ones fall away.
        const since = t - (game.ignited.get(a) ?? t)
        const past = on ? since * 4 : Math.max(0, d - a + 1)
        const u = x + i * (2.94 + 0.54 * past),
          h = y + 1.81 + 0.28 * sin(t * 2 + a) + past * (on ? 2.1 : -1.08)
        if (on && since < 1.5) {
          for (let k = 0; k < 22; k++) {
            const q = since / 1.5
            const radius = (1 - (1 - q) ** 3) * (k % 2 ? 1.41 : 2.64)
            const angle = (k * PI) / 11
            p(
              'glow',
              k % 2 ? '#ffffd4' : '#ffb531',
              x + i * 3.3 + cos(angle) * radius,
              y + 2.61 + radius * sin(angle) + q * (3.8 - 2.4 * q),
              -a,
              0.116 * (1 - q),
            )
          }
        }
        if (on && past < 19) {
          p('light', '#ffba41', u, h, -a + 0.32, 2.84, 2.84)
          for (let k = 0; k < 14; k++) {
            const w = (k / 14 + t * 0.91) % 1
            p(
              'glow',
              k % 2 ? '#ffb140' : cream,
              u + sin(k * 11) * (0.11 + w * 0.68),
              h - 1.19 - w * 2.26,
              -a + cos(k) * 0.43,
              0.094 * (1 - w),
            )
          }
        }
        p('egg', on ? '#ffe18a' : coral, u, h, -a, 0.743, 0.997, 0.743)
        for (let j = -1; j <= 1; j++)
          p(
            'stick',
            gold,
            u,
            h + j * 0.708,
            -a,
            j === 0 ? 0.773 : 0.55,
            0.092,
            j === 0 ? 0.773 : 0.55,
          )
        p('glow', on ? '#ffffbc' : '#ffb44a', u, h, -a, 0.766, 0.68, 0.769)
        p('stick', gold, u, h - 1.15, -a, 0.08, 0.47, 0.08)
      }
    }
  }
  for (const a of garlands(r)) {
    if (a - d > 37 || a < d - rear(game)) continue
    const lift = 3.74 * ease((d - a - 0.27) / 2.12)
    const x = bend(r, a),
      y = hill(r, a),
      high = game.assisted(a)
    for (const i of [-1, 1]) {
      p('stick', wood, x + i * 2.33, y + 1.06 + lift * 0.5, -a, 0.076, 2.16 + lift, 0.076)
      p('egg', gold, x + i * 2.33, y + 2.16 + lift, -a, 0.158)
    }
    for (let j = 0; j < 17; j++) {
      const f = j / 16,
        w = x + 4.66 * (f - 0.5),
        h = y + 1.96 + lift - (high ? -0.5 : 0.61) * sin(PI * f)
      p('egg', j % 2 ? coral : cream, w, h, -a, 0.228, 0.134, 0.143)
      p('bud', gold, w, h, -a + 0.145, 0.048)
    }
    if (!high && a > d) {
      p('arrow', '#833843', x, y + 0.8, -a + 0.38, 0.85, 0.85, 0.5, PI)
      p('arrow', cream, x, y + 0.8, -a + 0.435, 0.69, 0.69, 0.5, PI)
    }
  }
  if (game.auto && game.phase === 'move') {
    const targets = [
      ...holes(r).filter((a) => !pads(r).includes(a - 4)),
      ...critters(r),
      ...targetsInSky(r),
    ]
    const next = targets.find(
      (a) =>
        a - d <= cueStart(r) &&
        a - d > 1.24 &&
        !game.assisted(a) &&
        (!game.air || !game.collected.has(game.key(a))),
    )
    if (next !== undefined) {
      const v = next,
        x = bend(r, v) + (r === 'balloon' ? 1.14 : 0),
        y = hill(r, v) + (game.air ? 1.9 : 1.34) + 0.1 * cos(t * 9)
      for (let j = 0; j < 2; j++) {
        const h = y + 0.39 + j * 0.34
        p('arrow', '#905034', x, h, -v, 0.82, 0.78, 0.52)
        p('arrow', cream, x, h, -v + 0.053, 0.698, 0.62, 0.52)
      }
    }
  }
}
