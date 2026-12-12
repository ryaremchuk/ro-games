import { clamp, elevationAt, mix, smooth } from './course'
import type { Motion, Track } from './course'
import { GIFT_FLIGHT_SECONDS, INFLATE_SECONDS } from './run'
import type { CloudPawsRun } from './run'
import { createPaperInk, graphite, pencilColors } from './paperInk'
import { createPaperHero } from './paperHero'
import { createPaperFriends } from './paperFriends'

const sheets = [
  { sky: '#fff9ea', bottom: '#f5ead7', edge: '#eee5cf', tint: '#b9cfa7' },
  { sky: '#fff6dd', bottom: '#efe0cc', edge: '#f2e4cc', tint: '#dabe8d' },
  { sky: '#f5eaf2', bottom: '#e9dfeb', edge: '#eee0d5', tint: '#caadc6' },
  { sky: '#edeef8', bottom: '#ddd9ec', edge: '#e9e0f0', tint: '#a7b4d2' },
] as const

const bookCovers = ['#9ebdca', '#a8bb93', '#e4bd7c']

function paperFibre(ctx: CanvasRenderingContext2D) {
  const paper = document.createElement('canvas')
  paper.width = 251
  paper.height = 223
  const fibre = paper.getContext('2d')
  if (!fibre) return null
  for (let i = 0; i < 3400; i++) {
    const x = (i * 137.29) % paper.width
    const y = (i * i * 4.119 + i * 24.8) % paper.height
    fibre.fillStyle = i % 2 ? '#fff9ec54' : '#6250620d'
    fibre.fillRect(x, y, 1 + (i % 5) * 0.62, 0.74)
  }
  return ctx.createPattern(paper, 'repeat')
}

