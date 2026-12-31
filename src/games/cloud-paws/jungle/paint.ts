import { flags, milestones } from './trail'
import { entrance, exit, ride, ridePose, delay } from './coaster'
import { shower } from './shower'
import { clamp, mix, smooth } from '../course'
import { stageDrawing } from '../drawing'
import { createHeroRig } from '../hero'
import type { Art } from './art'
import { Journey, players } from './journey'

const blue = '#48cdf5',
  red = '#ff7560'
const pi = Math.PI
const { sin, cos } = Math

export function painter(canvas: HTMLCanvasElement, art: Art, run: Journey) {
  const c = canvas.getContext('2d', { alpha: false })!
  const drawing = stageDrawing(c, art)
  const { thread, contactShadow } = drawing
  const bunny = createHeroRig(c, drawing)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let w = 0,
    h = 0,
    ground = 0,
    eye = 0,
    t = 0
  const screen = (at: number) => (at - eye) * 100 + w / 2

  function image(key: keyof Art, x: number, y: number, size: number, angle = 0, anchor = 1) {
    const img = art[key],
      width = (size * img.naturalWidth) / img.naturalHeight
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.drawImage(img, -width / 2, -size * anchor, width, size)
    c.restore()
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string, angle = 0) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, angle, 0, pi * 2)
    c.fillStyle = color
    c.fill()
  }
  function box(x: number, y: number, width: number, height: number, r: number, color: string) {
    c.beginPath()
    c.roundRect(x, y, width, height, r)
    c.fillStyle = color
    c.fill()
  }
  function rope(x: number, y: number, X: number, Y: number, width = 7) {
    thread(
      [
        [x, y],
        [X, Y],
      ],
      '#693c29',
      width + 2,
    )
    thread(
      [
        [x, y],
        [X, Y],
      ],
      '#d69d54',
      width,
    )
    c.setLineDash([1, width * 0.84])
    thread(
      [
        [x, y],
        [X, Y],
      ],
      '#ffe4a5',
      width * 0.42,
    )
    c.setLineDash([])
  }
  function heart(x: number, y: number, size: number) {
    c.save()
    c.translate(x, y)
    c.scale(size, size)
    c.beginPath()
    c.moveTo(0, 1)
    c.bezierCurveTo(-2, -0.43, -0.5, -1.32, 0, -0.55)
    c.bezierCurveTo(0.5, -1.32, 2, -0.43, 0, 1)
    c.fillStyle = '#fa506b'
    c.fill()
    oval(-0.47, -0.43, 0.19, 0.1, '#fff1ce', -0.7)
    c.restore()
  }
  function key(x: number, y: number, color: string) {
    c.save()
    c.translate(x, y)
    c.rotate(-0.68)
    thread(
      [
        [0, -4],
        [0, 18],
        [10, 18],
      ],
      '#854627',
      10,
    )
    thread(
      [
        [0, -4],
        [0, 18],
        [10, 18],
      ],
      '#ffce48',
      7,
    )
    oval(0, -8, 13, 13, '#af5932')
    oval(0, -9, 12, 12, '#ffe676')
    oval(0, -9, 7, 7, color)
    oval(-2, -12, 3, 2, '#fffae4')
    c.restore()
  }
  function leaf(x: number, y: number, size: number, angle: number, color: string) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    oval(0, -size * 0.5, size * 0.23, size * 0.56, color)
    thread(
      [
        [0, 0],
        [0, -size * 0.91],
      ],
      '#edffae4d',
      size * 0.035,
    )
    c.restore()
  }
  function bushes() {
    // Test the original world anchor, never a screen-to-world round trip:
    // a flower on a bank boundary must not change sides as the camera pans.
    for (let j = Math.floor(atScreen(-100) / 1.25); j * 1.25 < atScreen(w + 100); j++) {
      const at = j * 1.25,
        x = screen(at)
      if (!trail.cuts.some(([a, b]) => at >= a - 0.22 && at < b + 0.22)) {
        const size = 38 + 21 * sin(j * 71)
        for (let i = -2; i <= 2; i++)
          leaf(
            x,
            level(at) + 3,
            size * (1 + 0.24 * cos(j + i)),
            i * 0.62 + 0.05 * sin(t + j),
            ['#236953', '#338755', '#78ae3c', '#459654', '#27744f'][i + 2],
          )
        if (j % 3 === 0) image('flower', screen(at + 0.21), level(at + 0.21) + 4, 44, 0.22)
      }
      const length = 50 + 40 * cos(j * 8)
      const top = -ground
      thread(
        [
          [x, top],
          [x + 5, top + length],
        ],
        '#3b7945',
        5,
      )
      for (let i = 0; i < 5; i++)
        leaf(
          x + 3,
          top + length * (i / 5),
          28 + 10 * sin(i + j),
          (i % 2 ? 1 : -1) * 2.36 + 0.08 * sin(t + i),
          '#226752',
        )
    }
  }
  let trail = run.trail
  const level = (at: number) => -100 * trail.elevation(at)
  const atScreen = (x: number) => eye + (x - w / 2) / 100
  // Reuse one sampled contour for the soil, grass, shadow and blanket stitch.
  function ribbon(a: number, b: number, top: number, bottom: number, fill: string | CanvasPattern) {
    if (b <= a) return
    c.beginPath()
    for (let x = a; x < b; x += 7) c.lineTo(x, level(atScreen(x)) + top)
    c.lineTo(b, level(atScreen(b)) + top)
    c.lineTo(b, level(atScreen(b)) + bottom)
    for (let x = b; x > a; x -= 7) c.lineTo(x, level(atScreen(x)) + bottom)
    c.lineTo(a, level(atScreen(a)) + bottom)
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  const earth = c.createPattern(art.earth, 'repeat')!
  const grass = c.createPattern(art.grass, 'repeat')!
  function bank(a: number, b: number) {
    a = Math.max(-10, a)
    b = Math.min(w + 10, b)
    if (a >= b) return
    const mat = new DOMMatrix().translate(screen(0) % 256, 0)
    earth.setTransform(mat.scale(256 / art.earth.width))
    grass.setTransform(mat.scale(256 / art.grass.width))
    ribbon(a, b, 0, h, earth)
    ribbon(a, b, 38, h, '#39183588')
    ribbon(a, b, 34, 59, '#36183366')
    ribbon(a, b, -7, 51, grass)
    ribbon(a, b, 29, 51, '#27432042')
    ribbon(a, b, -6, 0, '#fffbad65')
    c.beginPath()
    for (let x = a; x <= b; x += 6) c.lineTo(x, level(atScreen(x)) + 43)
    c.setLineDash([6, 7])
    c.strokeStyle = '#fff6b9bf'
    c.lineWidth = 2
    c.stroke()
    c.setLineDash([])
  }
  function lagoon() {
    const water = c.createLinearGradient(0, 40, 0, h - ground + 100)
    water.addColorStop(0, '#179895')
    water.addColorStop(1, '#103751')
    c.fillStyle = water
    c.fillRect(0, 54, w, h)
    for (let j = 0; j < w / 7; j++) {
      const x = (j * 157 + t * 9) % w
      oval(x, 68 + ((j * 29) % 149) + sin(t * 3 + j) * 3, 8 + 5 * cos(j + t), 1.6, '#e1fff885')
    }
  }
  function landscape() {
    lagoon()
    bushes()
    let start = -20
    const [l, r] = trail.bridge
    for (const [a, b] of trail.cuts) {
      bank(start, screen(a))
      start = screen(b)
    }
    bank(start, w + 20)
    if (!trail.trip && screen(l) < w && screen(r) > 0) {
      for (let j = 0; j < 15; j++) {
        const at = l + j * 0.4,
          x = screen(at),
          y = level(at)
        c.save()
        c.translate(x, y)
        c.rotate(Math.atan2(level(at + 0.4) - y, 40))
        box(-2, -9, 45, 63, 6, '#63382d')
        box(-2, -9, 44, 54, 5, j % 2 ? '#d99048' : '#ebac61')
        box(0, -7, 36, 4, 2, '#ffdc87')
        oval(20, 35, 4, 3, '#743c2d')
        c.restore()
        if (j % 5 === 0) rope(x, y - 73, x, y - 4, 11)
        const rail = (k: number) => level(l + k * 0.4) - 64 + 21 * Math.abs(sin((k * pi) / 5))
        rope(x, rail(j), x + 40, rail(j + 1), 5)
      }
    }
    for (let j = Math.floor(atScreen(0)) - 1; j < atScreen(w) + 1; j++) {
      if (trail.coaster(j) || trail.overWater(j) || (j >= l && j < r)) continue
      const x = screen(j),
        y = level(j)
      if (j % 3 === 1) image('flower', x, y + 71, 38, 0.25)
      if (trail.trip === 'mushrooms' && j % 2 === 0) {
        image('mushroom', x, y + 3, 66 + 16 * sin(j * 8))
        image('mushroom', x + 32, y + 2, 34, 0.16)
      } else if (j % 5 === 2 && !trail.snakes.some((at) => Math.abs(at - j) < 0.55))
        image('mushroom', x, y + 1, 42)
      for (let k = -2; k <= 2; k++)
        leaf(x, h - ground + 16, 54 + 28 * sin(j * 5 + k), k * 0.57, k % 2 ? '#164f46' : '#24614b')
    }
    for (const [a, b] of trail.branches) {
      if (screen(a) > w || screen(b) < 0) continue
      const count = Math.ceil((b - a) / 1.6),
        step = (b - a) / count
      for (let j = 0; j < count; j++) {
        const at = a + j * step
        const x = screen(at),
          y = -100 * trail.branchHeight(at)
        c.drawImage(art.branch, x - 5, y - 5, step * 100 + 10, 53)
        image('spark', x + step * 50, y - 23 + sin(t * 4 + j) * 4, 17, 0.15)
      }
    }
    for (const at of trail.trip ? [trail.start, trail.end] : flags) {
      const x = screen(at)
      if (x < -100 || x > w + 60) continue
      image('flag', x, level(at) + 4, 80, 0.04 * sin(t * 5))
      if (run.checkpoint === at && !run.rescue && at > 0)
        burst(x, level(at) - 63, (run.progress - at) / 1.35)
    }
    if (trail.trip === 'toucan' || trail.trip === 'coaster') {
      const birds =
        trail.trip === 'coaster' ? [29.6, 32.7, exit + 1.6] : [2.8, 5, 8.3, 10.6, 13.1, 15.7]
      for (const at of birds) {
        if (Math.abs(screen(at) - w / 2) > w / 2 + 90) continue
        const perch = Math.max(trail.branchHeight(at), trail.elevation(at))
        image(
          'toucan',
          screen(at),
          -100 * perch - 4 - 34 * Math.abs(sin(t * 3 + at)),
          63,
          0.14 * sin(t * 4 + at),
        )
      }
    }
    for (const [a] of trail.gaps) {
      if (screen(a) < -50 || screen(a) > w + 80) continue
      for (let j = 0; j < 3; j++)
        image('spark', screen(a) - 45 + j * 29, -43 - j * 31 + 4 * sin(t * 6 + j), 18 + j * 3, 0.1)
    }
  }

  // Sky effects sit behind the vines, rails and riders. Anchor each volley
  // to the flight clock so slow devices see the same show at the same apex.
  function fireworks(time: number) {
    if (reduced) return
    c.save()
    c.lineCap = 'round'
    for (const [i, arc] of ride.launches.entries()) {
      for (let j = 0; j < 3; j++) {
        const age = time - arc[0].time + 0.12 - j * 0.32
        if (age <= 0 || age > 1.15) continue
        const x = w * [0.27, 0.77, 0.48][j]
        const y = h * [0.28, 0.25, 0.19][j]
        const ink = ['#ff6999', '#60f7ff', '#ffcf46'][(i + j) % 3]
        const phase = age / 1.15
        const radius = 118 * (1 - (1 - phase) ** 3)
        c.globalAlpha = 1 - phase ** 2
        for (let k = 0; k < 22; k++) {
          const angle = (k * pi) / 11 + i + j
          const r = radius * (k % 2 ? 0.62 : 1)
          const dx = r * cos(angle),
            dy = r * sin(angle)
          const fall = 69 * phase ** 2
          const tail = 0.56 + 0.4 * phase
          c.beginPath()
          c.moveTo(x + dx * tail, y + dy * tail + fall * tail * tail)
          c.quadraticCurveTo(
            x + (dx * (1 + tail)) / 2,
            y + (dy * (1 + tail)) / 2 + fall * tail,
            x + dx,
            y + dy + fall,
          )
          c.lineWidth = 5
          c.strokeStyle = ink
          c.stroke()
          oval(x + dx, y + dy + fall, 3, 3, '#fffbd5')
          if (k % 5 === 0) image('spark', x + dx, y + dy + fall, 15, angle + age, 0.5)
        }
      }
    }
    c.restore()
  }

  function coaster(front: boolean) {
    if (!trail.hasRide || screen(exit) < -90 || screen(entrance) > w + 90) return
    c.save()
    c.lineCap = 'butt'
    c.lineJoin = 'round'
    for (const [index, tube] of ride.tubes.entries()) {
      const start = tube[0],
        end = tube[tube.length - 1]
      if (screen(start.x) > w + 90 || screen(end.x) < -90) continue
      // The two rails are normal offsets from the centreline, even upside down.
      function stripe(offset: number, width: number, ink: string) {
        c.beginPath()
        for (const p of tube) {
          c.lineTo(screen(p.x) - sin(p.angle) * offset, -100 * p.y - 22 + cos(p.angle) * offset)
        }
        c.strokeStyle = ink
        c.lineWidth = width
        c.stroke()
      }
      if (!front) {
        stripe(0, 115, '#11516ac9')
        stripe(0, 105, index % 2 ? '#4ad7bfb0' : '#5acbeeb0')
        stripe(33, 31, '#104f7640')
        stripe(-48, 5, '#deffffc7')
        stripe(49, 5, '#ffeb9c')
        c.setLineDash([6, 12])
        stripe(41, 3, '#e7ffffaf')
        c.setLineDash([])
      } else {
        stripe(-36, 10, '#e9ffff45')
        stripe(-45, 2, '#ffffffbc')
        stripe(46, 3, '#fff6b4af')
      }
      for (const endPoint of [start, end]) {
        c.save()
        c.translate(screen(endPoint.x), -100 * endPoint.y - 22)
        c.rotate(endPoint.angle)
        if (!front) oval(0, 0, 18, 55, '#0f465e8c')
        c.beginPath()
        c.ellipse(0, 0, 17, 57, 0, front ? -pi / 2 : pi / 2, front ? pi / 2 : 1.5 * pi)
        c.strokeStyle = '#874731'
        c.lineWidth = 16
        c.stroke()
        c.strokeStyle = '#ffb942'
        c.lineWidth = 11
        c.stroke()
        c.strokeStyle = '#fff3ad'
        c.lineWidth = 3
        c.stroke()
        c.restore()
      }
    }
    if (!front) {
      for (const arc of ride.launches) {
        if (screen(arc[0].x) > w || screen(arc[arc.length - 1].x) < 0) continue
        for (let k = 9; k < arc.length; k += 10) {
          const p = arc[k]
          if (run.rideTime !== null) {
            const since = run.rideTime + delay(run.rideTime) - p.time
            if (since >= 0) {
              if (k === 49 && !reduced) burst(screen(p.x), -100 * p.y - 22, since / 0.65)
              continue
            }
          }
          const shimmer = sin(t * 8 - k * 0.12)
          image(
            k === 49 ? 'star' : 'spark',
            screen(p.x),
            -100 * p.y - 22,
            (k === 49 ? 36 : 16) + 4 * shimmer,
            0.18 * shimmer,
            0.5,
          )
        }
      }
      if (run.rideTime !== null) {
        for (const i of players) {
          const time = run.rideTime + i * delay(run.rideTime)
          for (let j = 1; j <= 9; j++) {
            const pose = ridePose(time - j * 0.023)
            if (pose.kind === 'approach') continue
            const r = 8 - j * 0.7
            c.globalAlpha = (1 - j / 10) * 0.85
            oval(screen(pose.x), -100 * pose.y - 22, r, r, i ? red : blue)
          }
        }
      }
    }
    c.restore()
  }
  function tubes(front: boolean) {
    coaster(front)
    for (const [a, b] of trail.pipes) {
      if (screen(a) > w + 50 || screen(b) < -50) continue
      const line = (offset: number, width: number, color: string) => {
        c.beginPath()
        for (let x = screen(a); x < screen(b); x += 4) c.lineTo(x, level(atScreen(x)) + offset)
        c.lineTo(screen(b), level(b) + offset)
        c.strokeStyle = color
        c.lineWidth = width
        c.lineCap = 'butt'
        c.stroke()
      }
      if (!front) {
        ribbon(screen(a), screen(b), -93, 46, '#135571ac')
        ribbon(screen(a), screen(b), -86, 38, '#74eeff80')
        line(40, 7, '#ffe687')
        for (const at of [a, b]) {
          oval(screen(at), level(at) - 23, 17, 67, '#14455187')
        }
        continue
      }
      line(-87, 7, '#c5fcffca')
      line(-72, 9, '#eeffff38')
      line(34, 5, '#9cffffda')
      for (const at of [a, b]) {
        const x = screen(at),
          y = level(at) - 23
        c.beginPath()
        c.ellipse(x, y, 17, 67, 0, -pi / 2, pi / 2)
        c.strokeStyle = '#90502f'
        c.lineWidth = 15
        c.stroke()
        c.strokeStyle = '#ffc654'
        c.lineWidth = 10
        c.stroke()
        c.strokeStyle = '#fff2aa'
        c.lineWidth = 3
        c.stroke()
      }
    }
  }
  function snake(x: number, at: number) {
    const since = t - (trail.scared.get(at) ?? -Infinity)
    const crawling = trail.crawlers.includes(at)
    const rise = run.snakeRise(at)
    const points: [number, number][] = []
    c.save()
    if (crawling) {
      const head = run.snakeX(at)
      c.translate(x, 7)
      c.scale(rise, rise)
      c.translate(-x, -7)
      for (let j = 0; j <= 24; j++) {
        const f = 1 - j / 24
        const dx = 0.93 * f
        const dy = level(head + dx) - level(head)
        points.push([x + dx * 100, dy - 3 + 7 * sin(f * 12 + t * 9) - 11 * (1 - f) ** 6])
      }
    } else {
      oval(x, 16, 40, 12, '#73452b')
      oval(x, 14, 36, 10, '#352139')
      // The muzzle and body are fully below the lip until the friends approach.
      c.beginPath()
      c.rect(x - 75, -150, 150, 165)
      c.clip()
      const reach = (97 + sin(t * 5 + at) * 6) * rise
      for (let j = 0; j <= 20; j++) {
        const f = j / 20
        points.push([
          x + 32 * (1 - f) + 8 * sin(f * 8 + t * 4),
          19 + 55 * (1 - rise) - f * (reach * 0.62),
        ])
      }
    }
    if (rise > 0) {
      thread(points, crawling ? '#54752f' : '#793c7e', 20)
      thread(points, crawling ? '#a3c344' : '#d799db', 15)
      c.setLineDash([2, 8])
      thread(points, '#ffe19b', 7)
      c.setLineDash([])
      const [sx, sy] = points[points.length - 1]
      image(crawling ? 'green' : 'purple', sx - 5, sy + 10, 57, 0.14 * sin(t * 3))
    }
    c.restore()
    if (!crawling) {
      oval(x, 22, 34, 5, '#9abc49')
      for (const sign of [-1, 1])
        leaf(x + sign * 23, 24, 24, sign * (0.75 + 0.42 * rise), '#42843e')
    }
    if (since < 0.55) {
      burst(x, 0, since / 0.55)
      const dx = screen(run.position(1)) + 38
      for (const dy of [-1, 0, 1])
        thread(
          [
            [dx + 6, -19],
            [dx + 21 + since * 28, -19 + dy * 17],
          ],
          '#fff5cb',
          4,
        )
    }
  }
  function cage(x: number, fall: number, release: number) {
    const y = -180 * (1 - fall) - (ground + 30) * release
    contactShadow(x, 16, 102)
    image(
      release > 0.45 ? 'roar' : 'lion',
      x,
      16 - (release > 0.6 ? Math.abs(sin(t * 5)) * 15 : 0),
      157,
      sin(t * 3) * 0.035,
    )
    c.save()
    c.translate(x, y)
    for (const s of [-1, 1]) {
      rope(s * 79, -150, 0, -239)
      rope(s * 79, -151, s * 79, 18, 9)
    }
    c.save()
    c.beginPath()
    c.rect(-79, -150, 158, 168)
    c.clip()
    for (let i = -5; i <= 5; i++)
      for (const sign of [-1, 1]) {
        const a = i * 47
        rope(a, -150, a + sign * 158, 18, 3)
      }
    c.restore()
    for (const base of [-156, 12]) {
      box(-90, base, 180, 16, 7, '#7c3b22')
      box(-89, base + 1, 178, 10, 6, '#dda052')
      for (const pos of [-76, -33, 42, 76]) rope(pos, base, pos, base + 13, 5)
    }
    for (const i of players) {
      if (!run.intro && run.team[i].unlocked) continue
      const px = i ? 59 : -59
      box(px - 11, -31, 22, 29, 11, '#472948')
      box(px - 6, -26, 12, 19, 6, '#ffd575')
      box(px - 19, -17, 38, 35, 9, '#623430')
      box(px - 18, -18, 36, 32, 8, i ? red : blue)
      oval(px, -5, 5, 5, '#3b2541')
      box(px - 3, -5, 6, 12, 2, '#3b2541')
    }
    c.restore()
  }
  function intro() {
    const f = run.age
    const x = w * 0.59
    c.save()
    c.translate(x, 0)
    c.scale(1.22, 1.22)
    const hx = -295 + 140 * smooth(f / 1.35) - 340 * smooth((f - 2.65) / 1.6)
    if (f < 2.85) rope(hx + 21, -58, 0, -255, 5)
    c.save()
    c.translate(hx, 14 - Math.abs(sin(t * 8)) * 8)
    if (f > 2.7) c.scale(-1, 1)
    image('hunter', 0, 0, 137)
    c.restore()
    cage(0, smooth((f - 1.45) / 0.66), 0)
    if (f > 2.1 && f < 2.8) burst(0, 0, (f - 2.1) / 0.7)
    c.restore()
  }
  function burst(x: number, y: number, f: number) {
    if (f >= 1 || f < 0) return
    c.save()
    c.globalAlpha *= 1 - f * f
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 8,
        r = (75 + (i % 3) * 36) * Math.sqrt(f)
      image(
        i % 3 ? 'spark' : 'star',
        x + r * cos(a),
        y + r * sin(a) + f * f * 49,
        13 + (i % 4) * 5,
        f * 3,
        0.5,
      )
    }
    c.restore()
  }
  function gate(x: number, idx: number) {
    const active = run.stop === idx,
      first = idx === 0
    const open =
      run.stop > idx ? 1 : active && run.celebrating ? smooth((run.age - 0.25) / 0.39) : 0
    const bell = x + 41
    const by = -166 + open * 11 + sin(t * 3) * 3
    const ex = x + 237
    if (first) {
      contactShadow(ex, 1, 76)
      image('elephant', ex, 6, 131, 0.045 * sin(t * 3))
      if (open > 0)
        for (let i = 0; i < 24; i++) {
          const f = (t * 1.2 + i / 24) % 1
          oval(ex - 61 - f * 170, -112 - 270 * f * (1 - f) + 115 * f, 3, 6, '#abf8ff', f)
        }
    }
    if (open < 1) {
      const gx = x + 160
      rope(gx, -ground - 100, gx, -155 - open * 300, 6)
      image('gate', gx, 28 - open * (ground + 85), 203)
    }
    rope(bell, -ground - 60, bell, by - 45, 5)
    image('bell', bell, by + 22, 77, 0.09 * sin(t * 4) + open * 0.2)
    if (active && run.celebrating) burst(bell, by, (run.age - 0.58) / 0.95)
  }
  function monkey(x: number, idx: number) {
    const here = run.stop === idx,
      done = idx < run.stop
    const mx = x + 159 + sin(t * 2) * 9,
      my = -100 + cos(t * 3) * 5
    rope(mx + 7, -ground, mx + 7, my - 39)
    image('monkey', mx, my, 99, 0.08 * sin(t * 2), 0.5)
    if (done) {
      heart(mx - 42, my - 39, 13)
      return
    }
    if (!here || !run.ready) return
    const a = screen(run.position(run.lead)),
      b = screen(run.position(run.lead === 1 ? 0 : 1))
    const age = run.age
    if (run.step === 0) {
      const f = clamp(run.throwProgress)
      image('banana', mix(mx, a, f), mix(my, -84, f) - 70 * sin(pi * f), 42, 3 * f, 0.5)
    } else if (run.step === 1) {
      const f = smooth(age / 0.48)
      image('banana', mix(a, b, f), -90 - 32 * sin(pi * f), 45, 0, 0.5)
    } else {
      const f = run.celebrating ? smooth(age / 0.51) : 0
      const bx = run.celebrating ? mix(b, mx, f) : mix(b, a, smooth(age / 0.36)),
        by = -99 - 77 * sin(pi * f)
      if (f < 1) {
        c.save()
        c.translate(bx, by)
        c.rotate(0.28)
        thread(
          [
            [0, 7],
            [4, -4],
            [2, -17],
          ],
          '#fff3bf',
          15,
        )
        for (const s of [-1, 1])
          thread(
            [
              [0, 18],
              [s * 5, 2],
              [s * 17, 8],
              [s * 20, 15],
            ],
            '#ffbe25',
            8,
          )
        c.restore()
      } else {
        heart(mx - 41, my - 37, 15 + sin(t * 7) * 2)
        const k = smooth((age - 0.51) / 0.69)
        key(mix(mx, a, k), mix(my, -98, k) - 85 * sin(k * pi), run.lead ? red : blue)
        burst(a, -98, (age - 1.1) / 0.45)
      }
    }
  }
  function puppy(x: number, y: number, moving: boolean, airborne: boolean) {
    const stride = run.position(1) * 10
    c.save()
    c.translate(x, y - (moving ? Math.abs(sin(stride)) * 7 : 0))
    c.rotate(airborne ? -0.13 : moving ? cos(stride) * 0.07 : sin(t * 3) * 0.024)
    c.scale(0.25, 0.25)
    c.translate(-190, -283)
    if (airborne) {
      c.drawImage(art.dog, 0, 0)
      c.restore()
      return
    }
    // Separate the shoulder, hip and tail around their sewn joints.
    function limb(path: string, px: number, py: number, angle: number) {
      c.save()
      c.translate(px, py)
      c.rotate(angle)
      c.translate(-px, -py)
      c.clip(new Path2D(path))
      c.drawImage(art.dog, 0, 0)
      c.restore()
    }
    const swing = moving ? 0.56 * cos(stride) : 0
    limb('M54 232L99 183L170 230L97 287H43Z', 128, 212, -0.59 - swing)
    limb('M244 182H345V251H273Z', 259, 200, 0.6 - swing)
    limb('M0 0H92L106 120L132 142L82 177H0Z', 102, 146, sin(t * 12) * 0.23)
    limb(
      'M70 189L86 141L108 118L77 80L130 0H380V184L307 184L280 193L256 224L192 231L130 215Z',
      190,
      190,
      0,
    )
    limb('M0 178H60Q75 130 124 144L151 182Q138 232 74 238L38 264H0Z', 105, 171, -0.72 + swing)
    limb('M188 188L222 179L293 243L306 295H201L210 244L180 215Z', 207, 202, 0.65 + swing)
    limb('M134 98L243 0H380V184L301 184L260 217L210 178L134 144Z', 232, 155, 0.045 * sin(t * 4))
    c.restore()
  }
  function team() {
    const boost = run.ready && !run.monkey && run.stop !== 4 && run.step > 0
    const leap = boost && run.celebrating ? sin(pi * clamp(run.age / 1.18)) : 0
    for (const i of players) {
      const p = run.team[i],
        color = i ? red : blue
      const pose = run.rider(i)
      const riding = pose && pose.kind !== 'approach'
      const floor = (riding ? 17 : p.upper ? 7 : i ? 29 : 10) - 100 * p.height
      let x = screen(run.position(i))
      let lift = 0
      if (boost) {
        const mount = run.celebrating ? 1 : smooth(run.age / 0.47)
        const dismount = run.celebrating ? smooth((run.age - 0.75) / 0.46) : 0
        x = mix(
          x,
          screen(run.progress + (i === run.lead ? (i ? 0.5 : 0.32) : 0.41)),
          mount - dismount,
        )
        if (i !== run.lead) x = mix(x, screen(run.at + 0.41), leap)
        if (i !== run.lead) lift += (i ? 88 : 36) * (mount - dismount) + 57 * leap
      }
      if (run.finished) lift = Math.abs(sin(t * 5 + i)) * 20

      const y = floor - lift
      const moving = run.moving && (i === 0 || run.position(1) < run.nextFork + 0.46)
      if (run.sprint && moving && !riding)
        for (let j = 0; j < 4; j++) {
          const dx = x - 48 - ((t * 150 + j * 12) % 45)
          thread(
            [
              [dx, y - 14 - j * 12],
              [dx - 23, y - 14 - j * 12],
            ],
            '#fffbdab5',
            3,
          )
        }
      if (!p.air && !riding) {
        contactShadow(x, floor, 50)
        oval(x, floor, 34, 5, color)
      }
      if (run.rescue || run.transfer) {
        const bx = x + 6 * sin(t * 5 + i),
          by = y - 109
        rope(x, y - 40, bx, by, 3)
        image('balloon', bx, by, 76, 0.08 * sin(t * 4))
      }
      const slide = riding || trail.pipe(run.position(i))

      c.save()
      if (run.rain > 0) c.filter = 'brightness(' + (1 - run.rain * 0.29) + ') saturate(1.18)'
      if (riding) {
        c.translate(x, y - 39)
        c.rotate(pose.angle)
        c.translate(-x, 39 - y)
      } else if (slide) {
        c.translate(x, y)
        const at = run.position(i)
        c.rotate(0.33 + Math.atan2(level(at + 0.2) - level(at - 0.2), 40) * 0.55)
        c.translate(-x, -y)
      }
      if (i === 0)
        bunny(
          {
            x,
            feet: y,
            height: 82,
            distance: run.position(i),
            pixelsPerUnit: 100,
            time: t,
            running: moving && !slide,
            airborne: p.air || slide || lift > 1,
            flying: false,
            landing: 0,
            reduced,
            greeting: run.ready,
          },
          { torso: 'body', paw: 'paw', sole: 'foot', wing: 'wing', cadence: 1 },
        )
      else puppy(x, y, moving && !slide, p.air || slide || lift > 1)
      c.restore()
      if (p.stun > 0)
        for (let j = 0; j < 3; j++)
          image('star', x + 24 * cos(t * 10 + j * 2), y - 86 + 8 * sin(t * 10 + j * 2), 15)
      if (run.rain > 0)
        for (let j = 0; j < 6; j++) {
          const f = (j * 0.39 + t * 1.8) % 1
          oval(
            x + 28 * sin(j * 4),
            y - 54 + 58 * f,
            2,
            4,
            'rgba(168,241,255,' + run.rain * (1 - f) + ')',
          )
        }
      if (run.jumpHint(i)) {
        const cy = y - 96 + 4 * sin(t * 10)
        thread(
          [
            [x - 10, cy],
            [x, cy - 11],
            [x + 10, cy],
          ],
          '#fff7d9',
          12,
        )
        thread(
          [
            [x - 10, cy],
            [x, cy - 11],
            [x + 10, cy],
          ],
          color,
          7,
        )
      }
      if (run.ready && !run.celebrating && run.action(i) !== 'wait') {
        const cy = y - (run.monkey ? 134 : 104) + sin(t * 5) * 5
        if (boost) x -= 54
        if (run.stop === 4) key(x, cy, color)
        else {
          thread(
            [
              [x - 12, cy - 9],
              [x, cy + 3],
              [x + 12, cy - 9],
            ],
            '#fff8dc',
            14,
          )
          thread(
            [
              [x - 12, cy - 9],
              [x, cy + 3],
              [x + 12, cy - 9],
            ],
            color,
            8,
          )
        }
      }
    }
  }
  const rain = shower(c)
  return () => {
    const ratio = Math.min(
      2,
      devicePixelRatio,
      1800 / Math.max(canvas.clientWidth, canvas.clientHeight),
    )
    const width = Math.round(canvas.clientWidth * ratio),
      height = Math.round(canvas.clientHeight * ratio)
    if (!width || !height) return
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width
      canvas.height = height
    }
    trail = run.trail
    const rideView =
      !run.intro && trail.hasRide
        ? smooth(Math.min(run.progress - entrance + 4, exit + 4 - run.progress) / 3)
        : 0
    const scale = Math.min(width / mix(540, 825, rideView), height / mix(460, 625, rideView))
    w = width / scale
    h = height / scale
    eye = run.intro ? milestones[4] : run.progress + 1.05
    ground = mix(
      0.66 * h + (run.intro ? 0 : trail.elevation(run.progress + 0.35) * 69),
      0.575 * h,
      rideView,
    )

    t = run.time
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const zoom = Math.max(w / art.forest.width, h / art.forest.height) * 1.08
    const fw = art.forest.width * zoom,
      fh = art.forest.height * zoom
    c.drawImage(art.forest, (w - fw) * (0.5 + 0.37 * sin(eye * 0.115)), 0, fw, fh)
    if (rideView > 0) {
      const dusk = c.createLinearGradient(0, 0, 0, ground)
      dusk.addColorStop(0, '#322269ed')
      dusk.addColorStop(0.6, '#7a486ba8')
      dusk.addColorStop(1, '#fd977228')
      c.globalAlpha = rideView
      c.fillStyle = dusk
      c.fillRect(0, 0, w, ground)
      c.globalAlpha = 1
      if (run.rideTime !== null) fireworks(run.rideTime)
    }
    if (run.rain > 0) {
      c.globalAlpha = run.rain
      c.drawImage(art.storm, (w - fw) * 0.5, 0, fw, fh)
      c.globalAlpha = 1
    }
    c.translate(0, ground)
    landscape()
    tubes(false)
    if (run.intro) intro()
    else {
      for (const at of trail.snakes) {
        const head = run.snakeX(at)
        if (Math.abs(screen(head) - w / 2) < w / 2 + 115) {
          c.save()
          c.translate(0, level(head))
          snake(screen(head), at)
          c.restore()
        }
      }
      if (!trail.trip)
        for (const [idx, at] of milestones.entries()) {
          const x = screen(at)
          if (x > w + 100 || x < -340) continue
          if (idx === 4) cage(x + 207, 1, run.celebrating ? smooth(run.age / 1.1) : 0)
          else if (idx === 1 || idx === 2) monkey(x, idx)
          else gate(x, idx)
        }
      team()
      tubes(true)
      if (run.rain > 0) rain(t, w, h, ground, run.rain, (x) => level(atScreen(x)))
      if (run.finished) {
        const x = screen(run.at + 2.07)
        burst(x, -90, (run.age - 1.08) / 1.8)
        for (let j = 0; j < 3; j++) heart(x - 65 + j * 55, -176 + 10 * sin(t * 4 + j), 13)
      }
    }
    if (run.transfer) {
      const wipe = smooth(1 - Math.abs(run.transfer - 0.7) / 0.43)
      c.save()
      c.globalAlpha = wipe
      c.fillStyle = '#fff6dc'
      c.fillRect(0, -ground, w, h)
      c.restore()
    }
    if (!reduced) {
      const fade = run.intro
        ? clamp((run.age - 4.19) / 0.41)
        : run.stop === 0 && !run.ready
          ? clamp(1 - run.age / 0.35)
          : 0
      if (fade) {
        c.fillStyle = 'rgba(255,248,226,' + fade + ')'
        c.fillRect(0, -ground, w, h)
      }
    }
  }
}
