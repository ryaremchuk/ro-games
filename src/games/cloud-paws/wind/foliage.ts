import { type Loom, cream, gold } from './felt'

const { sin, cos, PI } = Math
const petal = [
  '#f67566',
  '#ffcc44',
  '#fff6d8',
  '#ef7397',
  '#b187f4',
  '#f7edd5',
  '#ff9065',
  '#fff2bf',
]
const grass = ['#5daf7a', '#a8c768', '#76ab58', '#399677', '#b3ce67', '#6aa85c']
const moss = ['#328182', '#4e6a94', '#73ad9c', '#2e6380', '#6d6faa', '#6eb0bb']
const hash = (i: number) => Math.abs(sin(674.34 * i + 23.12) * 3981.21) % 1
export function flower(l: Loom, x: number, y: number, z: number, k: number, t: number, i: number) {
  const u = x + k * sin(t * 1.9 + i) * 0.59
  const h = y + k * 2.71
  l.cord('#538b42', 0.017, x, y - 0.11, z, u, h, z)
  for (const side of [-1, 1]) {
    l.shape(
      'leaf',
      side > 0 ? '#7bb645' : '#479453',
      x,
      y + 0.78 * k,
      z,
      k * 0.51,
      k * 1.58,
      k * 0.74,
      side * (0.83 + 0.14 * cos(t + i)),
      side * 0.31,
      0.07,
    )
  }
  const petals = i % 3 === 0 ? 8 : 5
  for (let j = 0; j < petals; j++) {
    const a = (j * PI * 2) / petals + i + 0.117 * sin(t * 2.2 + i)
    const radius = k * (0.6 + 0.055 * sin(j * 23))
    l.shape(
      'bud',
      petal[Math.abs(i) % petal.length],
      u + radius * cos(a),
      h + radius * sin(a),
      z - 0.024 * sin(a),
      k * 0.565,
      k * (petals === 8 ? 0.29 : 0.48),
      k * 0.253,
      a,
      0,
      -0.29,
    )
  }
  l.shape('bud', '#bc662a', u, h, z + k * 0.186, 0.415 * k, 0.39 * k, 0.244 * k)
  l.shape(
    'bud',
    i % 8 === 1 ? '#753824' : gold,
    u,
    h + 0.047 * k,
    z + k * 0.266,
    0.37 * k,
    0.338 * k,
    0.259 * k,
  )
  l.shape('bud', cream, u - 0.105 * k, h + 0.146 * k, z + 0.481 * k, 0.081 * k)
}
export function verge(
  l: Loom,
  x: number,
  y: number,
  z: number,
  side: number,
  t: number,
  night: boolean,
) {
  if (!l.inView(x + side * 2.88, y + 0.35, z, 1.65)) return
  const g = -z * 2 + side * 0.5,
    tones = night ? moss : grass
  const q = hash(g)
  const h = 0.26 + 0.18 * sin(g * 1.41) + q * 0.2
  const base = x + side * (2.98 + 0.24 * sin(g * 0.96))
  l.shape(
    'egg',
    tones[Math.floor(q * 6)],
    base,
    y - 0.224,
    z,
    0.712 + 0.31 * q,
    h + 0.24,
    0.973,
    0.113 * sin(g),
  )
  for (let n = 0; n < 9; n++) {
    const s = hash(g * 19 + n)
    const u = x + side * (2.29 + s * 0.98)
    const a = z + hash(g * 17 + n) - 0.5
    const size = 0.18 + 0.52 * hash(g * 37 + n)
    l.shape(
      'leaf',
      tones[(3 * n + Math.floor(s * 6)) % 6],
      u,
      y - 0.045,
      a,
      size * (0.14 + s * 0.32),
      size * (s + 0.61),
      size * 0.78,
      (hash(g * 8 + n) - 0.5) * 1.96 + 0.135 * sin(t * 1.94 + z),
      cos(n * 51 + g) * 2.34,
      -0.33,
    )
  }
  if (q > 0.17)
    flower(l, base - 0.18 * side, y + h * 0.71, z, 0.128 + 0.113 * q, t, Math.floor(q * 175))
  if (q > 0.66) flower(l, base - 0.21 * side, y + 0.09, z + 0.27, 0.132, t, Math.floor(q * 11))
  if (q < 0.48)
    for (let i = 0; i < 4; i++) {
      const r = hash(g * 23 + i)
      l.shape(
        'bud',
        night ? '#88c8bb' : i % 2 ? '#ead5a0' : '#b98358',
        x + side * (1.976 + 0.151 * r),
        y + 0.02,
        z + 0.6 * r,
        0.046 + 0.041 * r,
        0.036,
        0.066,
        0.38 * r,
      )
    }
}
export function crown(l: Loom, x: number, y: number, z: number, t: number, id: number) {
  if (!l.inView(x, y + 2.6, z, 6.7)) return
  const p = l.shape.bind(l)
  const palette =
    id % 5 === 1
      ? ['#ca4e56', '#ea725c', '#ff9870', '#e86669']
      : ['#408363', '#82b35e', '#9eba63', '#579e6b']
  p('stick', '#784930', x, y + 1, z, 0.31, 3.54, 0.31)
  for (let j = 0; j < 7; j++) {
    const a = j * 2.4 + id
    l.cord(
      '#82472c',
      0.114,
      x + 0.14 * cos(a),
      y + 0.79,
      z + 0.14 * sin(a),
      x + 0.87 * cos(a),
      y + 0.04,
      z + 0.87 * sin(a),
    )
    p(
      'bud',
      '#b17a48',
      x + 0.295 * cos(a),
      y + 0.45 + 0.198 * j,
      z + 0.295 * sin(a),
      0.037,
      0.215,
      0.04,
      0.11,
    )
  }
  // Bark knot and little shelf fungi on the sheltered side.
  p('ring', '#5c352e', x, y + 1.2, z + 0.298, 0.124, 0.183, 0.21)
  for (let j = 0; j < 3; j++) {
    const s = j % 2 ? -1 : 1
    p(
      'bud',
      '#faaf52',
      x + 0.254 * s,
      y + 0.51 + 0.206 * j,
      z + 0.199,
      0.204,
      0.079,
      0.176,
      -s * 0.18,
    )
    p('bud', cream, x + 0.254 * s, y + 0.48 + 0.206 * j, z + 0.199, 0.19, 0.063, 0.165, -s * 0.18)
  }
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4
    const r = 1.49 + 0.22 * sin(j * 5 + id),
      v = x + cos(a) * r,
      w = z + sin(a) * r,
      h = y + 2.1 + hash(id + j) * 1.45
    l.cord('#95613a', 0.145, x, y + 1, z, v, h, w)
    p('egg', palette[(j + id) % 4], v, h, w, 1.11, 1.26, 1.09, 0.237 * sin(t * 0.57 + id))
    for (let n = 0; n < 7; n++) {
      const angle = 2.4 * n + id
      const tipX = v + 0.79 * cos(angle),
        tipY = h + 0.84 * sin(angle)
      p('bud', palette[(j + n + id) % 4], tipX, tipY, w + 0.38, 0.435, 0.471, 0.48, angle)
      for (const s of [-1, 1])
        p(
          'leaf',
          palette[(j + n + 1) % 4],
          tipX,
          tipY,
          w + 0.68,
          0.17,
          0.63,
          0.41,
          angle - PI / 2 + s * 0.44 + 0.124 * sin(t * 2 + n),
          s * 0.45,
        )
    }
    if (w > z - 0.42) {
      for (let k = 0; k < 8; k++) {
        const b = k * 2.4 + id,
          m = v + 0.91 * cos(b),
          n = h + sin(b)
        p(
          'leaf',
          palette[(k + 1) % 4],
          m,
          n,
          w + 0.51,
          0.209,
          0.611,
          0.61,
          b + 0.116 * sin(t * 2 + k),
          b * 0.31,
        )
        if (k % 3 === 1) {
          p('egg', id % 5 === 1 ? gold : '#e84c38', m, n - 0.12, w + 0.522, 0.188, 0.199, 0.189)
          p('leaf', '#52913a', m, n, w + 0.54, 0.084, 0.24, 0.167, -0.87)
          p('bud', cream, m - 0.07, n - 0.047, w + 0.68, 0.029)
        }
      }
    }
  }
  p('egg', palette[1], x, y + 3.82, z, 1.72, 1.45, 1.71)
  for (let j = 0; j < 24; j++) {
    const a = 2.4 * j,
      b = 1 - j / 24,
      r = 1.53 * Math.sqrt(1 - b * b)
    const u = x + r * cos(a),
      v = y + 3.82 + 1.37 * b,
      w = z + r * sin(a)
    p('bud', palette[(j + id) % 4], u, v, w, 0.54, 0.41, 0.54)
    p(
      'leaf',
      palette[(j + id + 1) % 4],
      u,
      v + 0.18,
      w,
      0.24,
      0.74,
      0.54,
      0.69 + 0.2 * sin(j + t),
      -a,
    )
  }
}