export function createPaperPainter(ctx: CanvasRenderingContext2D, run: CloudPawsRun) {
  const ink = createPaperInk(ctx)
  const drawHero = createPaperHero(ctx, ink)
  const finaleFriends = createPaperFriends(ink)
  const fibre = paperFibre(ctx)
  const path = run.path
  const tower = path.wallClimb
  const lower = tower?.[0]
  const upper = tower?.at(-1)
  const rubbings = new Map<number, { at: number; height: number; color: string; bed: Track }>()
  const openedBridges = new Set<Motion>()
  const ribbon: { at: number; height: number }[] = []
  let wasGrounded = true
  let width = 1
  let height = 1
  let metres = 1
  let vertical = 1
  let h = 1
  let reduced = false
  let camera = 0
  let anchor = 0.21
  let sheet = 0
  let sheetBlend = 1
  const xAt = (at: number) => width * anchor + (at - camera) * metres
  const yAt = (at: number) => height * 0.69 + (run.cameraY - at) * vertical
  const floorAt = (at: number) => elevationAt(run.trackAt(at) ?? path.surface[0], at)
  const colorAt = (at: number) => pencilColors[Math.floor(Math.abs(at) * 0.8) % pencilColors.length]

  function line(coords: readonly (readonly [number, number])[], color: string, weight: number) {
    ctx.beginPath()
    ctx.moveTo(...coords[0])
    for (const point of coords.slice(1)) ctx.lineTo(...point)
    ctx.lineWidth = weight
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = color
    ctx.stroke()
  }

  function page() {
    const theme = sheets[sheet]
    function wash(palette: (typeof sheets)[number], opacity: number) {
      ctx.globalAlpha = opacity
      const gradient = ctx.createLinearGradient(0, 0, 0, height)
      gradient.addColorStop(0.12, palette.sky)
      gradient.addColorStop(1, palette.bottom)
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, width, height)
    }
    if (sheetBlend < 1) wash(sheets[Math.max(0, sheet - 1)], 1)
    wash(theme, sheetBlend)
    ctx.globalAlpha = 1
    if (fibre) {
      ctx.fillStyle = fibre
      ctx.fillRect(0, 0, width, height)
    }
    const beat = Math.max(17, height * 0.029)
    ctx.globalAlpha = 0.4
    for (let y = beat * 3.6; y < height; y += beat)
      line(
        [
          [0, y],
          [width, y],
        ],
        '#a69ab326',
        1,
      )
    ctx.globalAlpha = 1
    const s = Math.min(width, height) * 0.087
    ink.place(width, height, s)
    ink.shape('M-1 0 L0 -1 L0 0Z', '#c7aabd5a', 0)
    ink.shape(
      'M-1 0 Q-.63 -.294 -.685 -.682 Q-.309 -.645 0 -1 Q-.263 -.46 -.631 -.25Z',
      '#fff9ed',
      0.012,
      '#9b859d61',
    )
    ink.end()
  }

  function backdrop(scene: number, opacity: number) {
    const from = Math.floor((camera * 0.6 - 8) / 1.9)
    const to = Math.ceil((camera * 0.6 + 10) / 1.9)
    for (let i = from; i <= to; i++) {
      const x = width * anchor + (i * 1.9 - camera * 0.6) * metres
      if (x < -h * 1.6 || x > width + h * 1.6) continue
      if (
        scene === 2 &&
        lower &&
        upper &&
        camera > lower.at - 1.6 &&
        camera < upper.end + 0.7 &&
        x > xAt(lower.at - 0.64) &&
        x < xAt(lower.to.end + 0.28)
      )
        continue
      const y = height * (0.62 + 0.09 * Math.sin(i * 1.49)) + run.cameraY * vertical * 0.12
      const size = h * (1.13 + Math.abs(i % 3) * 0.29)
      ctx.save()
      ctx.globalAlpha = opacity * 0.26
      if (scene === 0 && i % 2 === 0) {
        ink.place(x, y, size)
        ink.shape(
          'M-.7 .04 Q-.825 -.266 -.511 -.492 Q-.5 -.916 -.1 -.905 Q.21 -1.078 .42 -.77 Q.812 -.715 .646 -.386 Q.72 -.055 .353 -.067 Q.237 .107 -.006 -.018 Q-.283 .181 -.488 .01Z',
          '#b9d0ae',
          0.015,
          '#8e9d81',
        )
        ink.shape(
          'M-.643 -.245 C-.673 -.505 -.419 -.643 -.347 -.526 Q-.172 -.649 -.076 -.448 C.032 -.431 .057 -.266 -.038 -.185 Q-.132 -.08 -.312 -.147 Q-.551 -.04 -.643 -.245Z M.232 -.747 Q.332 -.872 .471 -.718 C.678 -.71 .731 -.56 .674 -.444 Q.565 -.331 .423 -.4 Q.274 -.368 .237 -.501 Q.141 -.62 .232 -.747Z',
          '#91b39172',
          0,
        )
        ink.shape(
          'M-.046 .317 Q-.059 -.126 -.001 -.539 M-.025 -.17 L-.248 -.442 M-.012 -.288 L.231 -.492 M-.412 -.396 Q-.367 -.463 -.305 -.455 M.287 -.604 Q.336 -.679 .398 -.668 M-.353 -.182 Q-.302 -.234 -.252 -.232',
          '',
          0.018,
        )
        ink.end()
      } else if (scene === 1 && i % 2 === 0) {
        ink.place(x, y, size * 0.94, -0.04)
        ink.shape(
          'M-.83 .16 L-.81 -.79 Q-.76 -.859 -.59 -.823 L-.562 .16Z M-.567 .16 L-.53 -.63 L-.283 -.66 L-.252 .16Z M-.256 .16 L-.207 -.908 L.056 -.92 L.103 .16Z M.112 .16 L.216 -.728 L.486 -.65 L.392 .16Z',
          '#c6b4a2',
          0.02,
        )
        ink.shape(
          'M-.727 -.665 L-.632 -.663 M-.454 -.51 L-.355 -.515 M-.12 -.756 L-.033 -.758 M.288 -.574 L.378 -.547 M-.87 .16 L.52 .16 L.49 .232 L-.84 .236Z',
          '#eddccc',
          0.015,
        )
        ink.end()
      } else if (scene === 2 && i % 2 === 0) {
        ink.place(x, y + size * 0.26, size * 1.14)
        ink.shape(
          'M-.45 .14 L-.47 -.715 Q-.45 -1.056 .005 -1.267 C.282 -1.13 .49 -.925 .462 -.715 L.44 .14Z M-.229 .14 L-.237 -.656 Q-.204 -.878 .005 -1.004 Q.21 -.879 .238 -.657 L.227 .14Z',
          '#b9aac5',
          0.019,
        )
        ink.shape(
          'M-.427 -.513 L-.242 -.51 M.24 -.552 L.45 -.552 M-.427 -.289 L-.239 -.278 M.233 -.261 L.45 -.277',
          '',
          0.013,
        )
        ink.end()
      } else {
        const angle = reduced ? 0.06 : Math.sin(run.age * 0.75 + i) * 0.09
        ink.place(x, height * (0.24 + Math.abs(i % 4) * 0.064), size * 0.53, angle)
        if (scene === 3) ink.star('#e7d6a6')
        else ink.kite(i % 2 ? '#c2d5d4' : '#e7c5af')
        ink.end()
      }
      ctx.restore()
    }
  }

  function towerWalls(min: number, max: number) {
    if (!lower || !upper || lower.at - 1.2 > max || upper.end + 1 < min) return
    const right = lower.to.end
    const left = tower?.[1]?.to.start ?? lower.at - 0.28
    const y = yAt(elevationAt(upper.to, upper.end) + 0.12)
    const bottom = yAt(elevationAt(lower.from, lower.at) - 0.21)
    const x = xAt(left)
    const w = xAt(right) - x
    const fade = ctx.createLinearGradient(x, 0, x + w, 0)
    fade.addColorStop(0, '#bc98b157')
    fade.addColorStop(0.42, '#ffefd67a')
    fade.addColorStop(1, '#bc98b157')
    ctx.fillStyle = fade
    ctx.fillRect(x, y, w, bottom - y)
    for (const edge of [left, right]) {
      const px = xAt(edge)
      const pillar = Math.min(h * 0.31, metres * 0.18)
      ctx.beginPath()
      ctx.roundRect(px - pillar, y, pillar * 2, bottom - y, pillar * 0.48)
      ctx.fillStyle = '#e4cdd8'
      ctx.fill()
      ctx.lineWidth = Math.max(1, h * 0.012)
      ctx.strokeStyle = '#ac89a079'
      ctx.stroke()
      line(
        [
          [px - pillar * 0.45, y + pillar],
          [px - pillar * 0.45, bottom - pillar],
        ],
        '#fff4dc',
        h * 0.021,
      )
      for (let dot = y + pillar * 1.5; dot < bottom - pillar; dot += h * 0.54)
        ink.ellipse(px + pillar * 0.35, dot, h * 0.028, h * 0.027, '#b597b096')
    }
  }

  function terrain(min: number, max: number) {
    for (const bed of path.tracks) {
      const left = Math.max(min, bed.start)
      const right = Math.min(max, bed.end)
      if (right <= left) continue
      const points: [number, number][] = []
      const count = Math.max(2, Math.ceil((right - left) * 18))
      for (let i = 0; i <= count; i++) {
        const at = mix(left, right, i / count)
        points.push([xAt(at), yAt(elevationAt(bed, at))])
      }
      const terrainZone = sheets[run.zoneIndex((bed.start + bed.end) / 2)]
      const isBook = bed.material === 'felt'
      const isShelf = isBook && !path.surface.includes(bed)
      const depth = h * (isShelf ? 0.19 : 0.35)
      const panel = new Path2D()
      panel.moveTo(...points[0])
      for (const p of points.slice(1)) panel.lineTo(...p)
      for (const [x, y] of points.slice().reverse()) panel.lineTo(x - h * 0.13, y + depth)
      panel.closePath()
      ctx.save()
      ctx.shadowColor = '#735a793e'
      ctx.shadowBlur = h * 0.11
      ctx.shadowOffsetY = h * 0.1
      ctx.fillStyle = isShelf ? '#eee2ce' : terrainZone.edge
      ctx.fill(panel)
      ctx.shadowColor = 'transparent'
      ctx.clip(panel)
      const hue = isShelf
        ? '#b396b6'
        : isBook
          ? bookCovers[path.surface.indexOf(bed) % bookCovers.length]
          : terrainZone.tint
      const seams = points.map(([x, y]): [number, number] => [x, y + h * 0.056])
      line(seams, hue, h * 0.15)
      const lo = Math.ceil(left * 7)
      const hi = right * 7
      for (let i = lo; !isBook && i < hi; i++) {
        const at = i / 7
        const x = xAt(at)
        const y = yAt(elevationAt(bed, at))
        line(
          [
            [x, y + h * 0.2],
            [x - h * 0.07, y + h * (0.245 + (i % 3) * 0.04)],
          ],
          '#8066874c',
          h * 0.014,
        )
      }
      if (isBook && !isShelf) {
        for (const inset of [0.185, 0.265]) {
          line(
            points.map(([x, y]) => [x, y + h * inset]),
            '#a7958655',
            h * 0.013,
          )
        }
      }
      for (const mark of rubbings.values()) {
        if (mark.bed !== bed || mark.at < left - 0.4 || mark.at > right + 0.4) continue
        const x = xAt(mark.at)
        const y = yAt(mark.height)
        for (let i = 0; i < 6; i++) {
          line(
            [
              [x - h * (0.23 + i * 0.024), y + h * (0.105 + i * 0.029)],
              [x + h * (0.31 - i * 0.024), y + h * (0.05 + i * 0.029)],
            ],
            mark.color + '82',
            h * 0.027,
          )
        }
      }
      ctx.restore()
      ctx.strokeStyle = '#6d586e'
      ctx.lineWidth = Math.max(1.3, h * 0.018)
      ctx.lineJoin = 'round'
      ctx.stroke(panel)
    }
  }

  function nextShelf() {
    const step = run.nextWallHop
    if (!step) return
    const y = yAt(elevationAt(step.to, step.end))
    const x = xAt(step.end)
    const cx = xAt(step.at)
    const cy = yAt(elevationAt(step.from, step.at))
    ctx.save()
    const hint = ctx.createRadialGradient(x, y - h * 0.14, 0, x, y - h * 0.14, h * 0.61)
    hint.addColorStop(0, '#fff1acbd')
    hint.addColorStop(1, '#fff4c200')
    ctx.fillStyle = hint
    ctx.fillRect(x - h * 0.61, y - h * 0.75, h * 1.22, h * 1.22)
    const half = Math.min((step.to.end - step.to.start) * metres * 0.34, h * 0.39)
    line(
      [
        [x - half, y],
        [x + half, y],
      ],
      '#537c72',
      h * 0.043,
    )
    line(
      [
        [x - half, y - h * 0.023],
        [x + half, y - h * 0.023],
      ],
      '#c6e3b8',
      h * 0.018,
    )
    ctx.setLineDash([h * 0.052, h * 0.071])
    ctx.beginPath()
    ctx.moveTo(mix(cx, x, 0.25), mix(cy, y, 0.25) - h * 0.38)
    ctx.quadraticCurveTo(mix(cx, x, 0.6), y - h * 0.63, x - 0.18 * (x - cx), y - h * 0.26)
    ctx.strokeStyle = '#779586'
    ctx.lineWidth = h * 0.023
    ctx.stroke()
    ctx.setLineDash([])
    const bob = reduced ? 0 : Math.sin(run.age * 4) * h * 0.045
    ink.place(x, y - h * 0.32 + bob, h * 0.38)
    ink.shape(
      'M-0.35 -0.19 L-0.12 -0.19 L-0.12 -0.54 L0.12 -0.54 L0.12 -0.19 L0.35 -0.19 L0 0.21Z',
      '#aaca9f',
      0.058,
      '#537c72',
    )
    ink.end()
    ctx.restore()
  }

  function doodles(min: number, max: number) {
    for (let i = Math.max(2, Math.ceil(min)); i < max && i < path.length - 2; i++) {
      const at = i + 0.38
      const bed = run.trackAt(at)
      if (!bed || i % 3 === 1 || path.brambles.some(([a, b]) => at > a - 0.65 && at < b + 0.32))
        continue
      if (path.checkpoints.some((flag) => Math.abs(at - flag) < 0.59)) continue
      if (path.gifts.some((gift) => Math.abs(gift.at - at) < 0.36)) continue
      ink.place(xAt(at), yAt(elevationAt(bed, at)), h * (0.44 + (i % 2) * 0.153), (i % 3) * 0.085)
      ink.flower(i % 2 ? '#eec2a9' : '#f0d58e')
      ink.end()
    }
    for (const at of path.checkpoints.slice(1)) {
      if (at < min || at > max) continue
      const passed = run.checkpoint >= at
      ink.place(xAt(at), yAt(floorAt(at)), h * 0.85)
      ink.shape(
        'M0 0 L.023 -.899 M.023 -.831 Q.197 -.918 .448 -.778 L.465 -.515 Q.237 -.642 .012 -.54Z',
        passed ? '#e6b7bf' : '#f9ebd5',
        0.027,
      )
      ink.place(0.231, -0.716, 0.178)
      ink.star(passed ? '#f6cf68' : '#eadcca')
      ink.end()
      ink.end()
    }
    path.gifts.forEach(({ at, elevation, kind }, index) => {
      if (at < min || at > max || run.collected.has(run.giftKey(index))) return
      const dy = reduced ? 0 : Math.sin(run.age * 3.8 + at) * h * 0.036
      ink.place(xAt(at), yAt(elevation) - h * 0.36 + dy, h * 0.37)
      ink.ellipse(0, 0, 0.63, 0.57, '#fff0b8')
      ink.gift(kind)
      ink.end()
    })
    for (const secret of path.secrets) {
      if (secret.at < min || secret.at > max || run.secrets.has(secret.kind)) continue
      ink.place(xAt(secret.at), yAt(secret.elevation) - h * 0.46, h * 0.31)
      ink.star()
      ink.end()
    }
  }

  function spikes(min: number, max: number) {
    for (const [start, end, tall, bed] of path.brambles) {
      if (end < min || start > max) continue
      const at = (start + end) / 2
      const w = xAt(end) - xAt(start)
      const base = yAt(elevationAt(bed, at))
      const slope = Math.atan2(yAt(elevationAt(bed, end)) - yAt(elevationAt(bed, start)), w)
      const rise = tall * vertical
      ink.place(xAt(at), base, rise, slope)
      ctx.scale(w / rise, 1)
      ink.shape('M-.58 -.036 L.58 -.036 L.58 .19 L-.58 .19Z', '#934150', 0.027, '#683745')
      ink.shape(
        'M-.46 .145 L-.29 .012 M-.14 .145 L.03 .012 M.18 .145 L.35 .012',
        '',
        0.042,
        '#ffdfb3',
      )
      ink.shape(
        'M-.51 -.045 L-.342 -.685 Q-.328 -.717 -.309 -.685 L-.119 -.045Z M.085 -.045 L.308 -.71 Q.326 -.744 .344 -.702 L.51 -.045Z',
        '#d96f70',
        0.038,
        '#753a4b',
      )
      ink.shape(
        'M-.253 -.047 L-.024 -.959 Q-.007 -.999 .012 -.959 L.243 -.047Z',
        '#ed896e',
        0.039,
        '#753a4b',
      )
      ink.shape('M.015 -.879 L.222 -.074 L.024 -.074Z', '#ba53634d', 0)
      ink.shape('M-.159 -.316 L-.047 -.749 M.316 -.576 L.218 -.285', '', 0.031, '#ffe4bb')
      ink.end()
    }
  }

  function bridges(min: number, max: number) {
    const ride = run.travel
    for (const bridge of path.motions ?? []) {
      if (bridge.end < min || bridge.at > max) continue
      const live = ride?.kind === 'fold' && ride.motion?.from === bridge.from
      const returning = ride?.kind === 'fold' && ride.motion?.from === bridge.to
      const travelling = live || returning
      const progress = travelling ? run.travelProgress : 0
      if (progress >= 0.73) openedBridges.add(bridge)
      const opened = openedBridges.has(bridge)
      const unfolding = Math.max(progress, smooth(progress / 0.73))
      const unfold = opened || (travelling && reduced) ? 1 : travelling ? unfolding : 0.15
      const start = returning ? bridge.end : bridge.at
      const end = returning ? bridge.at : bridge.end
      let prevX = xAt(start)
      let prevY = yAt(elevationAt(returning ? bridge.to : bridge.from, start)) + h * 0.07
      for (let i = 1; i <= 12; i++) {
        const t = i / 12
        const x = xAt(mix(start, end, t * unfold))
        const travelled = t * unfold
        const rise =
          mix(
            elevationAt(bridge.from, bridge.at),
            elevationAt(bridge.to, bridge.end),
            smooth(returning ? 1 - travelled : travelled),
          ) +
          Math.sin(Math.PI * travelled) * (travelling || opened ? bridge.arc : 0)
        const y = yAt(rise) + (i % 2 ? h * 0.2 * (1 - unfold) : -h * 0.11 * (1 - unfold))
        ctx.beginPath()
        ctx.moveTo(prevX, prevY)
        ctx.lineTo(x, y)
        ctx.lineTo(x - h * 0.16, y + h * 0.34)
        ctx.lineTo(prevX - h * 0.16, prevY + h * 0.34)
        ctx.closePath()
        ctx.fillStyle = i % 2 ? '#eaccb6' : '#ddcadb'
        ctx.fill()
        ctx.strokeStyle = graphite
        ctx.lineWidth = Math.max(1, h * 0.017)
        ctx.stroke()
        prevX = x
        prevY = y
      }
    }
  }

  function updateChalk() {
    const bed = run.footing
    const running = run.phase === 'running' || run.phase === 'travel'
    if (bed && !wasGrounded && running) {
      const at = run.position
      rubbings.set(Math.round(at / 0.24), { at, height: run.altitude, color: colorAt(at), bed })
    }
    if (bed || !running) ribbon.length = 0
    const last = ribbon.at(-1)
    if (
      !bed &&
      running &&
      !reduced &&
      (!last || Math.hypot(last.at - run.position, last.height - run.altitude - 0.033) > 0.062)
    ) {
      ribbon.push({ at: run.position, height: run.altitude + 0.033 })
      if (ribbon.length > 19) ribbon.shift()
    }
    wasGrounded = !!bed
  }

  function chalkTrail() {
    ribbon.forEach(({ at, height: lift }, i) => {
      if (i % 2) return
      ink.ellipse(xAt(at), yAt(lift), h * (0.021 + i * 0.0015), h * 0.017, colorAt(at) + '8a')
    })
  }

  function runner(canopy: number) {
    const x = xAt(run.position)
    const feet = yAt(run.altitude)
    const saving = run.phase === 'oops'
    const rise = reduced ? 0 : Math.max(h * 0.94, feet - height * 0.59) * canopy
    const ride = run.travel?.kind === 'fold' ? run.travel : null
    const footing = run.footing
    const floor = (offset: number) => {
      const at = run.position + offset / metres
      if (footing) return yAt(elevationAt(footing, at))
      if (!ride) return feet
      const t = clamp((at - ride.from.at) / (ride.to.at - ride.from.at))
      return yAt(mix(ride.from.y, ride.to.y, smooth(t)) + Math.sin(Math.PI * t) * ride.arc)
    }
    let bank = 0
    if (!reduced && saving) bank = Math.sin(run.rewindProgress * Math.PI) * 0.086
    if (!reduced && ride) {
      const t = run.travelProgress
      const angle = Math.atan2(floor(h * 0.08) - floor(-h * 0.08), h * 0.16)
      bank = Math.max(-0.53, Math.min(0.53, angle)) * smooth(t / 0.14) * smooth((1 - t) / 0.13)
    }
    if (saving && !reduced && run.phaseAge < INFLATE_SECONDS) {
      const t = clamp(run.phaseAge / INFLATE_SECONDS)
      ctx.save()
      ctx.globalAlpha *= 1 - t
      for (const [index, side] of [-1, 1, 0].entries()) {
        ink.place(
          x + side * h * (0.22 + 0.52 * t),
          feet - h * (0.19 + 0.29 * index + 0.24 * t),
          h * 0.13,
          side * (0.2 + t),
        )
        ink.star('#f4cb85')
        ink.end()
      }
      ctx.restore()
    }
    drawHero({
      x,
      feet: feet - rise,
      height: h,
      facing: run.facing,
      distance: run.strideDistance,
      time: run.age,
      running: run.phase === 'running' && run.moving,
      airborne: !(footing || ride) || canopy > 0.1,
      reduced,
      canopy,
      bank,
      mood: saving && canopy < 0.46 ? 'startled' : run.phase === 'finish' ? 'happy' : undefined,
      floorAt: ride ? () => feet : footing && canopy <= 0.1 ? floor : undefined,
    })
  }

  function paperFinale(at: number) {
    const fx = xAt(at)
    if (fx > width + h * 3) return
    const ground = yAt(floorAt(at))
    const finished = run.phase === 'finish'
    const lift = finished ? (reduced ? 1 : smooth(run.phaseAge / 0.86)) : 0
    const ry = Math.max(ground - h * 1.85, height * 0.25)
    const light = ctx.createRadialGradient(fx, ry, h * 0.1, fx, ry, h * 2.4)
    light.addColorStop(0, '#ffd98dcc')
    light.addColorStop(1, '#ffeac500')
    ctx.save()
    ctx.globalAlpha = 0.21 + 0.69 * lift
    ctx.fillStyle = light
    ctx.fillRect(fx - h * 2.4, ry - h * 2.4, h * 4.8, h * 4.8)
    ctx.restore()
    for (let i = 0; i < 11; i++) {
      const angle = (i * Math.PI * 2) / 11
      const radius = h * mix(0.57, 1.75 + (i % 3) * 0.29, lift)
      ink.place(
        fx + Math.cos(angle) * radius,
        ry + Math.sin(angle) * Math.min(radius * 0.63, ry - height * 0.108),
        h * (0.15 + (i % 4) * 0.059),
        angle,
      )
      ink.star(pencilColors[i % pencilColors.length])
      ink.end()
    }
    ink.place(fx, ry + h * mix(0.32, 0, lift), h * 1.15, 0.09)
    ink.star(lift > 0.75 ? '#f1ca84' : '#efe4d1')
    ink.end()
    const size = Math.min(h, width * 0.16)
    const flight = finished ? run.giftFlight : null
    const friends = finaleFriends.map((friend, i) => {
      const offset = ((i - 1) * size * 1.08) / metres
      const x = xAt(at + offset)
      const foot = yAt(floorAt(at + offset))
      const cheer = clamp(run.cheers[i] / 1.1)
      const hop = reduced ? 0 : Math.sin(cheer * Math.PI) * size * 0.18
      const y = foot - hop
      const catching = flight?.friend === i && flight.age >= GIFT_FLIGHT_SECONDS * 0.65
      ink.ellipse(x, foot + size * 0.013, size * 0.41, size * 0.055, '#6f58712b')
      ink.place(x, y, size)
      friend.draw(catching ? 'bite' : cheer > 0 ? 'joy' : 'smile')
      ink.end()
      if (cheer > 0 && !reduced) {
        ctx.save()
        ctx.globalAlpha *= Math.sin(cheer * Math.PI)
        ink.place(x + size * 0.38, y - size * 1.02, size * 0.21, 0.18)
        ink.star('#f5d98e')
        ink.end()
        ctx.restore()
      }
      return { x, y: y + size * friend.mouth }
    })
    if (flight) {
      const t = clamp(flight.age / GIFT_FLIGHT_SECONDS)
      const target = friends[flight.friend]
      const y =
        mix(ground - h * 0.48, target.y, t) - (reduced ? 0 : Math.sin(t * Math.PI) * h * 0.69)
      ink.place(mix(xAt(run.position) + h * 0.22, target.x, t), y, h * 0.32, reduced ? 0 : t * 0.53)
      ink.gift(flight.kind)
      ink.end()
    }
  }

  function surprise() {
    if (!run.effect) return
    const since = run.effect.age
    ctx.save()
    ctx.globalAlpha = smooth(since / 0.3) * smooth((3.05 - since) / 0.52)
    for (let i = 0; i < 5; i++) {
      const time = reduced ? 0 : since
      const x = width * 0.54 + h * ((i - 2) * 0.69 + time * 0.14)
      const y = height * 0.3 + Math.sin(time * 1.9 + i) * h * 0.35
      ink.place(x, y, h * (0.4 + (i % 3) * 0.15), i * 0.14)
      if (run.effect.kind === 'paperBird') ink.bird(pencilColors[i] + 'd5')
      else ink.star(pencilColors[i])
      ink.end()
    }
    ctx.restore()
  }

  function progress(safeTop: number) {
    const span = Math.min(width * (width < 420 ? 0.19 : 0.34), 231)
    const left = (width - span) / 2
    const y = safeTop + (height < 430 ? 27 : 37)
    const at = (distance: number) => left + (span * distance) / path.length
    const hop = run.nextWallHop ?? run.travel?.motion
    const climbIndex = tower?.findIndex((step) => step === hop) ?? -1
    const distance =
      lower && upper && tower && climbIndex >= 0
        ? mix(lower.at, upper.end, (climbIndex + run.travelProgress) / tower.length)
        : run.position
    line(
      [
        [left, y],
        [left + span, y],
      ],
      '#8d729680',
      7,
    )
    line(
      [
        [left, y],
        [left + span, y],
      ],
      '#f8e5d8',
      4.5,
    )
    line(
      [
        [left, y],
        [at(distance), y],
      ],
      '#a66984',
      3,
    )
    for (const flag of path.checkpoints.slice(1))
      ink.ellipse(at(flag), y, 2.3, 2.3, flag <= run.checkpoint ? '#c16d80' : '#8e789f')
    ink.ellipse(at(distance), y, 4.1, 4.1, graphite)
  }

  function headerSpace(safeTop: number) {
    const bottom = safeTop + Math.min(height * 0.18, 104)
    const wash = ctx.createLinearGradient(0, 0, 0, bottom)
    wash.addColorStop(0, sheets[sheet].sky)
    wash.addColorStop(0.34, sheets[sheet].sky + 'df')
    wash.addColorStop(1, sheets[sheet].sky + '00')
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, width, bottom)
  }

  return (w: number, v: number, reducedMotion: boolean, safeTop: number) => {
    if (w < 1 || v < 1) return
    width = w
    height = v
    metres = width / (width / height < 0.8 ? 4.67 : 5.67)
    vertical = Math.min(height, width * 1.36)
    h = Math.min(vertical * 0.172, width * 0.175, 142)
    reduced = reducedMotion
    camera = run.position
    const rewinding = run.phase === 'oops'
    const t = run.rewindProgress
    const canopy = rewinding
      ? reduced
        ? Number(run.phaseAge >= INFLATE_SECONDS && t < 0.86)
        : smooth(run.phaseAge / INFLATE_SECONDS) * (1 - smooth((t - 0.71) / 0.29))
      : 0
    anchor = run.phase === 'finish' ? 0.24 : run.mode === 'manual' ? 0.5 : 0.22
    if (lower && upper) {
      const focus =
        smooth((camera - lower.at + 3.15) / 2.8) * (1 - smooth((camera - upper.end - 0.35) / 2.45))
      anchor = mix(anchor, 0.49 + ((camera - (lower.at + upper.end) / 2) * metres) / width, focus)
    }
    if (!reduced) anchor += Math.sin(t * Math.PI) * canopy * 0.11
    sheet = run.zoneIndex(camera)
    sheetBlend = sheet === 0 ? 1 : smooth((camera - path.zones[sheet].at) / 1.45)
    const min = camera - (width * 0.62) / metres - 1
    const max = camera + width / metres + 1.4
    page()
    if (sheetBlend < 1) backdrop(sheet - 1, 1 - sheetBlend)
    backdrop(sheet, sheetBlend)
    towerWalls(min, max)
    updateChalk()
    terrain(min, max)
    bridges(min, max)
    chalkTrail()
    doodles(min, max)
    spikes(min, max)
    nextShelf()
    if (path.finale) paperFinale(path.finale.at)
    surprise()
    runner(canopy)
    headerSpace(safeTop)
    progress(safeTop)
  }
}
