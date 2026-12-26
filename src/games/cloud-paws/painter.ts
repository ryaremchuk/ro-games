import type { StageArt } from './art'
import { manualCameraPosition } from './camera'
import { clamp, contains, elevationAt, hazardAt, mix, reverseMotion, smooth } from './course'
import type { RoutePath, Track, TrackConnector } from './course'
import { stageDrawing } from './drawing'
import type { Point } from './drawing'
import { costumeArt, createAvatar } from './avatar'
import { INFLATE_SECONDS } from './run'
import { createFinale } from './finale'
import { forks } from './forks'
import { createOcean, oceanColors } from './ocean'
import { createSeaCreatures } from './seaCreatures'
import { whaleBank, whaleSplash, whaleSurface } from './whaleRide'
import { createFactory, factoryPalette, factoryWake } from './factory'
import type { CloudPawsRun } from './run'
import { createStagecraft } from './stagecraft'
import type { StageFrame } from './stagecraft'

const fabricKeys = ['grass', 'honey', 'blue', 'earth', 'plum', 'fleece'] as const
type Fabric = (typeof fabricKeys)[number]
type PipeConnector = Extract<TrackConnector, { kind: 'pipe' }>
interface View {
  path: RoutePath
  position: number
  camera: number
  anchor: number
  shift: number
}

const anchorFor = (path: RoutePath) => (path.direction === 1 ? 0.22 : 0.78)
const trackThickness = (piece: Track) =>
  piece.material === 'earth' ? 1.54 : piece.material === 'rock' ? 1.04 : 0.72
const flagPoleFoot: Point = [0.13, 0.99]
/** The most an object of these courses stands above the camera, measured over full runs. */
const framedRise: Partial<Record<NonNullable<RoutePath['theme']>, number>> = {
  theatre: 0.9,
  snow: 0.95,
}

