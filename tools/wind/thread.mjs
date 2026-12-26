// Three seamless channels: tangled wool, linen warp/weft, pressed felt variation.
import sharp from 'sharp'
const N = 1024,
  mask = N - 1
let seed = 27475
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const fiber = new Float32Array(N * N),
  pile = new Float32Array(N * N)
for (let n = 0; n < 174000; n++) {
  const x = rand() * N,
    y = rand() * N,
    t = rand() * 6.283
  const length = 6 + rand() * 53,
    k = (rand() - 0.5) * 3,
    h = (rand() - 0.5) * 1.62
  for (let j = 0; j < length; j++) {
    const a = t + (k * j) / length
    const u = x + j * Math.cos(a) + N,
      v = y + j * Math.sin(a) + N
    const weight = h * Math.sin((j / length) * 3.14159)
    for (let i = 0; i < 4; i++) {
      const dx = i & 1,
        dy = i >> 1
      fiber[((Math.floor(v) + dy) & mask) * N + ((Math.floor(u) + dx) & mask)] +=
        weight * (dx ? u % 1 : 1 - (u % 1)) * (dy ? v % 1 : 1 - (v % 1))
    }
  }
}
for (let m = 4; m <= 256; m *= 2) {
  const grid = Float32Array.from({ length: m * m }, () => rand() - 0.5)
  const at = (x, y) => grid[(x % m) + (y % m) * m]
  for (let j = 0; j < N * N; j++) {
    const x = ((j % N) * m) / N,
      y = (Math.floor(j / N) * m) / N,
      i = x | 0,
      k = y | 0,
      a = x - i,
      b = y - k
    pile[j] +=
      ((at(i, k) * (1 - a) + at(i + 1, k) * a) * (1 - b) +
        (at(i, k + 1) * (1 - a) + at(i + 1, k + 1) * a) * b) *
      (0.8 + Math.log2(m) * 0.17)
  }
}
const pixels = Buffer.alloc(N * N * 3)
const clip = (x) => Math.max(0, Math.min(255, x))
for (let j = 0; j < N * N; j++) {
  const u = j % N,
    v = j >> 10
  const x = u / 16 + pile[j] * 0.059,
    y = v / 16 + pile[(j + 98 * 1024) & (N * N - 1)] * 0.071
  const a = Math.cos(x * 6.283185),
    b = Math.cos(y * 6.283185)
  const check = Math.cos(Math.PI * x) * Math.cos(Math.PI * y)
  const c = fiber[j]
  pixels[j * 3] = clip(128 + pile[j] * 27 + c * 43)
  pixels[j * 3 + 1] = clip(
    119 + 41 * (a + b) + check * 27 + Math.abs(a - b) * 23 + pile[j] * 9 + c * 16,
  )
  pixels[j * 3 + 2] = clip(128 + pile[j] * 44 + fiber[(j + 94) & (N * N - 1)] * 9)
}
await sharp(pixels, { raw: { width: N, height: N, channels: 3 } })
  .webp({ quality: 94, smartSubsample: true })
  .toFile('src/games/cloud-paws/wind/thread.webp')
