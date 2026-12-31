import { clamp, mix, smooth } from '../course'
import { stageDrawing } from '../drawing'
import { createHeroRig } from '../hero'
import type { Art } from './art'
import { Journey, players, snakes, spacing, stops } from './journey'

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
    for (let j = Math.floor((eye - w / 200) * 0.8) - 1; j < (eye + w / 200) * 0.8 + 1; j++) {
      const x = (j - eye * 0.8) * 125 + w / 2
      const size = 38 + 21 * sin(j * 71)
      for (let i = -2; i <= 2; i++)
        leaf(
          x,
          2,
          size * (1 + 0.24 * cos(j + i)),
          i * 0.62 + 0.05 * sin(t + j),
          ['#236953', '#338755', '#78ae3c', '#459654', '#27744f'][i + 2],
        )
      if (j % 3 === 0) image('flower', x + 28, 0, 44, 0.22)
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
  // Clip the turf between the banks so the lagoon shows through the planks.
  function trail() {
    const left = screen(23),
      right = screen(35)
    if (left >= w || right <= 0) {
      bushes()
      floor()
      return
    }
    c.save()
    c.beginPath()
    c.rect(0, -ground, w, h)
    c.rect(left, -85, right - left, h)
    c.clip('evenodd')
    bushes()
    floor()
    c.restore()
    const water = c.createLinearGradient(0, 40, 0, h - ground)
    water.addColorStop(0, '#116766')
    water.addColorStop(0.55, '#339999')
    water.addColorStop(1, '#124957')
    c.fillStyle = water
    c.fillRect(left, 35, right - left, h)
    rope(left, 36, right, 36)
    for (let j = 0; j < 30; j++) {
      const x = left + j * 40
      if (x < -80 || x > w) continue
      const y = 2 * sin(j + t * 5)
      box(x, -9 + y, 39, 63, 6, '#63382d')
      box(x, -9 + y, 38, 54, 5, j % 2 ? '#d99048' : '#ebac61')
      box(x + 2, -7 + y, 34, 4, 2, '#ffdc87')
      oval(x + 20, 35 + y, 4, 3, '#743c2d')
      oval(x + 19, 34 + y, 2, 1, '#f7db96')
      for (let k = 0; k < 3; k++)
        oval(
          x + 21 + 7 * sin(j + k + t),
          75 + ((j * 7 + k * 31) % 71),
          12 + 6 * cos(j + t),
          1.6,
          '#d5ffe87a',
        )
    }
    for (let j = 0; j <= 6; j++) {
      const x = left + j * 200
      box(x - 8, -85, 16, 81, 6, '#77452f')
      box(x - 5, -84, 6, 72, 3, '#ce8a46')
      rope(x, -70, x, -54, 12)
      if (j === 6) break
      for (let k = 0; k < 5; k++) {
        const y = (i: number) => -65 + 25 * sin((i * pi) / 5)
        rope(x + k * 40, y(k), x + k * 40 + 40, y(k + 1), 5)
      }
    }
  }
  function floor() {
    const offset = -(eye * 100 - w / 2) % 200
    for (let x = offset - 200; x < w; x += 200) {
      c.drawImage(art.earth, x, 7, 201, h - ground)
      c.drawImage(art.grass, x, -7, 201, 60)
    }
    const shade = c.createLinearGradient(0, -7, 0, h - ground)
    shade.addColorStop(0, '#27614099')
    shade.addColorStop(0.06, '#fff29330')
    shade.addColorStop(46 / (h - ground), '#21491833')
    shade.addColorStop(58 / (h - ground), '#24163594')
    shade.addColorStop(1, '#311735be')
    c.fillStyle = shade
    c.fillRect(0, -7, w, h - ground + 7)
    c.setLineDash([6, 7])
    thread(
      [
        [-15 + offset, 44],
        [w + 220, 44],
      ],
      '#fff8bbad',
      2.4,
    )
    c.setLineDash([])
    for (let i = Math.floor(eye - w / 200) - 1; i < eye + w / 200 + 2; i++) {
      const x = screen(i)
      oval(x + 12, 12 + 8 * cos(i), 5, 1.5, '#4e692c59')
      oval(x + 74, 25 + 6 * sin(i), 3, 1.8, '#fff1a070')
      for (let j = 0; j < 4; j++) leaf(x, 52, 19 + 10 * cos(i + j), 2.3 + j * 0.56, '#3e7139')
      if (i % 3 === 2) image('flower', x + 24, 73, 42, 0.38)
      for (let j = -2; j <= 2; j++)
        leaf(x, h - ground + 16, 54 + 28 * sin(i * 5 + j), j * 0.57, j % 2 ? '#164f46' : '#24614b')
    }
  }
  function snake(x: number, at: number) {
    const rise = clamp((run.team[1].distance + spacing - at + 1.6) * 2)
    const y = -6 - rise * (24 + 9 * sin(t * 6)),
      wave = sin(t * 5 + at)
    x += wave * 5
    contactShadow(x, 20, 44)
    const points: [number, number][] = []
    for (let j = 0; j <= 25; j++) {
      const f = j / 25
      points.push([
        x + 55 * (1 - f) + sin(f * 10 + t * 5) * 8,
        17 + Math.min(0, 0.5 - f) * 2 * (17 - y) + 4 * cos(f * 9 + t * 6),
      ])
    }
    thread(points, '#423259', 16)
    thread(points, '#ad62b3', 12)
    c.setLineDash([2, 8])
    thread(points, '#ffb5a9', 6)
    c.setLineDash([])
    const [sx, sy] = points[25]
    oval(sx - 4, sy, 19, 15, '#783d83')
    oval(sx - 4, sy - 2, 18, 14, '#cb84d1')
    oval(sx - 6, sy + 5, 14, 6, '#ffdfac')
    for (const dx of [-14, 1]) {
      oval(sx + dx, sy - 4, 3.7, 5, '#362342')
      oval(sx + dx - 1, sy - 6, 1.4, 1.4, '#fff7e5')
    }
    if (wave > 0)
      thread(
        [
          [sx - 12, sy + 4],
          [sx - 26, sy + 7],
          [sx - 29, sy + 3],
        ],
        '#fd516d',
        3,
      )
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
      run.stop > idx ? 1 : active && run.celebrating ? smooth((run.age - 0.57) / 0.86) : 0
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
      const gx = x + 155
      c.save()
      c.translate(gx, -open * (ground + 80))
      for (let j = -1; j <= 1; j++) {
        const xx = j * 15
        box(xx - 9, -ground, 18, ground + 25, 7, '#824929')
        box(xx - 8, -ground, 13, ground + 20, 6, '#d39446')
        for (let y = 0; y < ground; y += 58) rope(xx - 8, -y, xx + 7, -y, 5)
      }
      c.restore()
    }
    rope(bell, -ground, bell, by - 15, 5)
    oval(bell, by + 14, 7, 8, '#74382b')
    box(bell - 16, by - 20, 32, 36, 15, '#be6124')
    box(bell - 14, by - 20, 26, 34, 12, '#ffc339')
    box(bell - 22, by + 5, 44, 10, 5, '#ffe27b')
    oval(bell - 6, by - 10, 4, 7, '#fff9d1', 0.34)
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
    const a = x + run.lead * 82,
      b = x + (1 - run.lead) * 82
    const age = run.age
    if (run.step === 0) {
      const f = clamp(run.throwProgress)
      image('banana', mix(mx, a, f), mix(my, -84, f) - 70 * sin(pi * f), 42, 3 * f, 0.5)
    } else if (run.step === 1) {
      const f = smooth(age / 0.48)
      image('banana', mix(a, b, f), -90 - 32 * sin(pi * f), 45, 0, 0.5)
    } else {
      const f = run.celebrating ? smooth(age / 0.66) : 0
      const bx = run.celebrating ? mix(a, mx, f) : mix(b, a, smooth(age / 0.36)),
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
        const k = smooth((age - 0.67) / 0.96)
        key(mix(mx, a, k), mix(my, -98, k) - 85 * sin(k * pi), run.lead ? red : blue)
        burst(a, -98, (age - 1.48) / 0.7)
      }
    }
  }
  function puppy(x: number, y: number, moving: boolean, airborne: boolean) {
    const stride = run.team[1].distance * 10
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
      const floor = i ? 29 : 10
      let x = screen(p.distance + i * spacing)
      let lift = sin((pi * p.jump) / 0.82) * 72
      if (boost) {
        const mount = run.celebrating ? 1 : smooth(run.age / 0.47)
        const dismount = run.celebrating ? smooth((run.age - 0.75) / 0.46) : 0
        x = mix(x, screen(run.at + (i === run.lead ? (i ? 0.5 : 0.32) : 0.41)), mount - dismount)
        if (i !== run.lead) lift += (i ? 88 : 36) * (mount - dismount) + 57 * leap
      }
      if (run.finished) lift = Math.abs(sin(t * 5 + i)) * 20
      if (run.catchArmed && i === run.lead) lift += 10
      const y = floor - lift
      if (run.sprint && p.moving)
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
      contactShadow(x, floor, 50)
      oval(x, floor, 36, 6, color)
      c.save()
      if (run.rain > 0) c.filter = 'brightness(' + (1 - run.rain * 0.29) + ') saturate(1.18)'
      if (i === 0)
        bunny(
          {
            x,
            feet: y,
            height: 82,
            distance: p.distance,
            pixelsPerUnit: 100,
            time: t,
            running: p.moving,
            airborne: lift > 1,
            flying: false,
            landing: 0,
            reduced,
            greeting: run.ready,
          },
          { torso: 'body', paw: 'paw', sole: 'foot', wing: 'wing', cadence: 1 },
        )
      else puppy(x, y, p.moving, lift > 1)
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
  function rain() {
    c.save()
    c.globalAlpha = run.rain
    c.fillStyle = '#1f3a7540'
    c.fillRect(0, -ground, w, h)
    for (let i = 0; i < w * 0.26; i++) {
      const y = ((t * 620 + i * 131) % (h + 32)) - ground,
        x = (((i * 371 - y * 0.22) % w) + w) % w
      thread(
        [
          [x, y],
          [x - 4, y + 18],
        ],
        '#d3f4ff9a',
        1.7,
      )
    }
    for (let i = 0; i < w / 28; i++) {
      const f = (t * (0.15 + 0.11 * cos(i)) + i * 0.743) % 1
      const x = w * ((i * 0.383) % 1),
        y = h * f - ground
      thread(
        [
          [x, y],
          [x - 1, y - 26],
          [x + 1, y - 62],
        ],
        '#e2fbff30',
        5,
      )
      oval(x, y, 5, 8, '#5495ad70')
      oval(x - 1, y - 2, 2, 4, '#ffffffb8')
    }
    c.restore()
  }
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
    const scale = Math.min(width / 540, height / 460)
    w = width / scale
    h = height / scale
    ground = 0.66 * h
    eye = run.intro ? 63 : run.progress + 0.99
    t = run.time
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const zoom = Math.max(w / art.forest.width, h / art.forest.height) * 1.08
    const fw = art.forest.width * zoom,
      fh = art.forest.height * zoom
    c.drawImage(art.forest, (w - fw) * (0.5 + 0.37 * sin(eye * 0.115)), 0, fw, fh)
    c.translate(0, ground)
    trail()
    if (run.intro) intro()
    else {
      for (const at of snakes) if (Math.abs(screen(at) - w / 2) < w / 2 + 90) snake(screen(at), at)
      for (const [idx, at] of stops.entries()) {
        const x = screen(at)
        if (x > w + 100 || x < -340) continue
        if (idx === 4) cage(x + 207, 1, run.celebrating ? smooth(run.age / 1.1) : 0)
        else if (idx === 1 || idx === 2) monkey(x, idx)
        else gate(x, idx)
      }
      team()
      if (run.rain > 0) rain()
      if (run.finished) {
        const x = screen(65.07)
        burst(x, -90, (run.age - 1.08) / 1.8)
        for (let j = 0; j < 3; j++) heart(x - 65 + j * 55, -176 + 10 * sin(t * 4 + j), 13)
      }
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