export function createPainter(ctx: CanvasRenderingContext2D, run: CloudPawsRun, art: StageArt) {
  const course = run.course
  const drawing = stageDrawing(ctx, art)
  const { sprite, backdrop, thread, contactShadow } = drawing
  const drawHero = createAvatar(ctx, drawing)
  const drawFinale = createFinale(ctx, run, drawing)
  const ocean = createOcean(ctx, drawing)
  const sea = createSeaCreatures(ctx, drawing, art)
  const factory = createFactory(ctx, drawing)
  const stagecraft = createStagecraft(ctx, run, drawing, art)
  const secrets = [course.path, ...course.adventures.map((item) => item.path)].flatMap(
    (path) => path.secrets,
  )
  const fabrics = new Map(fabricKeys.map((key) => [key, ctx.createPattern(art[key], 'repeat')]))
  let width = 0
  let height = 0
  let safeTop = 0
  let metres = 1
  let groundLine = 0.71
  let vertical = 1
  let size = 1
  let heroHeight = 1
  let reduced = false
  let previousGround = false
  let landedAt = -1
  let landingX = 0
  let landingY = 0
  let frameAge = run.age
  let cameraPath = run.path
  let cameraX = run.position
  let manualView = run.mode === 'manual' ? 1 : 0

  let view: View
  const xAt = (at: number) =>
    width * view.anchor + (at - view.position) * metres * view.path.direction
  const yAt = (elevation: number) =>
    height * groundLine + (view.camera - elevation) * vertical + view.shift
  const trackAt = (at: number) => view.path.surface.find((piece) => contains(piece, at))
  const zoneIndexAt = (at: number) =>
    Math.max(
      0,
      view.path.zones.findLastIndex((zone) => zone.at <= at),
    )
  const underwater = () => view.path.theme === 'ocean'
  const inFactory = () => view.path.theme === 'factory'
  /** The two felt stages of levels 6 and 7: lamps and shadows, wool and snowballs. */
  const onStage = () => view.path.theme === 'theatre' || view.path.theme === 'snow'
  function stageFrame(min: number, max: number): StageFrame {
    return {
      path: view.path,
      size,
      metres,
      heroHeight,
      reduced,
      xAt,
      yAt,
      groundAt: (at) => {
        const piece = trackAt(at)
        return yAt(piece ? elevationAt(piece, at) : 0)
      },
      visible: (at) => at >= min && at <= max,
    }
  }
  const waterTime = () => (reduced ? 0 : run.age)
  const cityLight = () =>
    run.phase === 'finish' && view.path === run.path && underwater()
      ? (reduced ? 1 : smooth(run.phaseAge / 1.55)) *
        (0.76 + Math.min(0.24, run.litLanterns.size * 0.039 + run.delivered * 0.026))
      : 0

  function spark(x: number, y: number, radius: number, opacity = 1, angle = 0) {
    sprite('spark', x, y, radius * 2, radius * 2, 0.5, angle, opacity)
  }

  function dust(start: number, x: number, y: number) {
    const t = clamp((run.age - start) / 0.37)
    if (reduced || t >= 1 || start < 0) return
    if (underwater()) {
      for (let i = 0; i < 4; i++)
        ocean.bubble(
          x + (i - 1.5) * size * (0.18 + t * 0.18),
          y - t * size * 0.7,
          size * 0.08,
          (1 - t) * 0.72,
        )
      return
    }
    for (let i = 0; i < 4; i++) {
      const direction = i % 2 ? -1 : 1
      sprite(
        'cloud',
        x + direction * size * (0.53 + t * (0.24 + i * 0.16)),
        y - t * size * 0.31,
        size * (0.27 + t * 0.2),
        size * 0.28,
        0.55,
        0,
        (1 - t) * 0.6,
      )
    }
  }

  function drawSkyLayers(opacity = 1) {
    if (opacity <= 0) return
    ctx.save()
    ctx.globalAlpha = opacity
    const zoneIndex = zoneIndexAt(view.position)
    const zone = view.path.zones[zoneIndex]
    const next = view.path.zones[zoneIndex + 1]
    const still = onStage() || reduced
    const drift = still ? 0 : Math.sin(view.position * 0.17) * 0.37 * view.path.direction
    const rise = still ? 0 : Math.sin(view.camera * 1.55) * 0.34
    if (zone.backdrop !== 'paper') backdrop(zone.backdrop, width, height, drift, rise)
    if (next && next.backdrop !== 'paper')
      backdrop(
        next.backdrop,
        width,
        height,
        drift,
        rise,
        smooth((view.position - next.at + 2.45) / 2.45),
      )
    if (underwater()) {
      ocean.water(width, height, waterTime(), view.position, cityLight())
      if (run.travel?.kind === 'whale' && run.path === view.path) {
        const progress = run.travelProgress
        const reveal = smooth((progress - 0.42) / 0.12) * smooth((0.86 - progress) / 0.12)
        sea.surface(width, height, yAt(whaleSurface), waterTime(), reveal)
      }
      ctx.restore()
      return
    }
    if (inFactory()) {
      if (!reduced) factory.air(width, height, run.age, view.position)
      ctx.restore()
      return
    }
    if (onStage()) {
      stagecraft.atmosphere(width, height, size, view.path.theme === 'snow', reduced, run.age)
      ctx.restore()
      return
    }
    if (reduced) {
      ctx.restore()
      return
    }

    const inner =
      ['cave', 'magma', 'orbit'].includes(zone.backdrop) ||
      view.path.theme === 'theatre' ||
      ['snowWorkshop', 'bellChute', 'warmTerrace'].includes(zone.backdrop)
    const spacing = width * 0.31
    const crawl = (view.position * metres * 0.105 + run.age * 3.2) % spacing
    for (let i = 0; i < 5; i++) {
      const x = i * spacing - crawl * view.path.direction
      const y =
        height *
        ((zone.backdrop === 'magma' ? 0.7 : 0.24) + 0.12 * Math.sin(i * 2.43 + run.age * 0.37))
      if (inner) {
        const opacity = 0.29 + 0.17 * Math.sin(run.age * 2.3 + i)
        spark(x, y, size * (0.09 + (i % 2) * 0.038), opacity)
        if (zone.backdrop === 'magma') {
          const rise = (run.age * 0.61 + i * 0.23) % 1
          spark(
            x + size * 0.32 * Math.sin(rise * 2.9),
            height * (0.98 - rise * 0.3),
            size * (0.09 + (1 - rise) * 0.09),
            (1 - rise) * 0.75,
          )
        }
      } else {
        sprite('cloud', x, y, spacing * 0.71, height * 0.13, 0.5, 0, i % 2 ? 0.29 : 0.36)
      }
    }
    ctx.restore()
  }

  function trackOutline(points: Point[], depth: number, inset = 0): Path2D {
    const path = new Path2D()
    const [left, top] = points[0]
    const [right, end] = points[points.length - 1]
    path.moveTo(left, top + inset)
    for (const [x, y] of points.slice(1)) path.lineTo(x, y + inset)
    path.bezierCurveTo(
      right + depth * 0.18,
      end + inset + depth * 0.13,
      right + depth * 0.22,
      end + inset + depth * 0.83,
      right - depth * 0.14,
      end + inset + depth,
    )
    for (let i = points.length - 2; i >= 0; i--) {
      const [x, y] = points[i]
      path.lineTo(x, y + inset + depth)
    }
    path.bezierCurveTo(
      left - depth * 0.22,
      top + inset + depth * 0.89,
      left - depth * 0.16,
      top + inset + depth * 0.14,
      left,
      top + inset,
    )
    path.closePath()
    return path
  }

  function fabric(path: Path2D, material: Fabric, base: string, lift: number) {
    ctx.fillStyle = base
    ctx.fill(path)
    const swatch = fabrics.get(material)
    if (!swatch) return
    swatch.setTransform(new DOMMatrix().translate(xAt(0), lift).scale(size / 61))
    ctx.save()
    ctx.globalAlpha *= 0.91
    ctx.fillStyle = swatch
    ctx.fill(path)
    ctx.restore()
  }

  function reefTrack(points: Point[], zone: RoutePath['zones'][number]) {
    const [stone, tread, stitch] = oceanColors(zone.backdrop)
    const depth = size * 1.23
    const shape = trackOutline(points, depth)
    ctx.save()
    ctx.shadowColor = '#171a33a8'
    ctx.shadowBlur = size * 0.18
    ctx.shadowOffsetY = size * 0.14
    ctx.fillStyle = stone
    ctx.fill(shape)
    ctx.shadowColor = 'transparent'
    ctx.save()
    ctx.globalAlpha *= 0.23
    fabric(shape, 'plum', stone, yAt(0))
    ctx.restore()
    const rim = trackOutline(points, size * 0.34)
    ctx.fillStyle = tread
    ctx.fill(rim)
    ctx.save()
    ctx.globalAlpha *= 0.2
    fabric(rim, zone.turf, tread, yAt(0))
    ctx.restore()
    thread(points, stitch, Math.max(1, size * 0.035))
    ctx.setLineDash([size * 0.081, size * 0.086])
    ctx.lineDashOffset = -view.position * metres * view.path.direction
    thread(
      points.map(([x, y]) => [x, y + size * 0.234]),
      stitch,
      size * 0.042,
    )
    ctx.restore()
  }

  function machineTrack(
    points: Point[],
    zone: RoutePath['zones'][number],
    start: number,
    end: number,
    piece: Track,
  ) {
    const [base, band, rivet] = factoryPalette(zone.backdrop)
    const depth = size * 0.95
    const shape = trackOutline(points, depth)
    ctx.save()
    ctx.shadowColor = '#3e273d9a'
    ctx.shadowBlur = size * 0.22
    ctx.shadowOffsetY = size * 0.21
    ctx.fillStyle = base
    ctx.fill(shape)
    ctx.shadowColor = 'transparent'
    ctx.save()
    ctx.globalAlpha *= 0.26
    fabric(shape, 'earth', base, yAt(0))
    ctx.restore()
    ctx.fillStyle = band
    ctx.fill(trackOutline(points, size * 0.32))
    thread(points, rivet, Math.max(1, size * 0.041))
    for (let i = Math.ceil(start / 0.38); i < end / 0.38; i++) {
      const at = i * 0.38
      const x = xAt(at)
      const y = yAt(elevationAt(piece, at)) + depth * 0.55
      ctx.beginPath()
      ctx.arc(x, y, size * 0.078, 0, Math.PI * 2)
      ctx.fillStyle = '#3f2b4d75'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x - size * 0.015, y - size * 0.023, size * 0.055, 0, Math.PI * 2)
      ctx.fillStyle = band
      ctx.fill()
    }
    ctx.restore()
  }

  function track(piece: Track, min: number, max: number) {
    if (piece.start >= max || piece.end <= min) return
    if (onStage()) {
      stagecraft.deck(piece, stageFrame(min, max))
      return
    }
    const start = Math.max(piece.start, min)
    const end = Math.min(piece.end, max)
    const cuts = [
      start,
      ...piece.points.map(([at]) => at).filter((at) => at > start && at < end),
      end,
    ]
    const points: Point[] = []
    for (let i = 0; i < cuts.length - 1; i++) {
      const count = Math.max(1, Math.ceil((cuts[i + 1] - cuts[i]) * 15))
      for (let sample = 0; sample < count; sample++) {
        const at = mix(cuts[i], cuts[i + 1], sample / count)
        points.push([xAt(at), yAt(elevationAt(piece, at))])
      }
    }
    points.push([xAt(end), yAt(elevationAt(piece, end))])

    const zone = view.path.zones[zoneIndexAt((piece.start + piece.end) / 2)]
    if (view.path.direction === -1) points.reverse()
    if (underwater()) {
      reefTrack(points, zone)
      return
    }
    if (inFactory()) {
      machineTrack(points, zone, start, end, piece)
      return
    }
    const floating = piece.material === 'cloud'
    const cave = piece.group === 'cave'
    const face: Fabric = floating
      ? 'fleece'
      : cave
        ? 'plum'
        : piece.material === 'felt'
          ? 'honey'
          : 'earth'
    const tread: Fabric = floating
      ? 'blue'
      : cave
        ? 'blue'
        : piece.material === 'felt'
          ? piece.group === 'sky'
            ? 'honey'
            : 'blue'
          : zone.turf
    const thickness = size * trackThickness(piece)
    const shape = trackOutline(points, thickness)
    const top = yAt(0)
    ctx.save()
    ctx.shadowColor = '#32253968'
    ctx.shadowBlur = size * 0.18
    ctx.shadowOffsetY = size * 0.16
    ctx.fillStyle = cave ? '#48345c' : '#644f4e'
    ctx.fill(shape)
    ctx.shadowColor = 'transparent'
    fabric(shape, face, '#765d55', top)
    const padding = size * (floating ? 0.36 : 0.39)
    fabric(trackOutline(points, padding), tread, '#e8d7a9', top)
    ctx.globalAlpha *= floating ? 0.43 : 0.67
    const seam = points.map(([x, y]): Point => [x, y + padding * 0.65])
    ctx.setLineDash([size * 0.105, size * 0.095])
    ctx.lineDashOffset = -view.position * metres * view.path.direction
    thread(seam, '#4b343e82', size * 0.052)
    thread(
      seam.map(([x, y]) => [x, y - 1]),
      '#fff4d5',
      size * 0.036,
    )
    ctx.restore()

    if (floating) {
      for (let at = piece.start + 0.21; at < piece.end; at += 0.59) {
        if (at < min || at > max) continue
        sprite(
          'cloud',
          xAt(at),
          yAt(elevationAt(piece, at)) + size * 0.71,
          size * 1.4,
          size * 0.58,
          1,
          0,
          0.64,
        )
      }
    }
  }

  function waterfall(at: number, from: Track, to: Track) {
    const x = xAt(at)
    const y = yAt(elevationAt(from, at)) + size * 0.41
    const fall = yAt(elevationAt(to, at)) - y + size * 0.065
    sprite('waterfall', x, y, size * 2.02, fall, 0, 0, 0.94)
    if (reduced) return
    for (let i = 0; i < 4; i++) {
      const t = (run.age * 1.2 + i * 0.23) % 1
      const px = x + ((i - 1.5) * 0.14 - t * 0.17) * size
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.55
      thread(
        [
          [px, y + fall * t],
          [px - size * 0.023, y + fall * (t + 0.045)],
        ],
        '#fffde8',
        size * 0.04,
      )
    }
    ctx.globalAlpha = 1
  }

  function buriedPipe(tile: PipeConnector) {
    const x = xAt(tile.at)
    if (x < -size || x > width + size) return
    const y = yAt(elevationAt(tile.piece, tile.at))
    const dirtBottom = y + size * trackThickness(tile.piece)
    const span = size * 0.83
    const length = size * 0.75
    const left = x - span / 2
    const top = dirtBottom - size * 0.12
    const pipe = art[tile.art]

    // The old sprite supplies woven fabric for the shaft. The track is drawn over its top.
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(left, top, span, length, [0, 0, size * 0.08, size * 0.08])
    ctx.clip()
    ctx.drawImage(pipe, 368, 43, 114, pipe.naturalHeight - 43, left, top, span, length)
    const shade = ctx.createLinearGradient(x, dirtBottom, x, dirtBottom + size * 0.29)
    shade.addColorStop(0, '#29202ebc')
    shade.addColorStop(1, '#29202e00')
    ctx.fillStyle = shade
    ctx.fillRect(left, top, span, length)
    ctx.restore()
  }

  function pipeMouth(tile: PipeConnector) {
    const cave = tile.piece.group === 'cave'
    const y = size * 0.19
    const rim = ctx.createLinearGradient(0, y - size * 0.16, 0, y + size * 0.16)
    rim.addColorStop(0, cave ? '#385663' : '#8e512b')
    rim.addColorStop(0.53, cave ? '#527680' : '#af7033')
    rim.addColorStop(1, cave ? '#95aab0' : '#e6ac57')
    ctx.beginPath()
    ctx.ellipse(0, y, size * 0.52, size * 0.167, 0, 0, Math.PI * 2)
    ctx.fillStyle = rim
    ctx.shadowColor = cave ? '#2521338c' : '#78391777'
    ctx.shadowBlur = size * 0.052
    ctx.shadowOffsetY = size * 0.024
    ctx.fill()
    ctx.shadowColor = 'transparent'

    const opening = ctx.createLinearGradient(0, y - size * 0.13, 0, y + size * 0.13)
    opening.addColorStop(0, cave ? '#152a35' : '#32231f')
    opening.addColorStop(0.43, cave ? '#131d2a' : '#21191a')
    opening.addColorStop(1, cave ? '#2e4753' : '#5c3d27')
    ctx.beginPath()
    ctx.ellipse(0, y, size * 0.43, size * 0.126, 0, 0, Math.PI * 2)
    ctx.fillStyle = opening
    ctx.fill()

    ctx.beginPath()
    ctx.ellipse(0, y, size * 0.49, size * 0.147, 0, 0.12, Math.PI - 0.12)
    ctx.setLineDash([size * 0.047, size * 0.055])
    ctx.strokeStyle = cave ? '#c4dce59a' : '#ffe1a18d'
    ctx.lineWidth = size * 0.019
    ctx.stroke()
  }

  function connector(tile: TrackConnector) {
    const x = xAt(tile.at)
    if (x < -size || x > width + size) return
    const y = yAt(elevationAt(tile.piece, tile.at))
    ctx.save()
    ctx.translate(x, y)
    if (tile.kind === 'pipe') {
      pipeMouth(tile)
    } else {
      ctx.beginPath()
      ctx.ellipse(0, size * 0.125, size * 0.39, size * 0.087, 0, 0, Math.PI * 2)
      ctx.strokeStyle = '#806238a0'
      ctx.lineWidth = size * 0.04
      ctx.stroke()
      ctx.strokeStyle = '#ffe4a5'
      ctx.lineWidth = size * 0.024
      ctx.setLineDash([size * 0.042, size * 0.029])
      ctx.stroke()
    }
    ctx.restore()
  }

  function drawLandmarks(min: number, max: number) {
    const path = view.path
    const visible = (at: number) => at >= min && at <= max
    const mill = path.millAt
    if (mill !== undefined && visible(mill)) {
      const at = mill + 0.76
      const piece = trackAt(at)
      const x = xAt(at)
      const y = yAt(piece ? elevationAt(piece, at) : 0)
      thread(
        [
          [x, y],
          [x, y - size * 1.47],
        ],
        '#6f4c3c',
        size * 0.2,
      )
      thread(
        [
          [x - size * 0.044, y],
          [x - size * 0.044, y - size * 1.47],
        ],
        '#e3c08f',
        size * 0.05,
      )
      sprite(
        'mill',
        x,
        y - size * 1.47,
        size * 2.06,
        size * 2.06,
        0.5,
        reduced ? 0.45 : run.age * (run.travel?.kind === 'wind' ? 3.2 : 1.65),
      )
    }
    const crystals = path.crystalsAt
    const crystalGround = crystals === undefined ? null : trackAt(crystals)
    if (crystals !== undefined && crystalGround && visible(crystals)) {
      const y = yAt(elevationAt(crystalGround, crystals))
      sprite('crystal', xAt(crystals), y, size * 1.8, size * 1.36)
    }
    const motions = path.motions ?? []
    const entrances =
      run.mode === 'manual'
        ? motions.concat(motions.filter(({ forwardOnly }) => !forwardOnly).map(reverseMotion))
        : motions
    for (const motion of entrances) {
      if (!visible(motion.at) || motion.kind === 'whale') continue
      const x = xAt(motion.at)
      const y = yAt(elevationAt(motion.from, motion.at))
      if (motion.kind === 'lift') {
        factory.station(x, y, size, false)
        if (run.mode !== 'manual' && visible(motion.end))
          factory.station(xAt(motion.end), yAt(elevationAt(motion.to, motion.end)), size, true)
      } else if (motion.kind === 'bubble') {
        ocean.inlet(x, y, size, waterTime())
      } else if (motion.kind !== 'drop') {
        const steam = motion.kind === 'geyser'
        sprite(steam ? 'mushroom' : 'crystal', x, y + size * 0.08, size * 1.21, size * 1.14)
        for (let i = 0; i < 3; i++) {
          const t = reduced ? (i + 1) / 4 : (run.age * 0.72 + (i + 1) / 4) % 1
          const px = x + size * 0.28 * Math.sin(t * 6.1)
          const py = y - size * (0.68 + t * 1.14)
          if (steam)
            sprite('cloud', px, py, size * (0.38 + t * 0.42), size * 0.32, 0.5, 0, (1 - t) * 0.82)
          else spark(px, py, size * 0.18, (1 - t) * 0.92)
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const t = reduced ? (i + 1) / 4 : (run.age * 0.48 + i / 3) % 1
          sprite(
            'crystal',
            x - size * (0.26 + i * 0.1),
            y + size * (1.4 + t * 3.4),
            size * 0.33,
            size * 0.37,
            0.5,
            t * 1.32,
            (1 - t) * 0.56,
          )
        }
      }
    }
    for (const spring of path.spring ?? []) {
      if (!visible(spring.at) || (spring.backwards && run.mode === 'auto')) continue
      const x = xAt(spring.at)
      const y = yAt(elevationAt(spring.track, spring.at))
      const compression = reduced ? 0 : clamp(1 - Math.abs(view.position - spring.at) * 7)
      contactShadow(x, y + size * 0.04, size * 0.82)
      sprite(
        'mushroom',
        x,
        y + size * 0.05,
        size * (1.75 + 0.29 * compression),
        size * (1.59 - 0.28 * compression),
      )
      spark(x, y - size * 1.68, size * 0.2, 0.83)
    }
    if (
      path.outfit &&
      visible(path.outfit.at) &&
      view.position < path.outfit.at &&
      (path !== run.path || run.outfit !== path.outfit.wear)
    ) {
      const x = xAt(path.outfit.at)
      const ground = trackAt(path.outfit.at)
      if (ground) {
        const y = yAt(elevationAt(ground, path.outfit.at)) - size * 1.11
        sprite(costumeArt(path.outfit.wear), x, y, size * 0.94, size * 1.05, 0.5, 0, 0.95)
        spark(x + size * 0.44, y - size * 0.46, size * 0.24)
      }
    }
  }

  function drawCourseDetails(min: number, max: number) {
    const visible = (at: number) => at >= min && at <= max
    for (const hazard of view.path.movingHazards ?? []) {
      const { at, state } = hazardAt(hazard, run.age)
      if (!visible(at)) continue
      const x = xAt(at)
      const y = yAt(elevationAt(hazard.track, at))
      const w = hazard.width * metres
      const h = hazard.height * vertical
      if (hazard.kind === 'laser') factory.beam(x, y, w, h, size, state)
      else factory.patrol(x, y, w, h, size, reduced ? 0 : Math.sin(run.age * 4.2) * 0.045)
    }
    if (underwater()) {
      for (const fork of course.adventures) {
        if (view.path !== course.path || !visible(fork.at)) continue
        const floor = trackAt(fork.at)
        if (floor)
          ocean.fork(
            forks[fork.kind].icon,
            xAt(fork.at + 0.47),
            yAt(elevationAt(floor, fork.at + 0.47)) - size * 0.37,
            size,
            waterTime(),
          )
      }
      for (const lamp of view.path.lanterns ?? []) {
        if (!visible(lamp.at)) continue
        const litAt = run.litLanterns.get(lamp)
        const flash = litAt !== undefined && !reduced ? 1 - clamp((run.age - litAt) / 0.74) : 0
        ocean.lantern(
          xAt(lamp.at),
          yAt(lamp.elevation) - heroHeight * 0.54,
          size,
          litAt !== undefined,
          waterTime(),
          flash,
        )
      }
    }
    for (const [start, end, tall, piece] of view.path.brambles) {
      if (!visible(start) && !visible(end)) continue
      const at = (start + end) / 2
      const w = (end - start) * metres
      const h = tall * vertical
      const x = xAt(at)
      const y = yAt(elevationAt(piece, at))
      if (underwater()) {
        ocean.urchins(x, y, w, h)
        continue
      }
      const grade = (yAt(elevationAt(piece, end)) - yAt(elevationAt(piece, start))) / w
      const angle = Math.atan(Math.max(-0.67, Math.min(0.67, grade * view.path.direction)))
      ctx.save()
      ctx.translate(x, y + size * 0.037)
      ctx.rotate(angle)
      const light = Math.max(w * 0.84, h * 0.87)
      const halo = ctx.createRadialGradient(0, -h * 0.52, 0, 0, -h * 0.52, light)
      halo.addColorStop(0, '#a725426b')
      halo.addColorStop(0.55, '#d34e5950')
      halo.addColorStop(1, '#d34e5900')
      ctx.fillStyle = halo
      ctx.fillRect(-light, -h * 0.52 - light, light * 2, light * 2)
      contactShadow(0, 0, w * 0.66, 0.56)
      ctx.scale((w + size * 0.39) / art.bramble.naturalWidth, h / art.bramble.naturalHeight)
      ctx.drawImage(art.bramble, -art.bramble.naturalWidth / 2, -art.bramble.naturalHeight)
      ctx.restore()
    }
    for (const at of view.path.checkpoints.slice(1)) {
      const track = trackAt(at)
      if (!track || !visible(at)) continue
      const y = yAt(elevationAt(track, at))
      const x = xAt(at)
      const lit = view.path === run.path && run.checkpoint >= at
      contactShadow(x, y + size * 0.08, size * 0.23)
      sprite(
        'flag',
        x,
        y + size * 0.08,
        size * 1.32,
        size * 1.97,
        flagPoleFoot,
        reduced ? 0 : Math.sin(run.age * 3.1) * 0.035,
        lit ? 1 : 0.75,
      )
      if (lit) spark(x + size * 0.91, y - size * 1.37, size * 0.27)
    }
    view.path.gifts.forEach((gift, index) => {
      if (run.collected.has(run.giftKey(index, view.path)) || !visible(gift.at)) return
      const bob = reduced ? 0 : Math.sin(run.age * 4.2 + gift.at) * size * 0.12
      const nearFlag =
        onStage() &&
        view.path.checkpoints.some((at) => Math.abs(gift.at - at) * metres < size * 1.64)
      const y = yAt(gift.elevation) - size * (nearFlag ? 2.01 : 0.76) + bob
      const x = xAt(gift.at)
      const halo = size * (0.58 + (reduced ? 0 : Math.sin(run.age * 3.5 + gift.at) * 0.072))
      const glimmer = ctx.createRadialGradient(x, y, halo * 0.18, x, y, halo)
      glimmer.addColorStop(0, '#fff4bbde')
      glimmer.addColorStop(0.62, '#ffda7283')
      glimmer.addColorStop(1, '#ffeaa500')
      ctx.fillStyle = glimmer
      ctx.fillRect(x - halo, y - halo, halo * 2, halo * 2)
      spark(x + size * 0.37, y - size * 0.26, size * 0.143, 0.96)
      sprite(
        gift.kind,
        xAt(gift.at),
        y,
        size * 0.76,
        size * 0.76,
        0.5,
        reduced ? 0 : Math.sin(run.age * 3 + gift.at) * 0.11,
      )
    })
    for (const secret of view.path.secrets) {
      if (!visible(secret.at) || run.secrets.has(secret.kind)) continue
      const x = xAt(secret.at)
      const y = yAt(secret.elevation) - size * 0.62
      spark(x, y, size * 0.39, reduced ? 1 : 0.78 + Math.sin(run.age * 4.6) * 0.18)
    }
  }

  function dressTerrain(min: number, max: number) {
    const checkpoints = view.path.checkpoints.slice(1)
    for (let at = Math.max(0, Math.ceil(min)); at < max && at < view.path.length - 1; at++) {
      const point = at + 0.16 + (at % 3) * 0.14
      const piece = trackAt(point)
      if (
        !piece ||
        view.path.brambles.some(([a, b]) => point > a - 0.29 && point < b + 0.31) ||
        view.path.gifts.some((gift) => Math.abs(gift.at - point) < 0.27) ||
        checkpoints.some((checkpoint) => {
          // The cloth hangs to the right of the pole, even on paths travelled to the left.
          const offset = (point - checkpoint) * view.path.direction
          return offset > -0.2 && offset < 0.58
        }) ||
        view.path.connectors?.some((tile) => Math.abs(tile.at - point) < 0.43)
      )
        continue
      const zone = view.path.zones[zoneIndexAt(point)].backdrop
      if (inFactory()) {
        if (
          at % 3 === 1 &&
          !view.path.movingHazards?.some((item) => {
            const low = item.kind === 'laser' ? item.at : item.from
            const high = item.kind === 'laser' ? item.at : item.to
            return point > low - 0.55 && point < high + 0.52
          })
        ) {
          const [base, shade, trim] = factoryPalette(zone)
          const y = yAt(elevationAt(piece, point)) + size * 0.14
          factory.gear(
            xAt(point),
            y - size * 0.34,
            size * 0.3,
            at + (reduced ? 0 : run.age * 0.48),
            shade,
            trim,
          )
          factory.gear(
            xAt(point) - size * 0.4,
            y - size * 0.16,
            size * 0.22,
            at - (reduced ? 0 : run.age * 0.62),
            base,
            shade,
          )
        }
        continue
      }
      if (underwater()) {
        const nearInlet = view.path.motions?.some(
          ({ at, end }) => Math.abs(at - point) < 0.42 || Math.abs(end - point) < 0.38,
        )
        if (!nearInlet && at > 0)
          ocean.coral(
            xAt(point),
            yAt(elevationAt(piece, point)) + size * 0.18,
            size * (0.39 + (at % 4) * 0.13),
            at,
            waterTime(),
          )
        continue
      }
      const image = ['moon', 'cave', 'magma', 'orbit'].includes(zone)
        ? 'crystal'
        : zone === 'grove' && at % 2
          ? 'mushroom'
          : 'flower'
      const wind = reduced ? 0 : Math.sin(run.age * 2.7 + at)
      const r = size * (0.31 + (at % 3) * 0.18)
      sprite(
        image,
        xAt(point),
        yAt(elevationAt(piece, point)) + size * 0.16,
        r,
        r * 1.43,
        1,
        wind * 0.1,
        0.63,
      )
    }
  }

  function hero(x: number, y: number, direction = run.facing, travelAngle?: number) {
    const footing = run.phase === 'oops' ? null : run.footing
    const running = run.canMove
    const ride = run.travel?.kind
    const bubble = ride === 'bubble' || ride === 'currentUp' || ride === 'currentDown'
    const rescue = underwater() && run.phase === 'oops'
    const flying = ride === 'wind' || ride === 'magnet' || bubble || rescue
    const whaleRide = ride === 'whale' ? run.travel : null
    const whaleFacing = whaleRide && whaleRide.to.at < whaleRide.from.at ? -1 : 1
    const deckBank = whaleRide && !reduced ? whaleBank(run.travelProgress, whaleFacing) : 0
    if (ride === 'lift') factory.carriage(x, y, heroHeight, run.travelProgress, reduced)
    if (whaleRide) {
      const t = run.travelProgress
      const scale = Math.min(heroHeight * 1.8, width * 0.25)
      if (!reduced) {
        sea.whaleSchool(x, y, scale, whaleFacing, t)
        sea.splash(x, yAt(whaleSurface), scale, (t - 0.51) / 0.16)
        sea.splash(x, yAt(whaleSurface), scale, (t - whaleSplash) / 0.17)
      }
      sea.whale(
        x,
        y,
        scale,
        whaleFacing,
        waterTime(),
        smooth((t - 0.55) / 0.09) * smooth((0.78 - t) / 0.12),
        deckBank,
      )
    }
    if (running && footing && !previousGround) {
      landedAt = run.age
      landingX = run.position
      landingY = run.altitude
    }
    previousGround = !!footing
    if (running) dust(landedAt, xAt(landingX), yAt(landingY))

    const turtle = run.seaLife?.follower
    if (turtle) {
      const crossing = run.crossing
      const turn = crossing
        ? mix(
            crossing.from.path.direction,
            crossing.to.path.direction,
            smooth((run.travelProgress - 0.48) / 0.28),
          )
        : turtle.facing
      const gap = heroHeight * 0.77
      const lag = (turtle.at - run.position) * metres * run.path.direction
      const offset = crossing
        ? -heroHeight * 0.6 * turn
        : whaleRide
          ? -heroHeight * 0.64 * whaleFacing
          : Math.max(-gap, Math.min(gap, lag))
      const lift = (run.altitude - turtle.y) * vertical
      const bob = Math.max(-heroHeight * 0.42, Math.min(heroHeight * 0.32, lift))
      sea.turtle(
        x + offset,
        y + (whaleRide ? Math.tan(deckBank) * offset : crossing ? -heroHeight * 0.05 : bob),
        heroHeight * 0.62,
        whaleRide ? whaleFacing : crossing ? direction : turtle.facing,
        waterTime(),
        !footing && !whaleRide,
      )
    }
    if (bubble) ocean.bubbleRide(x, y, heroHeight, run.travelProgress, reduced, false)
    if (rescue) ocean.bubble(x, y - heroHeight * 0.49, heroHeight * 0.72, 0.58)
    if (flying && !bubble && !rescue && !reduced) {
      for (let i = 0; i < 5; i++) {
        const offset = (run.age * 0.87 + i * 0.23) % 1
        const px = x - direction * heroHeight * (0.4 + offset * 1.19)
        const py = y - heroHeight * 0.15 + heroHeight * Math.sin(offset * 2.9) * 0.11
        sprite(
          'cloud',
          px,
          py,
          heroHeight * (0.32 - offset * 0.19),
          heroHeight * 0.2,
          0.5,
          0,
          0.64 * (1 - offset),
        )
      }
    }
    if (!run.snowball.rolling || !onStage())
      drawHero({
        x,
        feet: y,
        height: heroHeight,
        distance: run.strideDistance,
        pixelsPerUnit: metres,
        time: run.age,
        running: running && run.moving,
        greeting: run.phase === 'finish',
        airborne: !footing && ride !== 'lift' && ride !== 'whale',
        flying,
        reduced,
        direction: whaleRide ? whaleFacing : direction,
        form: run.avatar,
        rideProgress: run.travelProgress,
        travelAngle,
        inflate: run.phase === 'oops' ? run.phaseAge / INFLATE_SECONDS : undefined,
        landing: clamp(1 - (run.age - landedAt) / 0.16),
        floorAt: whaleRide
          ? (offset) => y + Math.tan(deckBank) * offset
          : footing
            ? (offset) =>
                yAt(elevationAt(footing, run.position + (offset * run.path.direction) / metres))
            : undefined,
      })
    if (onStage()) stagecraft.snowball(x, y, heroHeight, reduced, metres)
    if (bubble) ocean.bubbleRide(x, y, heroHeight, run.travelProgress, reduced, true)
    else if (rescue) ocean.bubble(x, y - heroHeight * 0.49, heroHeight * 0.72, 0.88, true)
    else if (underwater() && running && !footing && !reduced) {
      for (let i = 0; i < 3; i++) {
        const f = (run.age * 1.25 + i / 3) % 1
        ocean.bubble(
          x - direction * heroHeight * (0.41 + f * 0.32),
          y - heroHeight * (0.67 + f * 0.47),
          heroHeight * 0.041 * (1 - f * 0.48),
          (1 - f) * 0.72,
        )
      }
    }

    if (running && run.pickupGlow > 0) {
      const f = run.pickupGlow / 0.53
      for (let i = 0; i < 4; i++) {
        const angle = -0.23 - i * 0.66
        const radius = heroHeight * (0.55 + (1 - f) * 0.21)
        spark(
          x + Math.cos(angle) * radius,
          y - heroHeight * 0.39 + Math.sin(angle) * radius,
          heroHeight * (0.065 + (i % 2) * 0.023),
          f,
          angle,
        )
      }
    }
  }

  function secretEffect() {
    const effect = run.effect
    if (!effect) return
    const secret = run.path.secrets.find((item) => item.kind === effect.kind)
    if (!secret) return

    if (underwater()) {
      ocean.reveal(effect.kind, width * 0.56, height * 0.3, width, heroHeight, effect.age, reduced)
      return
    }
    if (inFactory()) {
      factory.reveal(effect.kind, width * 0.58, height * 0.29, heroHeight, effect.age, reduced)
      return
    }

    if (
      onStage() &&
      stagecraft.reveal(
        effect.kind,
        xAt(secret.at + 0.7),
        yAt(secret.elevation) - heroHeight * 0.95,
        heroHeight,
        effect.age,
        reduced,
      )
    )
      return
    if (effect.kind === 'whale') {
      const fade = smooth(effect.age / 0.39) * smooth((3.05 - effect.age) / 0.63)
      const x = width * 0.61
      const y = height * 0.25
      sprite('whale', x, y, Math.min(width * 0.54, 468), height * 0.35, 0.5, 0, fade)
      if (!reduced)
        spark(
          x + width * 0.055,
          y - height * 0.087,
          size * 0.14,
          fade * (0.5 + Math.sin(run.age * 5.4) * 0.38),
        )
      return
    }
    const reveal = smooth(effect.age / 0.24)
    const fade = smooth((3.05 - effect.age) / 0.52)
    const r = heroHeight
    if (effect.kind === 'snail') {
      const at = secret.at + 0.87 + 0.18 * smooth(effect.age / 2.6)
      const track = run.trackAt(at)
      const x = xAt(at)
      const y = yAt(track ? elevationAt(track, at) : secret.elevation)
      const lean = reduced ? 0 : Math.sin(effect.age * 4.0) * 0.027
      contactShadow(x, y + 1, r * 0.38, 0.3 * fade)
      sprite('snail', x, y + (1 - reveal) * r * 0.12, r * 0.78, r * 0.6, 1, lean, fade * reveal)
      spark(x + r * 0.28, y - r * 0.23, r * 0.082, fade * reveal)
    } else if (effect.kind === 'crystal') {
      const x = xAt(secret.at + 0.21)
      const y = yAt(secret.elevation)
      sprite('crystal', x, y + r * 0.07, r * 0.86, r * (0.31 + 0.45 * reveal), 1, 0, fade)
      spark(x + r * 0.17, y - r * 0.57, r * 0.12, fade * reveal)
    } else {
      const y = yAt(secret.elevation - 0.043)
      for (let i = 0; i < 3; i++) {
        const hop = reduced ? 0 : Math.max(0, Math.sin(effect.age * 8.3 - i * 0.94)) * r * 0.13
        sprite(
          'mushroom',
          xAt(secret.at + (i - 1) * 0.29),
          y - hop,
          r * 0.46,
          r * 0.46,
          1,
          0,
          reveal * fade,
        )
      }
    }
  }

  function progress() {
    const span = Math.min(width * (width < 420 ? 0.18 : 0.34), 231)
    const left = (width - span) / 2
    const y = safeTop + (height < 430 ? 27 : 37)
    const r = Math.max(4, size * 0.081)
    thread(
      [
        [left, y],
        [left + span, y],
      ],
      '#3b2e4a65',
      r * 2.72,
    )
    thread(
      [
        [left, y],
        [left + span, y],
      ],
      '#f5dec58e',
      r * 2.17,
    )
    const cursor = left + span * clamp(run.position / run.path.length)
    if (cursor > left)
      thread(
        [
          [left, y],
          [cursor, y],
        ],
        '#927267',
        r,
      )
    for (const at of run.path.checkpoints.slice(1)) {
      spark(
        left + (span * at) / run.path.length,
        y,
        r * (inFactory() ? 0.87 : 1.5),
        run.checkpoint >= at ? 1 : 0.51,
      )
    }
    ctx.beginPath()
    ctx.arc(cursor, y, r * 0.88, 0, Math.PI * 2)
    ctx.fillStyle = '#644253'
    ctx.fill()
    // Levels 6 and 7 offer one friend per branch, so their finale counts guests instead of sparks.
    const branchFriends = course.path.theme === 'theatre' || course.path.theme === 'snow'
    for (const [index, secret] of branchFriends ? [] : secrets.entries()) {
      spark(
        width / 2 + (index - (secrets.length - 1) / 2) * r * 3.5,
        y + r * 3.44,
        r * 0.88,
        run.secrets.has(secret.kind) ? 1 : 0.37,
      )
    }
  }

  function seaScenery(min: number, max: number) {
    const scene = view.path.seaLife
    if (!scene || !run.seaLife) return
    const time = waterTime()
    scene.corals.forEach(({ at, y }, i) => {
      if (at >= min && at <= max)
        sea.reefGlow(
          xAt(at),
          yAt(y) - 1,
          size * (0.57 + (i % 3) * 0.13),
          run.seaLife!.coralLight(at, run.age),
          i,
          time,
        )
    })

    const whale = view.path.motions?.find(({ kind }) => kind === 'whale')
    if (whale && run.travel?.kind !== 'whale') {
      const dock = view.position < (whale.at + whale.end) / 2 ? whale : reverseMotion(whale)
      if (dock.at >= min - 1 && dock.at <= max + 1) {
        sea.whale(
          xAt(dock.at),
          yAt(elevationAt(dock.from, dock.at)),
          Math.min(heroHeight * 1.8, width * 0.25),
          dock.end > dock.at ? 1 : -1,
          time,
          0,
        )
      }
    }
    const { home, homeY } = scene.turtle
    if (home >= min - 2 && home <= max + 2) {
      const reunited = run.seaLife.reunitedAt
      const party = reunited === null ? 0 : smooth((run.age - reunited) / 3.1)
      const swim = reunited !== null && party < 1
      for (let i = 0; i < 2; i++) {
        const x = xAt(home + i * 0.44 + party * 1.35)
        const y = yAt(
          homeY +
            (reduced
              ? 0.17 * party
              : Math.sin(party * Math.PI) * (0.45 + i * 0.095) + 0.17 * party),
        )
        sea.turtle(
          x,
          y,
          heroHeight * [0.93, 0.77][i],
          reunited === null ? -1 : 1,
          time + (reduced ? 0 : i * 0.45),
          swim,
        )
        if (swim) ocean.bubble(x - size * 0.34, y - size * 0.3, size * 0.125, 0.72)
      }
    }
  }

  function scenery() {
    const min = view.position - (width * 0.93) / metres
    const max = view.position + (width * 1.23) / metres
    const water = view.path.waterfall
    if (water && water.at >= min && water.at <= max) waterfall(water.at, water.from, water.to)
    const connectors = view.path.connectors ?? []
    for (const tile of connectors) if (tile.kind === 'pipe') buriedPipe(tile)
    for (const piece of view.path.tracks) track(piece, min, max)
    for (const tile of connectors) connector(tile)
    if (onStage()) {
      const frame = stageFrame(min, max)
      stagecraft.lamps(frame)
      stagecraft.snow(frame)
      if (view.path === course.path) stagecraft.forkSigns(frame, course.adventures)
      stagecraft.friends(frame)
      stagecraft.jumpHint(frame)
    } else dressTerrain(min, max)
    drawLandmarks(min, max)
    seaScenery(min, max)
    drawCourseDetails(min, max)
    const finale = view.path.finale
    if (finale) {
      const groundAt = (at: number) => {
        const piece = trackAt(at)
        return yAt(piece ? elevationAt(piece, at) : 0)
      }
      if (finale.kind === 'lanternParty' && finale.at >= min - 1 && finale.at <= max + 1) {
        const at = finale.at + 0.56
        ocean.beacon(
          xAt(at),
          groundAt(at),
          Math.min(heroHeight * 3.3, width * 0.51),
          cityLight(),
          waterTime(),
        )
      }
      if (finale.kind === 'factoryParty' && finale.at >= min - 1 && finale.at <= max + 1) {
        const at = finale.at + 0.7
        const awake = run.phase === 'finish' ? factoryWake(run.phaseAge, run.delivered, reduced) : 0
        factory.finale(
          xAt(at),
          groundAt(at),
          Math.min(heroHeight * 3.65, width * 0.57),
          awake,
          reduced ? 0 : run.age,
          reduced,
        )
      }
      if (onStage()) stagecraft.finale(finale, stageFrame(min, max), width)
      drawFinale(finale, {
        width,
        metres,
        heroHeight,
        reduced,
        xAt,
        groundAt,
      })
    }
  }

  function drawCrossing(ride: NonNullable<CloudPawsRun['crossing']>) {
    const t = run.travelProgress
    const { from, to } = ride
    const current = ride.kind === 'currentDown' || ride.kind === 'currentUp'
    const down =
      ride.kind === 'pipe' ||
      ride.kind === 'rocket' ||
      ride.kind === 'currentDown' ||
      ride.kind === 'curtainDown' ||
      ride.kind === 'slopeDown'
    const lowering = ride.kind === 'pipe'
    const drilling = ride.kind === 'drill'
    const start = lowering ? 0.22 : 0.1
    const slide = smooth((t - start) / (0.97 - start))
    const dissolve = reduced && current
    const separation = dissolve ? 0 : height * 1.38 * (down ? 1 : -1)
    const axis = smooth((t - 0.12) / 0.76)
    const anchor = mix(
      mix(anchorFor(from.path), anchorFor(to.path), axis),
      from.path.theme === 'theatre' || from.path.theme === 'snow' ? 0.36 : 0.5,
      manualView,
    )
    const outgoingPipe = lowering
      ? from.path.connectors?.find((tile) => tile.kind === 'pipe')
      : null
    const incomingPipe =
      drilling || lowering ? to.path.connectors?.find((tile) => tile.kind === 'pipe') : null
    const outgoingAt = mix(from.at, outgoingPipe?.at ?? from.at + 0.5, smooth(t / start))
    const landing = drilling ? smooth((t - 0.83) / 0.17) : smooth((t - 0.72) / 0.28)
    const incomingAt = mix(incomingPipe?.at ?? to.at - 0.46, to.at, landing)
    const groundStart = height * groundLine + (ride.fromCamera - from.y) * vertical
    const groundEnd = height * groundLine + (ride.toCamera - to.y) * vertical
    const buoyancy =
      reduced || lowering ? 0 : Math.sin(Math.PI * slide) * height * (down ? 0.036 : -0.105)
    const feet = mix(groundStart, groundEnd, smooth(t)) + buoyancy
    const x = width * anchor

    // Both walking planes move in the same direction. The actor stays in screen space
    // above the composited scenery, so changing paths cannot hide or teleport it.
    const outgoing: View = {
      path: from.path,
      position: outgoingAt,
      camera: ride.fromCamera,
      anchor,
      shift: feet - groundStart - separation * slide,
    }
    const incoming: View = {
      path: to.path,
      position: incomingAt,
      camera: ride.toCamera,
      anchor,
      shift: feet - groundEnd + separation * (1 - slide),
    }
    const blend = smooth((t - 0.24) / 0.55)
    view = outgoing
    if (blend < 1) drawSkyLayers()
    view = incoming
    drawSkyLayers(blend)
    view = outgoing
    ctx.save()
    if (dissolve) ctx.globalAlpha = 1 - slide
    if (slide < 1) scenery()
    ctx.restore()
    view = incoming
    ctx.save()
    if (dissolve) ctx.globalAlpha = slide
    if (slide > 0) scenery()
    ctx.restore()

    const direction = (lowering || current) && t > 0.62 ? to.path.direction : from.path.direction
    const vehiclePitch = smooth(t / 0.3) * (1 - smooth((t - 0.7) / 0.3))
    const travelAngle = reduced
      ? 0
      : drilling
        ? -1.19 * vehiclePitch
        : ride.kind === 'rocket'
          ? 0.93 * vehiclePitch
          : undefined
    if (!reduced && lowering) {
      for (let i = 0; i < 4; i++) {
        const drift = (run.age * 1.44 + i * 0.24) % 1
        const spread = Math.sin(Math.PI * slide) * 0.63
        sprite(
          'cloud',
          x + size * (i - 1.5) * (0.24 + drift * 0.13),
          feet - heroHeight * (1.04 + drift * 1.14),
          size * (0.31 + drift * 0.31),
          size * 0.23,
          0.5,
          i * 0.1,
          spread * (1 - drift),
        )
      }
    }
    const clearance = drilling
      ? heroHeight * 0.61 * Math.sin(Math.PI * smooth((t - 0.76) / 0.24))
      : 0
    hero(x, feet - clearance, direction, travelAngle)
  }

  function paint() {
    const ride = run.crossing
    const delta = run.age - frameAge
    frameAge = run.age
    const manualTarget = run.mode === 'manual' ? 1 : 0
    const whaleProgress = run.travel?.kind === 'whale' ? run.travelProgress : 0
    const whaleZoom = smooth(whaleProgress / 0.18) * smooth((1 - whaleProgress) / 0.19)
    const diveFocus = smooth((whaleProgress - 0.12) / 0.14) * smooth((0.51 - whaleProgress) / 0.14)
    metres *= mix(1, 0.57, whaleZoom)
    vertical *= mix(1, 0.66, whaleZoom)
    manualView = reduced ? manualTarget : mix(manualView, manualTarget, 1 - Math.exp(-delta * 7))
    if (cameraPath !== run.path || ride || run.phase === 'oops' || reduced) {
      cameraPath = run.path
      cameraX = run.position
    } else {
      const follow = mix(cameraX, run.position, 1 - Math.exp(-delta * 9))
      cameraX = mix(run.position, follow, manualView)
    }
    if (ride) {
      drawCrossing(ride)
    } else {
      const feltStage = run.path.theme === 'theatre' || run.path.theme === 'snow'
      const anchor = mix(
        mix(anchorFor(run.path), feltStage ? 0.36 : 0.5, manualView),
        0.43,
        whaleZoom,
      )
      const exploring = manualView * (1 - whaleZoom)
      const camera =
        exploring > 0 ? manualCameraPosition(run.path, cameraX, width / metres) : cameraX
      view = {
        path: run.path,
        position: mix(cameraX, camera, exploring),
        camera:
          run.cameraY -
          0.31 * diveFocus +
          whaleZoom * 0.065 * smooth((whaleProgress - 0.44) / 0.17),
        anchor:
          run.phase === 'finish'
            ? mix(
                anchor,
                course.path.finale?.kind === 'mammoth' ? 0.14 : feltStage ? 0.18 : 0.27,
                (feltStage ? 1 : 1 - manualView) * smooth(run.phaseAge / 0.9),
              )
            : anchor,
        shift: 0,
      }
      drawSkyLayers()
      scenery()
      secretEffect()
      const x = xAt(run.position)
      const y = yAt(run.altitude)
      if (run.phase === 'oops') {
        const flight =
          smooth(run.phaseAge / (INFLATE_SECONDS + 0.15)) * smooth((1 - run.rewindProgress) / 0.2)
        hero(mix(x, width / 2, flight), mix(y, height * 0.47 + heroHeight * 0.77, flight))
      } else {
        hero(x, y)
      }
    }
    ctx.save()
    ctx.globalAlpha *= 1 - whaleZoom * 0.78
    progress()
    ctx.restore()
  }

  return (nextWidth: number, nextHeight: number, reducedMotion: boolean, topInset: number) => {
    if (nextWidth < 1 || nextHeight < 1) return
    width = nextWidth
    height = nextHeight
    reduced = reducedMotion
    safeTop = topInset
    metres = width / (width / height < 0.8 ? 4.67 : 5.67)
    vertical = Math.min(height, width * 1.36)
    size = Math.min(height * 0.1, width * 0.079, 80)
    heroHeight = Math.min(vertical * 0.151, width * 0.157, 126)
    const rise = framedRise[course.path.theme ?? 'paper']
    if (rise) {
      // Keep the highest shadow, arc or bell of the new courses clear of the progress bar,
      // the home and badge column and the bag: everything stays below the tallest HUD stack.
      groundLine = 0.713
      // At the finale the stage lifts, so the friends stand clear of the basket and replay buttons.
      const bow = run.phase === 'finish' ? (reduced ? 1 : smooth(run.phaseAge / 0.9)) : 0
      const hud = safeTop + 124
      const margin = Math.max(heroHeight * 1.12, size * 1.3)
      vertical = Math.max(1, Math.min(vertical, (height * groundLine - hud - margin) / rise))
      groundLine = mix(groundLine, 0.64, bow)
    } else {
      groundLine = 0.71
    }
    paint()
  }
}
