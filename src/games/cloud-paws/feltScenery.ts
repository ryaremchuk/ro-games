import { elevationAt, smooth } from './course'
import type { Track } from './course'
import type { ArtKey, StageArt } from './art'
import type { StageFrame } from './stagecraft'
import { stageDrawing } from './drawing'

const tau = Math.PI * 2

// Tile origins belong to the track. Camera movement can discard complete tiles,
// but must never choose the width or origin of the first or last visible tile.
export function trimLayout(piece: Track, preferred: number) {
  const count = Math.max(1, Math.round((piece.end - piece.start) / preferred))
  return { count, step: (piece.end - piece.start) / count }
}

export function createFeltScenery(ctx: CanvasRenderingContext2D, art: StageArt) {
  const { sprite } = stageDrawing(ctx, art)
  const textures = {
    plum: ctx.createPattern(art.plum, 'repeat'),
    blue: ctx.createPattern(art.blue, 'repeat'),
    fleece: ctx.createPattern(art.fleece, 'repeat'),
  }
  function felt(
    path: Path2D,
    fabric: keyof typeof textures,
    f: StageFrame,
    opacity: number,
    localScale?: number,
  ) {
    const texture = textures[fabric]
    if (!texture) return
    texture.setTransform(
      localScale === undefined
        ? new DOMMatrix().translate(f.xAt(0), f.yAt(0)).scale(f.size / 80)
        : new DOMMatrix().scale(localScale / 80),
    )
    ctx.save()
    ctx.globalAlpha *= opacity
    ctx.fillStyle = texture
    ctx.fill(path)
    ctx.restore()
  }

  // A vertical section through the path. Use the very same smooth interpolation as the feet.
  function profile(piece: Track, f: StageFrame, depth: (t: number) => number, offset = 0) {
    const contour = new Path2D()
    const samples = Math.ceil((piece.end - piece.start) * 24)
    for (let j = 0; j <= samples; j++) {
      const at = piece.start + ((piece.end - piece.start) * j) / samples
      contour.lineTo(f.xAt(at), f.yAt(elevationAt(piece, at)) + offset)
    }
    for (let j = samples; j >= 0; j--) {
      const t = j / samples,
        at = piece.start + (piece.end - piece.start) * t
      contour.lineTo(f.xAt(at), f.yAt(elevationAt(piece, at)) + depth(t))
    }
    contour.closePath()
    return contour
  }

  // Shear short slices along the curve. The source stays in one coordinate
  // system, including at hill crests and when the camera changes direction.
  function ribbon(
    key: ArtKey,
    piece: Track,
    f: StageFrame,
    preferred: number,
    depth: number,
    lift: number,
  ) {
    const image = art[key]
    const { count, step } = trimLayout(piece, preferred)
    for (let j = 0; j < count; j++) {
      const start = piece.start + j * step
      if (!f.visible(start) && !f.visible(start + step) && !f.visible(start + step / 2)) continue
      const width = step * f.metres
      const slices = Math.ceil(step * 16)
      for (let k = 0; k < slices; k++) {
        const a = start + (k * step) / slices,
          b = start + ((k + 1) * step) / slices
        const y = f.yAt(elevationAt(piece, a))
        const dy = f.yAt(elevationAt(piece, b)) - y
        ctx.save()
        ctx.transform(1, (dy * slices) / width, 0, 1, f.xAt(a), y)
        // Half a source texel of overlap covers raster seams between neighbouring slices.
        ctx.drawImage(
          image,
          (image.width * k) / slices,
          0,
          image.width / slices,
          image.height,
          -0.34,
          -depth * lift,
          width / slices + 0.68,
          depth,
        )
        ctx.restore()
      }
    }
  }

  function deck(piece: Track, f: StageFrame) {
    const snow = f.path.theme === 'snow'
    const s = f.size
    const unit = f.metres
    const floating = piece.material === 'cloud'
    const depth = s * (floating ? 0.47 : snow ? 1.08 : 0.91)
    const shell = profile(piece, f, () => depth)
    ctx.save()
    ctx.shadowColor = snow ? '#15386066' : '#28112999'
    ctx.shadowBlur = 0.17 * s
    ctx.shadowOffsetY = 0.12 * s
    ctx.fillStyle = snow ? '#377194' : '#491b3c'
    ctx.fill(shell)
    ctx.restore()
    felt(shell, snow ? 'blue' : 'plum', f, snow ? 0.69 : 0.47)
    ctx.fillStyle = snow ? '#1b558231' : '#3f132c88'
    ctx.fill(profile(piece, f, () => depth, depth * 0.79))
    if (floating) {
      ribbon(
        snow ? 'bypassShelf' : 'safetyNet',
        piece,
        f,
        (s * 1.68) / unit,
        s * (snow ? 0.91 : 1.33),
        0.04,
      )
    } else if (snow) {
      ctx.fillStyle = '#fff1d7'
      ctx.fill(profile(piece, f, () => s * 0.31))
      ribbon('snowCrust', piece, f, (s * 2.59) / unit, s * 0.443, 0.055)
    } else {
      ribbon('stageEdge', piece, f, (s * 1.24) / unit, s * 0.637, 0.075)
    }
  }

  function bridge(piece: Track, reveal: number, f: StageFrame) {
    const x = f.xAt(piece.start),
      w = f.xAt(piece.end) - x
    const h = f.size * 0.4
    const path = profile(piece, f, () => h)
    ctx.save()
    ctx.globalAlpha *= 0.24
    ctx.fillStyle = '#473056'
    ctx.fill(path)
    ctx.restore()
    if (reveal <= 0) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(x - 1, -ctx.canvas.height, w * smooth(reveal) + 2, ctx.canvas.height * 3)
    ctx.clip()
    ctx.fillStyle = '#56223d'
    ctx.fill(path)
    ribbon(
      w > f.size * 7 ? 'shadowWide' : 'shadowBridge',
      piece,
      f,
      Math.min(piece.end - piece.start, (f.size * 4) / f.metres),
      h * 1.14,
      0,
    )
    ctx.restore()
  }

  function dragon(piece: Track, reveal: number, f: StageFrame, time: number, past: boolean) {
    const s = f.size,
      span = piece.end - piece.start
    const x = (t: number) => f.xAt(piece.start + span * t)
    const y = (t: number) => f.yAt(elevationAt(piece, piece.start + span * t))
    const width = span * f.metres
    if (!f.visible(piece.start) && !f.visible(piece.end) && !f.visible(piece.start + span / 2))
      return
    const ribs = Math.round(width / (s * 0.58))
    const depth = (t: number) =>
      s *
      (0.31 +
        1.27 * smooth(t / 0.27) +
        0.12 * Math.sin(t * 9) +
        0.052 * Math.sin(t * ribs * Math.PI) ** 2)
    const belly = profile(piece, f, depth)
    ctx.save()
    ctx.globalAlpha *= 0.23 + 0.77 * smooth(reveal)
    ctx.save()
    // Soft folded fins sit behind the playable contour.
    const fins = Math.max(6, Math.round(width / (s * 0.94)))
    for (let i = 0; i < fins; i++) {
      const t = (i + 0.55) / fins
      if (t > 0.935) break
      const u = x(t),
        v = y(t)
      const r = (width / fins) * 0.48
      const h = depth(t) * (0.32 + 0.048 * Math.sin(i * 2))
      const slope = (y(t + 0.47 / fins) - y(t - 0.47 / fins)) / (2 * r)
      ctx.save()
      ctx.transform(1, slope, 0, 1, u, v)
      const fin = new Path2D()
      fin.moveTo(-r, h * 0.2)
      fin.bezierCurveTo(-r * 0.83, -h * 1.28, r * 0.13, -h * 1.62, r, h * 0.2)
      fin.closePath()
      const edge = ctx.createLinearGradient(0, -h, 0, h * 0.15)
      edge.addColorStop(0, '#d66174')
      edge.addColorStop(0.37, '#9a3a5b')
      edge.addColorStop(1, '#431535')
      ctx.fillStyle = edge
      ctx.fill(fin)
      felt(fin, 'plum', f, 0.31, s)
      ctx.scale(0.79, 0.76)
      ctx.strokeStyle = '#ffdb9c'
      ctx.lineWidth = 0.036 * s
      ctx.lineCap = 'round'
      ctx.setLineDash([s * 0.083, s * 0.085])
      ctx.stroke(fin)
      ctx.restore()
    }
    ctx.shadowColor = '#240f2c88'
    ctx.shadowBlur = 0.19 * s
    ctx.shadowOffsetY = 0.15 * s
    ctx.fillStyle = '#ffda9e'
    ctx.fill(belly)
    ctx.restore()
    felt(belly, 'fleece', f, 0.51)
    for (let j = 1; j < ribs; j++) {
      const t = j / ribs
      ctx.beginPath()
      ctx.moveTo(x(t), y(t) + depth(t))
      ctx.quadraticCurveTo(x(t) - s * 0.086, y(t) + depth(t) * 0.93, x(t), y(t) + depth(t) * 0.78)
      ctx.strokeStyle = '#a7552d66'
      ctx.lineWidth = s * 0.04
      ctx.stroke()
    }
    const skin = profile(piece, f, (t) => depth(t) * 0.83)
    const dye = ctx.createLinearGradient(x(0), 0, x(1), 0)
    dye.addColorStop(0, '#338a8d')
    dye.addColorStop(0.54, '#155666')
    dye.addColorStop(0.85, '#286979')
    dye.addColorStop(1, '#673350')
    ctx.fillStyle = dye
    ctx.fill(skin)
    felt(skin, 'blue', f, 0.24)
    // Quilted scales grow from the tail to the neck. The upper silhouette is
    // always the walkable spine. No theatre floor or bridge is painted over it.
    const count = Math.max(10, Math.round(width / (s * 0.64)))
    ctx.save()
    ctx.clip(skin)
    for (let row = 1; row >= 0; row--) {
      for (let j = 0; j <= count; j++) {
        const t = (j + row * 0.5) / count
        if (t > 1) continue
        const u = x(t),
          v = y(t),
          h = depth(t),
          r = (width / count) * 0.51
        const dy = (y(Math.min(1, t + 0.5 / count)) - y(Math.max(0, t - 0.5 / count))) / (2 * r)
        ctx.save()
        ctx.transform(1, dy, 0, 1, u, v + row * h * 0.29)
        const scale = new Path2D()
        scale.moveTo(-r, -h * 0.2)
        scale.lineTo(-r, h * 0.13)
        scale.bezierCurveTo(-r, h * 0.6, r, h * 0.6, r, h * 0.13)
        scale.lineTo(r, -h * 0.2)
        scale.closePath()
        const gloss = ctx.createLinearGradient(0, 0, 0, h * 0.48)
        gloss.addColorStop(0, row ? '#0c354677' : '#75ded778')
        gloss.addColorStop(0.63, '#40bcb333')
        gloss.addColorStop(1, '#03203880')
        ctx.fillStyle = gloss
        ctx.fill(scale)
        if (j % 3 === 1 && !row) {
          ctx.fillStyle = '#ffe0a1'
          ctx.beginPath()
          ctx.ellipse(0, h * 0.21, r * 0.13, h * 0.049, 0, 0, tau)
          ctx.fill()
        }
        ctx.restore()
      }
    }
    ctx.restore()
    ctx.save()
    ctx.clip(belly)
    ctx.strokeStyle = '#4c314c68'
    ctx.lineWidth = s * 0.036
    ctx.setLineDash([s * 0.085, s * 0.096])
    ctx.stroke(skin)
    ctx.restore()
    // The near wing is pinned to the flank. The running surface never moves with it.
    const beat = f.reduced ? 0 : Math.sin(time * 2.7)
    ctx.save()
    ctx.translate(x(0.715), y(0.715) + depth(0.715) * 0.56)
    ctx.rotate(beat * 0.12)
    ctx.scale(s, s)
    const wing = new Path2D()
    wing.moveTo(0.1, 0.19)
    wing.bezierCurveTo(-0.05, -0.75, -0.94, -1.25, -1.9, -0.79)
    wing.quadraticCurveTo(-1.47, -0.61, -1.61, -0.19)
    wing.quadraticCurveTo(-1.1, -0.39, -1.11, 0.17)
    wing.quadraticCurveTo(-0.75, -0.04, -0.61, 0.43)
    wing.quadraticCurveTo(-0.21, 0.17, 0.1, 0.19)
    wing.closePath()
    ctx.shadowColor = '#1b122781'
    ctx.shadowBlur = 0.095 * s
    ctx.shadowOffsetY = 0.09 * s
    const velvet = ctx.createLinearGradient(0, -1, -0.24, 0.37)
    velvet.addColorStop(0, '#ea8390')
    velvet.addColorStop(0.45, '#a13664')
    velvet.addColorStop(1, '#4e193f')
    ctx.fillStyle = velvet
    ctx.fill(wing)
    ctx.shadowColor = 'transparent'
    felt(wing, 'plum', f, 0.36, 1)
    ctx.strokeStyle = '#ffc26b'
    ctx.lineWidth = 0.048
    ctx.stroke(wing)
    ctx.strokeStyle = '#fdd9aa'
    ctx.lineWidth = 0.032
    ctx.setLineDash([0.064, 0.053])
    for (const [a, b] of [
      [-1.61, -0.19],
      [-1.11, 0.17],
      [-0.61, 0.43],
    ]) {
      ctx.beginPath()
      ctx.moveTo(-0.1, 0.13)
      ctx.quadraticCurveTo(-0.76, -0.84, a, b)
      ctx.stroke()
    }
    ctx.restore()
    sprite('spark', x(0.715), y(0.715) + depth(0.715) * 0.61, s * 0.42, s * 0.42, 0.5)
    const h = Math.min(f.heroHeight * 2.02, s * 3.1)
    const nod = f.reduced || !past ? 0 : Math.sin(time * 3.1) * 0.065
    sprite('dragonHead', x(1), y(1), h * 1.13, h, [0.5, 0.2], nod)
    if (!f.reduced && reveal > 0)
      for (let j = 0; j < 6; j++) {
        const n = (time * 0.56 + j * 0.18) % 1
        const r = s * (0.12 + 0.19 * Math.sin(n * Math.PI))
        sprite(
          'spark',
          x(1) + h * (0.48 + 0.55 * n),
          y(1) + h * (0.35 - 0.33 * n + 0.061 * Math.sin(j * 23)),
          r,
          r,
          0.5,
          n,
          Math.sin(n * Math.PI) * 0.88,
        )
      }
    ctx.restore()
  }

  function atmosphere(
    w: number,
    h: number,
    s: number,
    snow: boolean,
    reduced: boolean,
    time: number,
  ) {
    if (reduced) return
    for (let j = 0; j < (snow ? 46 : 18); j++) {
      const seed = j * 137.52
      const dx = (0.5 + 0.5 * Math.sin(seed * 4.53)) * w
      const dy = (0.5 + 0.5 * Math.cos(seed * 2.85)) * h
      const x = dx + s * 0.31 * Math.sin(time * 0.48 + j)
      const y = snow
        ? ((dy + time * s * (0.11 + (j % 5) * 0.053)) % (h + s)) - s * 0.5
        : dy + Math.cos(time * 0.39 + j) * s * 0.35
      const r = s * (0.05 + 0.02 * (j % 4))
      if (snow) {
        ctx.fillStyle = '#ffffff85'
        ctx.beginPath()
        ctx.arc(x, y, r * 0.35, 0, tau)
        ctx.fill()
      } else sprite('spark', x, y, r, r, 0.5, seed, 0.27 + 0.16 * Math.sin(j + time * 1.7))
    }
  }
  return { deck, dragon, bridge, atmosphere }
}
