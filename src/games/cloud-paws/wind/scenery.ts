import { verge, crown, flower } from './foliage'
import * as T from 'three'
import { Journey, checks, ease, holes, holeSize, hubs, length, pads, rings } from './journey'
import type { Route } from './journey'
import { Loom, coral, cream, gold, plum, teal, wood } from './felt'

const { sin, cos, PI } = Math
export function bend(route: Route, d: number) {
  if (route === 'balloon') return 6 * sin(d * 0.033) - 2.4 * sin(d * 0.069)
  const a = route === 'whale' ? 7 : route === 'river' ? 4 : 2.6
  return a * (sin(d * 0.055) + 0.43 * sin(d * 0.102))
}
export function tangent(route: Route, d: number) {
  return bend(route, d + 0.5) - bend(route, d - 0.5)
}
export function hill(route: Route, d: number) {
  if (route === 'whale') return 3 * sin(d * 0.072) + 2 * sin(d * 0.133)
  if (route === 'balloon') return 6 * sin(d * 0.041) + 9 * ease(d / 60)
  if (route === 'river') return 0.34 * sin(0.146 * d)
  const level = (s: number) => 0.85 * sin(0.081 * s) + 0.43 * cos(0.136 * s)
  if (route === 'garden') {
    for (const gate of hubs) {
      const weight = ease((13 - Math.abs(d - gate - 3)) / 7)
      if (weight) return level(d) * (1 - weight) + level(gate + 3) * weight
    }
  }
  return level(d)
}
// Keep every prop until its trailing edge is behind even the pulled-back portrait camera.
export const rear = (game: Journey) => (game.air ? 26 : 16)
export function road(route: Route, material: T.Material) {
  const geom = new T.BufferGeometry()
  const vs: number[] = [],
    cs: number[] = [],
    idx: number[] = []
  const path = route === 'garden' ? '#edb983' : route === 'river' ? '#257b96' : '#78619c'
  const edge = route === 'garden' ? '#a9c85a' : route === 'river' ? '#50b8c1' : '#488d97'
  const gaps = holes(route)
  for (let d = -8; d < length(route) + (route === 'river' ? 3 : 8); d += 0.5) {
    if (gaps.some((g) => Math.abs(g - d - 0.25) < holeSize(route, g))) continue
    const w = route === 'river' ? 3.7 : 2.34
    const strips: [number, number, number, number, string][] = [
      [-w, w, 0, 0, path],
      [-w - 0.19, -w, 0.025, 0.025, edge],
      [w, w + 0.19, 0.025, 0.025, edge],
      [-w - 0.19, -w - 0.19, -0.63, 0.025, wood],
      [w + 0.19, w + 0.19, 0.025, -0.63, wood],
      [-w - 0.19, w + 0.19, -0.63, -0.63, wood],
    ]
    for (const [l, r, h, k, c] of strips) {
      const j = vs.length / 3
      const color = new T.Color(c)
      for (const v of [d, d + 0.5]) {
        vs.push(
          bend(route, v) + l,
          hill(route, v) + h,
          -v,
          bend(route, v) + r,
          hill(route, v) + k,
          -v,
        )
        cs.push(color.r, color.g, color.b, color.r, color.g, color.b)
      }
      idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(cs, 3))
  geom.setIndex(idx)
  geom.computeVertexNormals()
  const m = new T.Mesh(geom, material)
  m.receiveShadow = true
  return m
}
const foliage = ['#9fc664', '#66b675', '#c0d679', '#65b18b']
const lilac = ['#7d71ce', '#4aa4ac', '#be68bd', '#7997cd']
const warm = '#ffde82'
function windmill(l: Loom, x: number, y: number, z: number, k: number, t: number) {
  const p = l.shape.bind(l)
  const shingle = ['#b42e42', '#da4041', '#ef6248']
  const a0 = t * 0.56 + z
  p('stick', '#f3d39f', x, y + 1.36 * k, z, 1.043 * k, 3.24 * k, 1.043 * k)
  for (let i = 0; i < 3; i++) {
    const r = 1.356 - i * 0.297
    p('cone', shingle[i], x, y + (3.55 + 0.36 * i) * k, z, r * k, (1.28 - i * 0.176) * k, r * k)
    for (let j = 0; j < 14; j++) {
      const a = ((j + i * 0.5) * PI) / 7
      p(
        'bud',
        shingle[i],
        x + k * r * 0.84 * sin(a),
        y + (2.979 + 0.446 * i) * k,
        z + k * r * 0.84 * cos(a),
        k * r * 0.22,
        0.14 * k,
        k * r * 0.189,
        0,
        a,
      )
    }
  }
  p('egg', gold, x, y + 4.77 * k, z, 0.142 * k)
  p('stick', wood, x, y + 0.08 * k, z, 1.11 * k, 0.48 * k, 1.11 * k)
  for (const i of [1, 2])
    p(
      'stick',
      i === 1 ? '#b3764a' : '#763e32',
      x,
      y + (i === 1 ? 0.38 : 2.73) * k,
      z,
      k * 1.079,
      0.113 * k,
      1.079 * k,
    )
  for (const side of [-1, 1]) {
    const u = x + side * 0.822 * k
    p('box', wood, u, y + 1.04 * k, z + 0.646 * k, 0.434 * k, 0.708 * k, 0.141 * k, 0, side * 0.86)
    p('box', warm, u, y + 1.04 * k, z + 0.736 * k, 0.328 * k, 0.538 * k, 0.137 * k, 0, side * 0.86)
    p('box', wood, u, y + 1.04 * k, z + 0.818 * k, 0.482 * k, 0.067 * k, 0.061 * k, 0, side * 0.86)
    p('egg', teal, u, y + 0.676 * k, z + 0.763 * k, 0.358 * k, 0.128 * k, 0.225 * k)
    for (let j = 0; j < 5; j++)
      p(
        'bud',
        j % 2 ? '#f69d84' : cream,
        u + 0.102 * k * (j - 2),
        y + 0.831 * k,
        z + 0.889 * k,
        0.08 * k,
      )
  }
  const f = z + k * 1.051
  p('egg', wood, x, y + 0.681 * k, f, 0.419 * k, 0.643 * k, 0.125 * k)
  p('box', wood, x, y + 0.31 * k, f, 0.832 * k, 0.656 * k, 0.18 * k)
  for (let j = -2; j <= 2; j++)
    p(
      'box',
      j % 2 ? '#238680' : '#389b92',
      x + j * 0.143 * k,
      y + 0.528 * k,
      f + 0.131 * k,
      0.137 * k,
      (j === 0 ? 1.196 : 1.186 - 0.089 * j * j) * k,
      0.093 * k,
    )
  p('egg', gold, x + 0.216 * k, y + 0.519 * k, f + 0.199 * k, 0.073 * k)
  p('glow', warm, x, y + 1.93 * k, f, 0.286 * k, 0.286 * k, 0.082 * k)
  p('ring', wood, x, y + 1.93 * k, f + 0.079 * k, 0.305 * k)
  for (let j = 0; j < 2; j++)
    p('box', wood, x, y + 1.93 * k, f + 0.095 * k, 0.054 * k, 0.634 * k, 0.061 * k, (j * PI) / 2)
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2 + a0
    const u = cos(a) * k,
      v = sin(a) * k
    p(
      'egg',
      j % 2 ? cream : teal,
      x + u * 1.49,
      y + 3.1 * k + v * 1.49,
      z + 1.419 * k,
      1.13 * k,
      0.326 * k,
      0.108 * k,
      a,
    )
    p(
      'box',
      '#ac5b37',
      x + u * 0.456,
      y + 3.1 * k + v * 0.456,
      z + 1.415 * k,
      0.92 * k,
      0.135 * k,
      0.106 * k,
      a,
    )
    for (let n = 0; n < 8; n++) {
      const h = 0.59 + 0.25 * n
      for (const side of [-1, 1]) {
        const off = side * 0.226 * sin(((n + 1) * PI) / 9) ** 0.51
        p(
          'box',
          j % 2 ? '#e19a58' : cream,
          x + u * h - v * off,
          y + 3.1 * k + v * h + u * off,
          z + 1.5 * k,
          0.15 * k,
          0.023 * k,
          0.036 * k,
          a,
        )
      }
    }
  }
  p('egg', gold, x, y + 3.1 * k, z + 1.56 * k, 0.308 * k, 0.308 * k, 0.144 * k)
  for (const i of [-1, 1]) p('bud', wood, x + i * 0.095 * k, y + 3.1 * k, z + 1.693 * k, 0.055 * k)
}
function mushroom(l: Loom, x: number, y: number, z: number, k: number, t: number, c: string) {
  if (!l.inView(x, y + k, z, 2 * k + 2)) return
  const cap = y + k * (1.66 + sin(t * 2 + x) * 0.059)
  l.shape('egg', '#e6cbcd', x, y + k * 0.74, z, k * 0.29, k, k * 0.3)
  l.shape('egg', c, x, cap, z, k * 1.12, k * 0.62, k * 1.12)
  l.shape('glow', '#ffd6ab', x, cap - 0.28 * k, z, k * 0.989, k * 0.128, k * 0.989)
  if (!l.inView(x, cap, z, k * 1.5)) return
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    l.shape(
      'bud',
      i % 2 ? '#ffebbf' : '#e3cdec',
      x + k * 0.94 * cos(a),
      cap - 0.284 * k,
      z + k * 0.94 * sin(a),
      0.157 * k,
      0.072 * k,
      0.097 * k,
      0,
      -a,
    )
    if (i % 3 === 0)
      l.shape(
        'glow',
        '#ffe68f',
        x + k * 0.876 * cos(a),
        cap - 0.514 * k,
        z + k * 0.876 * sin(a),
        0.033 * k,
      )
  }
  for (let i = 0; i < 7; i++)
    l.shape(
      'bud',
      cream,
      x + k * 0.77 * cos(i * 0.898),
      cap + 0.43 * k,
      z + k * 0.77 * sin(i * 0.898),
      0.127 * k,
      0.101 * k,
      0.127 * k,
    )
}
function cloud(l: Loom, x: number, y: number, z: number, k: number) {
  for (let i = -2; i <= 2; i++)
    l.shape(
      'egg',
      '#fff7eb',
      x + i * k * 0.84,
      y,
      z,
      k * 1.33,
      k * (1.21 - 0.289 * Math.abs(i)),
      k * 1.19,
    )
}
export function gateway(l: Loom, g: number, game: Journey) {
  const h = hubs[g],
    t = game.time,
    p = l.shape.bind(l)
  const x = bend('garden', h + 3),
    y = hill('garden', h + 3),
    z = -h - 3
  p('egg', '#8abd59', x, y - 0.83, z, 8.58, 0.839, 7.39)
  p('egg', '#dfae6e', x, y - 0.13, z, 3.78, 0.24, 4.8)
  for (let j = 0; j < 16; j++) {
    const a = (2 * PI * j) / 16
    if (Math.abs(sin(a)) > 0.82) continue
    p('bud', '#b28042', x + 2.79 * cos(a), y + 0.066, z + 3.28 * sin(a), 0.091, 0.039, 0.123)
  }
  for (const i of [-1, 1]) {
    const done = game.done & (1 << (g * 2 + (i > 0 ? 1 : 0)))
    const c = done ? '#8fbc58' : i < 0 ? teal : coral
    const a = x + i * 5.06
    for (let j = 0; j < 14; j++) {
      const q = j * 0.431
      p(
        'egg',
        foliage[j % 4],
        x + i * (3.52 + 0.59 * sin(j)),
        y - 0.33,
        z + 2.54 + q * 0.65,
        0.995,
        0.54,
        0.837,
      )
      flower(l, x + i * (2.86 + 0.49 * sin(j)), y + 0.15, z + 2.56 + q * 0.62, 0.174, t, j + 3)
      p(
        'egg',
        foliage[(j + 1) % 4],
        x + i * (5.77 + 0.56 * cos(j)),
        y - 0.37,
        z + 1.22 + q * 0.67,
        0.814,
        0.527,
        0.829,
      )
      flower(l, x + i * (5.72 + 0.49 * cos(j)), y + 0.12, z + 1.22 + q * 0.62, 0.206, t, j)
    }
    p('box', c, x + i * 3.26, y + 0.045, z - 0.26, 5.16, 0.178, 2.73, 0, i * 0.59)
    for (let j = 0; j < 11; j++) {
      const f = j * 0.386 + 0.72
      for (const s of [-1, 1])
        p(
          'box',
          cream,
          x + i * (f + 0.62 * s),
          y + 0.156,
          z + 1.93 - 0.67 * f + s * 0.924,
          0.236,
          0.023,
          0.045,
          0,
          i * 0.59,
        )
      if (j > 3)
        p(
          'glow',
          done ? '#d6ffa4' : warm,
          x + i * f,
          y + 0.35 + 0.14 * sin(t * 4 - j * 0.83),
          z + 1.79 - 0.67 * f,
          0.079,
        )
    }
    if (g === 1) {
      if (i < 0) mushroom(l, a, y, -h - 5, 1.41, t, '#b267e1')
      else {
        p('egg', '#398dbd', a, y + 0.15, -h - 5, 1.96, 0.245, 2.28)
        for (let j = 0; j < 3; j++)
          p('ring', '#78fff1', a, y + 0.96, -h - 5 - j * 0.352, 1.44 - j * 0.15, 1.88 - j * 0.18, 1)
        for (let j = 0; j < 16; j++)
          p(
            'glow',
            '#b0ffff',
            a + sin(j) * 1.76,
            y + 0.36 + ((t + j * 0.4) % 1.9),
            -h - 5 + cos(j),
            0.067,
          )
      }
    }
    if (Math.abs(h - game.distance) < 28) {
      const tone = done ? '#82fa86' : i < 0 ? '#6affff' : '#ffc356'
      const pulse = 0.5 + 0.5 * sin(t * 3)
      for (let n = 0; n < 3; n++) {
        const f = 1.63 + n * 1.16
        const u = x + i * f,
          v = z + 1.93 - 0.67 * f
        const k = 0.62 + 0.12 * sin(t * 4 - n * 1.32)
        p('light', tone, u, y + 0.182, v, 1.19, 1.11, 1, 0, 0, -PI / 2)
        p(
          'arrow',
          i < 0 ? '#166c80' : '#ad372d',
          u,
          y + 0.189,
          v,
          k * 1.28,
          k * 1.3,
          0.4,
          0,
          -i * 0.98,
          -PI / 2,
        )
        p('arrow', cream, u, y + 0.193, v, k, k, 0.42, 0, -i * 0.98, -PI / 2)
      }
      p('light', tone, a, y + 0.22, z - 2, 2.4 + pulse * 0.4, 2.6, 1, 0, 0, -PI / 2)
      for (let j = 0; j < 16; j++) {
        const w = (t * 0.45 + j * 0.149) % 1
        p(
          'glow',
          tone,
          a + 1.8 * cos(j * 2.4),
          y + 0.19 + 2.67 * w,
          z - 2 + 1.34 * sin(j * 2.4),
          0.058 * sin(w * PI),
        )
      }
    }
    if (done) {
      p('egg', '#5aaf49', a, y + 1.22, -h - 2, 0.62, 0.62, 0.18)
      p('stick', wood, a, y + 0.46, -h - 2, 0.071, 1.07, 0.071)
      p('ring', gold, a, y + 1.22, -h - 1.93, 0.601)
      p('check', cream, a, y + 1.22, -h - 1.81, 0.806)
    }
  }
  for (let n = 0; n < 3; n++) {
    const k = 0.66 + 0.12 * sin(t * 4 - n * 1.36)
    p('light', '#ffd765', x, y + 0.191, z - n * 1.31, 1.06, 1.35, 1, 0, 0, -PI / 2)
    p('arrow', '#b06426', x, y + 0.198, z - n * 1.31, k * 1.26, k * 1.26, 0.46, 0, 0, -PI / 2)
    p('arrow', cream, x, y + 0.22, z - n * 1.31, k, k, 0.47, 0, 0, -PI / 2)
  }
  p(
    'egg',
    '#86b555',
    bend('garden', h + 21) + 4,
    hill('garden', h + 21) - 1.98,
    -h - 21,
    3.64,
    1.94,
    3.72,
  )
  windmill(l, bend('garden', h + 21) + 4, hill('garden', h + 21) - 0.29, -h - 21, 1.6, t)
}
export function landscape(l: Loom, game: Journey) {
  const { route, time: t, distance: d, air } = game,
    p = l.shape.bind(l)
  const night = route === 'river' || route === 'forest'
  const river = route === 'river'
  const colors = night ? lilac : foliage
  const k = Math.floor(d)
  const from = k - rear(game) - 8
  const end = length(route)
  for (let j = Math.floor(from / 8); j <= (k + 91) / 8; j++) {
    const v = j * 8
    const x = bend(route, v),
      y = hill(route, v)
    const close = v < d + 38
    const fork = route === 'garden' && hubs.some((h) => Math.abs(h + 3 - v) < 10)
    for (const i of [-1, 1]) {
      const n = Math.abs(j * 13 + i * 2)
      const cx = x + i * (13 + 5 * sin(j * 3.9 + i)),
        cy = y + sin(n) * 4 - 2
      if (!night) {
        cloud(
          l,
          cx + i * (air ? 10 : 5) + 1.44 * sin(t * 0.24 + j),
          cy - (air ? 10 : 4),
          -v - 6,
          3.7,
        )
        if (n % 3 === 1 && v < d + 64 && !(air && route === 'balloon')) {
          const px = cx + i * (air ? 19 : 9)
          p('egg', '#ba7350', px, cy - 3, -v, 5, 4.4, 5)
          p('egg', '#9cc354', px, cy, -v, 5.58, 1.86, 5.58)
          if (v < d + 40) windmill(l, px, cy + 1.54, -v, 1.07, t)
          else
            for (const s of [-1, 0, 1])
              p('cone', teal, px + s * 1.69, cy + 2.68, -v, 1.126, 3.6, 1.126)
          for (let r = 0; r < 3; r++)
            p('stick', '#91dce9', px - i * (4 + r * 0.45), cy - 5, -v + 2, 0.55, 11, 0.61)
        }
      } else {
        p('egg', '#463769', x + i * 14, y + 1, -v, 7, 12, 7)
        mushroom(l, x + i * (8 + sin(n) * 2), y - 2, -v, 3.26 + sin(j), t, colors[n % 4])
      }
      if (air || fork || v > end + 1 || v > d + 55) continue
      const bridge = route === 'garden' && (j % 6 === 3 || j % 6 === 4)
      if (!bridge) {
        p('egg', colors[n % 4], x + i * 5.84, y - 1.65, -v, 3.98, 1.98, 5.95)
        if (n % 4 === 0 && !night && v > 0 && i === (j % 3 === 0 ? -1 : 1))
          windmill(l, x + i * 6.35, y, -v, 1.26, t)
        else if (night)
          mushroom(l, x + i * 5.28, y, -v, 1.49 + 0.47 * sin(j), t, colors[(n + 2) % 4])
        else {
          crown(l, x + i * (7.05 + sin(v + i)), y, -v, t, n)
        }
      }
      if (!close) continue
      for (let j2 = 0; j2 < 8; j2++) {
        const at = v + j2,
          q = bend(route, at),
          b = hill(route, at)
        const g = Math.abs(j2 + j * 8 + i)
        if (holes(route).some((a) => Math.abs(a - at) < holeSize(route, a))) continue
        if (bridge || river) {
          const a = q + i * (river ? 3.51 : 2.41)
          if (at > d - rear(game) && at <= end && g % 2 === 0) {
            p('stick', wood, a, b + 0.26, -at, 0.092, 1, 0.092)
            p('glow', warm, a, b + 0.806, -at, 0.151)
            if (!river && !holes(route).some((a) => Math.abs(a - at - 1) < holeSize(route, a) + 1))
              l.cord(
                wood,
                0.048,
                a,
                b + 0.65,
                -at,
                bend(route, at + 2) + i * 2.41,
                hill(route, at + 2) + 0.65,
                -at - 2,
              )
          }
        } else {
          if (at > d - rear(game) && at < end - 1) verge(l, q, b, -at, i, t, night)
        }
      }
    }
  }
  if (!air) {
    for (let j = (k - rear(game)) * 2; j < (k + 42) * 2; j++) {
      const a = j * 0.5
      if (a > end || holes(route).some((h) => Math.abs(h - a) < holeSize(route, h) + 0.12)) continue
      for (const i of [-1, 1]) {
        const x = bend(route, a),
          y = hill(route, a)
        if (route === 'garden' && a > 20 && [3, 4].includes(Math.floor((a + 4) / 8) % 6)) {
          if (j % 2 === 0) p('bud', '#683522', x + i * 1.99, y + 0.019, -a, 0.065, 0.025, 0.065)
        } else if (river)
          p(
            'glow',
            '#76ced0',
            x + i * (2.68 + 0.52 * sin(a)),
            y + 0.042,
            -a + sin(t * 3 + a) * 0.23,
            0.184,
            0.017,
            0.06,
          )
        else
          l.cord(
            cream,
            0.026,
            x + i * 2.16,
            y + 0.024,
            -a,
            bend(route, a + 0.28) + i * 2.16,
            hill(route, a + 0.28) + 0.024,
            -a - 0.28,
          )
      }
    }
    for (const a of holes(route))
      if (Math.abs(a - d) < 31 && a > d - rear(game)) {
        const r = holeSize(route, a)
        if (game.assisted(a)) {
          for (let n = -1; n <= 1; n++)
            cloud(
              l,
              bend(route, a + n * r * 0.7),
              hill(route, a + n * r * 0.7) - 0.77,
              -a - n * r * 0.7,
              0.74,
            )
        }
        // A bound lip on both banks, including the cut face under the surface.
        for (const s of [-1, 1]) {
          const edge = a + s * r,
            x = bend(route, edge),
            y = hill(route, edge)
          p('box', wood, x, y - 0.31, -edge, 5.04, 0.65, 0.08)
          p('box', '#ac4435', x, y + 0.025, -edge - s * 0.166, 4.81, 0.079, 0.354)
          for (let n = -5; n <= 5; n++) {
            p(
              'box',
              cream,
              x + 0.427 * n,
              y + 0.074,
              -edge - s * 0.166,
              0.21,
              0.026,
              0.305,
              0,
              -0.44,
            )
          }
          for (const i of [-1, 1]) {
            p('stick', wood, x + i * 2.32, y + 0.23, -edge, 0.083, 0.75, 0.083)
            p('egg', coral, x + i * 2.32, y + 0.63, -edge, 0.168)
            p('glow', warm, x + i * 2.32, y + 0.67, -edge, 0.178, 0.082, 0.178)
            p('light', gold, x + i * 2.32, y + 0.67, -edge + 0.14, 0.47, 0.47)
          }
        }
        for (let j = 0; j < 9; j++) {
          const v = a + (j / 4 - 1) * (r + 1.02)
          p(
            'glow',
            warm,
            bend(route, v),
            hill(route, v) + 0.36 + (r > 1 ? 3.85 : 1.62) * sin((j * PI) / 8),
            -v,
            0.079,
          )
        }
      }
    for (const a of pads(route))
      if (Math.abs(a - d) < 32) {
        const x = bend(route, a),
          y = hill(route, a)
        p('egg', coral, x, y, -a, 2.31, 0.304, 0.644)
        for (let i = -3; i <= 3; i++)
          p('bud', cream, x + i * 0.563, y + 0.27 - 0.013 * i * i, -a, 0.119, 0.068, 0.113)
      }
    if (route === 'garden')
      hubs.forEach((h, g) => {
        if (h - d < 48 && h - d > -32) gateway(l, g, game)
      })
  } else {
    for (const a of rings)
      if (route === 'whale' && a - d < 56 && a > d - rear(game)) {
        const x = bend(route, a),
          y = hill(route, a) + 0.93
        // The hoop opens into a wave behind the whale, leaving the chase camera clear.
        const radius = 3.28 + 9.6 * ease((d - a + 1) / 8)
        const c = game.collected.has(game.key(a)) ? '#7fffa3' : warm
        p('ring', gold, x, y, -a, radius)
        p('halo', c, x, y, -a, radius * 0.927)
        for (let j = 0; j < 12; j++)
          p(
            'glow',
            c,
            x + cos((j * PI) / 6 + t) * radius,
            y + sin((j * PI) / 6 + t) * radius,
            -a,
            0.157,
          )
      }
  }
  for (const a of [...checks(route), end]) {
    if (a < 1 || a - d > 50 || a < d - rear(game) || (route === 'garden' && hubs.includes(a)))
      continue
    if (river && a === end) continue
    const x = bend(route, a),
      y = hill(route, a),
      r = air ? (route === 'balloon' ? 12 : 8) : river ? 3.5 : 2.35
    for (const i of [-1, 1]) {
      const lift = air ? 0 : 2.1 * ease((d - a + 1) / 4)
      p('stick', wood, x + i * r, y + 1.76 + lift * 0.5, -a, 0.098, 3.77 + lift, 0.098)
      p('egg', gold, x + i * r, y + 3.69 + lift, -a, 0.172)
      p(
        'box',
        a <= game.save ? '#63c864' : coral,
        x + i * (r + 0.55),
        y + 3.13 + lift,
        -a,
        1.09,
        0.686,
        0.089,
        0.05 * sin(t * 3),
        0.228 * cos(t * 3),
      )
      p('bud', cream, x + i * (r + 0.55), y + 3.13 + lift, -a + 0.09, 0.163, 0.163, 0.06)
    }
    if (air)
      for (const side of [-1, 1]) {
        p('egg', teal, x + side * r, y - 0.15, -a, 0.74, 0.23, 0.74)
        p('egg', gold, x + side * r, y - 0.38, -a, 0.44, 0.32, 0.44)
      }
    const raise = 2.1 * ease((d - a + 1) / 4)
    if (!air)
      for (let j = 0; j <= 10; j++) {
        if (j)
          l.cord(
            wood,
            0.026,
            x + (j / 5 - 1.2) * r,
            y + 3.72 + raise - 0.42 * sin(((j - 1) * PI) / 10),
            -a,
            x + (j / 5 - 1) * r,
            y + 3.72 + raise - 0.42 * sin((j * PI) / 10),
            -a,
          )
        const f = j / 10
        p(
          'cone',
          [teal, coral, gold][j % 3],
          x + (2 * f - 1) * r,
          y + 3.55 + raise - 0.42 * sin(f * PI),
          -a,
          0.19,
          0.428,
          0.12,
          PI,
        )
      }
  }
  for (
    let a = Math.max(air ? 32 : 8, Math.ceil((d - rear(game)) / 8) * 8);
    a < Math.min(end, d + 39);
    a += 8
  ) {
    if (game.collected.has(game.key(a))) continue
    const y = hill(route, a) + 0.86 + sin(t * 3 + a) * 0.1
    const x = bend(route, a),
      roll = 0.13 * sin(t * 2 + a)
    const spin = 0.32 * sin(2.6 * t + a)
    p('light', '#ffae38', x, y, -a - 0.15, 0.62, 0.66)
    p('star', '#ea9034', x, y, -a, 0.33, 0.39, 0.28, roll, spin)
    p('star', '#fff1a2', x, y, -a + 0.064, 0.259, 0.31, 0.28, roll, spin)
    p('glow', '#fffde1', x - 0.045, y + 0.058, -a + 0.15, 0.058)
  }
  // Fireflies, monarchs and little neighbours in the verge.
  for (let v = k - rear(game); v < k + 60; v++) {
    const x = bend(route, v) + sin(v * 57) * 6 + sin(t + v) * 0.43
    p(
      'glow',
      night ? '#ffdf73' : '#fff6d9',
      x,
      hill(route, v) + 2.45 + sin(v * 35 + t) * 1.85,
      -v,
      night ? 0.047 : 0.027,
    )
  }
  if (!air)
    for (let j = Math.floor((d - rear(game) - 3) / 7); j < (d + 26) / 7; j++) {
      const a = j * 7 + 3,
        i = j % 2 ? 1 : -1
      if (a < d - rear(game) || a > end - 3) continue
      if (route === 'garden' && hubs.some((h) => Math.abs(a - h) < 9)) continue
      const x = bend(route, a) + i * (2.43 + 0.81 * sin(t + a)),
        y = hill(route, a) + 1.66 + 0.43 * cos(2 * t + j)
      for (const k of [-1, 1]) {
        const s = k * 0.177 * (0.66 + 0.32 * sin(13 * t + j))
        p('bud', plum, x + s, y + 0.083, -a, 0.149, 0.19, 0.051, -k * 0.64)
        p(
          'bud',
          night ? '#a1fffb' : gold,
          x + s,
          y + 0.071,
          -a + 0.032,
          0.115,
          0.147,
          0.049,
          -k * 0.64,
        )
        p('bud', night ? '#9d9aff' : coral, x + s * 0.66, y - 0.104, -a, 0.112, 0.11, 0.043)
        p('bud', cream, x + s * 1.254, y + 0.123, -a + 0.085, 0.036)
        l.cord(plum, 0.009, x, y + 0.052, -a, x + k * 0.079, y + 0.198, -a)
      }
      p('bud', plum, x, y, -a, 0.036, 0.137, 0.037)
    }
  if (d > end - 43) {
    const x = bend(route, end),
      y = hill(route, end)
    if (air || river) {
      // The transport stays in open space. Only the passenger crosses onto the pier.
      p('egg', night ? '#8166ba' : '#9fc755', x, y - 1.87, -end - 10, 8, 1.81, 6.5)
      p('egg', wood, x, y - 3.08, -end - 10, 7.5, 2.3, 6)
      for (let j = 0; j < 14; j++) {
        p(
          'box',
          j % 2 ? '#b66338' : '#ce8249',
          x,
          y - 0.19,
          -end - 3.1 - 0.36 * j,
          4.12,
          0.23,
          0.343,
        )
        for (const s of [-1, 1])
          p('bud', gold, x + 1.85 * s, y - 0.063, -end - 3.1 - 0.36 * j, 0.056, 0.025, 0.056)
      }
      for (const s of [-1, 1]) {
        p('box', wood, x + 1.62 * s, y - 0.37, -end - 5.41, 0.23, 0.28, 5)
        for (let j = 0; j < 3; j++) {
          const z = -end - 3.29 - j * 1.87
          p('stick', wood, x + 2 * s, y - 0.49, z, 0.127, 2.43, 0.127)
          p('glow', warm, x + 2 * s, y + 0.82, z, 0.164)
        }
      }
      windmill(l, x + 1, y - 0.26, -end - 11, 1.38, t * 2)
      return
    }
    p('egg', night ? '#906fc7' : '#b1d34d', x, y - 1.18, -end, 7, 1.18, 7)
    windmill(l, x + 1, y - 0.35, -end - 4.6, 1.38, t * 2)
  }
}
