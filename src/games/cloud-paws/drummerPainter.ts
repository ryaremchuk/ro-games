import type { StageArt } from './art'
import { createAvatar } from './avatar'
import { clamp, mix, smooth } from './course'
import { stageDrawing } from './drawing'
import { arena, bellVictory, button, buttonHeight } from './drummer'
import type { DrummerFight } from './drummer'
import { createDrummerFace } from './drummerFace'
import { createDrummerFireworks } from './drummerFireworks'
import { INFLATE_SECONDS } from './run'
import type { CloudPawsRun } from './run'

const friends = [
  { idle: 'bear', joy: 'bearJoy', inside: 9.92, outside: 7.58, height: 0.79 },
  { idle: 'turtle', joy: 'turtleJoy', inside: 10.48, outside: 8.55, height: 0.64 },
  { idle: 'kitten', joy: 'kittenJoy', inside: 11.02, outside: 9.47, height: 0.76 },
] as const

export function createDrummerPainter(
  ctx: CanvasRenderingContext2D,
  run: CloudPawsRun,
  drummer: DrummerFight,
  art: StageArt,
) {
  const drawing = stageDrawing(ctx, art)
  const hero = createAvatar(ctx, drawing)
  const fireworks = createDrummerFireworks(ctx, drawing)
  const face = createDrummerFace(ctx, art.bellRobot)
  const { backdrop, contactShadow, sprite, thread } = drawing
  const fabric = ctx.createPattern(art.blue, 'repeat')

  function plate(
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    light: string,
    dark: string,
  ) {
    const glaze = ctx.createLinearGradient(x, y, x + w * 0.35, y + h)
    glaze.addColorStop(0, light)
    glaze.addColorStop(1, dark)
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fillStyle = glaze
    ctx.fill()
    ctx.strokeStyle = '#33283d55'
    ctx.lineWidth = 0.018
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(x + radius, y + 0.035)
    ctx.lineTo(x + w - radius, y + 0.035)
    ctx.strokeStyle = '#fff3d855'
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }

  const bellX = arena.stompAt
  const mountY = -4.5
  const bellHeight = 1.72
  const padHeight = 0.29
  const buttonX = (button.start + button.end) / 2

  function spring(top: number, bottomX: number, bottomY: number) {
    const coil: [number, number][] = [[bellX, top]]
    for (let i = 0; i <= 64; i++) {
      const t = i / 64
      const angle = t * 8 * Math.PI
      coil.push([
        mix(bellX, bottomX, t) + Math.sin(angle) * 0.27,
        mix(top, bottomY, t) - (1 - Math.cos(angle)) * 0.065,
      ])
    }
    thread(coil, '#382536', 0.136)
    thread(coil, '#a46445', 0.093)
    thread(
      coil.map(([x, y]) => [x - 0.017, y - 0.019]),
      '#e7af77',
      0.032,
    )
  }

  function scuffedFelt(x: number, y: number, angle: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    oval(0, 0.014, 0.11, 0.179, '#9ad0bdab')
    oval(0, -0.012, 0.107, 0.16, '#294c54')
    thread(
      [
        [-0.07, -0.12],
        [0.037, -0.029],
        [0.011, 0.043],
        [0.074, 0.122],
      ],
      '#16333d',
      0.048,
    )
    thread(
      [
        [-0.07, -0.03],
        [-0.015, 0.032],
      ],
      '#94c7b6',
      0.028,
    )
    thread(
      [
        [0.022, 0.065],
        [0.061, 0.1],
      ],
      '#94c7b6',
      0.022,
    )
    ctx.restore()
  }

  function bellBody(
    hits: number,
    x: number,
    y: number,
    tilt: number,
    hitAge: number,
    reduced: boolean,
  ) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    sprite('bellRobot', 0, 0, 2.27, bellHeight)
    face(hits, hitAge, reduced, bellHeight)
    if (hits >= 1) {
      scuffedFelt(-0.49, -0.59, -0.44)
      thread(
        [
          [-0.72, -0.29],
          [-0.63, -0.216],
          [-0.55, -0.238],
          [-0.47, -0.18],
        ],
        '#60373d',
        0.058,
      )
      thread(
        [
          [-0.72, -0.268],
          [-0.63, -0.197],
          [-0.55, -0.217],
          [-0.47, -0.159],
        ],
        '#ffce8b',
        0.022,
      )
    }
    if (hits >= 2) {
      scuffedFelt(0.45, -0.57, 0.52)
      thread(
        [
          [0.33, -0.37],
          [0.47, -0.31],
          [0.49, -0.22],
          [0.62, -0.19],
        ],
        '#5b3438',
        0.07,
      )
      thread(
        [
          [0.35, -0.353],
          [0.46, -0.293],
          [0.49, -0.202],
          [0.62, -0.171],
        ],
        '#ffe1a0',
        0.024,
      )
    }
    if (hits >= 3) {
      thread(
        [
          [-0.12, -0.36],
          [-0.035, -0.29],
          [-0.105, -0.21],
          [-0.025, -0.115],
        ],
        '#673c3a',
        0.085,
      )
      thread(
        [
          [-0.105, -0.369],
          [-0.018, -0.291],
          [-0.087, -0.209],
          [-0.01, -0.124],
        ],
        '#ffd899',
        0.024,
      )
    }
    ctx.restore()
  }

  function hitSparks(x: number, y: number, age: number, reduced: boolean) {
    const t = clamp(age / 0.65)
    if (t === 1) return
    const fade = 1 - t
    const spread = reduced ? 1.14 : mix(0.69, 1.47, smooth(t))
    ctx.save()
    ctx.globalAlpha *= fade
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2 + 0.27
      const dx = Math.cos(angle)
      const dy = Math.sin(angle) * 0.69
      const point = [x + dx * spread, y + dy * spread] as const
      if (i % 2 === 0) {
        sprite('spark', point[0], point[1], 0.31, 0.31, 0.5, angle)
      } else {
        thread([[x + dx * (spread - 0.22), y + dy * (spread - 0.22)], point], '#ffd384', 0.053)
      }
    }
    ctx.restore()
  }

  function robot(victoryAge: number, reduced: boolean) {
    const { hits, phase, windup, buttonActive, impactAge, buttonHitAge } = drummer
    const victory = phase === 'victory'
    const heavy = drummer.chargingHeavyWave
    const rise = smooth(windup / 0.65)
    const fall = smooth((windup - 0.83) / 0.17)
    const rest = 1.13 - Math.min(hits, 2) * 0.13
    const raised = heavy ? 2.34 : 2.04
    const rebound = smooth(impactAge / 0.42)
    const contactAge = victory ? victoryAge - bellVictory.drop : impactAge
    const compression = reduced ? 0 : Math.sin(Math.PI * clamp(contactAge / 0.22)) * 0.11
    const pad = padHeight - compression
    const drop = reduced ? Number(contactAge >= 0) : clamp(victoryAge / bellVictory.drop) ** 2
    const attackAltitude =
      windup > 0
        ? rest + (raised - rest) * rise - (raised - padHeight) * fall
        : pad + (rest - pad) * rebound
    const hitAge = victory ? victoryAge : buttonHitAge
    const jolting = reduced ? 0 : Math.sin(clamp(hitAge / 0.43) * Math.PI) * 0.36
    const altitude = victory ? mix(rest, pad, drop) : attackAltitude + jolting
    const rimY = -altitude
    const x = bellX + jolting * 0.63
    const lean = [0, -0.11, 0.18, 0.2][hits]
    const tilt = (lean + jolting * 0.64) * smooth((altitude - pad) / 0.48)

    contactShadow(bellX, 0.08, 1.42, 0.77)
    plate(bellX - 1.14, -pad, 2.28, pad + 0.033, 0.125, '#986886', '#4b304c')
    oval(bellX, -pad + 0.045, 0.86, 0.035, '#c593aa66')
    if (windup > 0) {
      oval(bellX, -pad + 0.032, heavy ? 0.8 : 0.54, 0.048, heavy ? '#ffa36ba6' : '#f3c27a8f')
      oval(bellX, -pad + 0.019, heavy ? 0.54 : 0.32, 0.023, '#ffe5a5')
    }

    plate(bellX - 1.45, mountY - 0.18, 2.9, 0.35, 0.09, '#42686a', '#233741')
    for (const x of [bellX - 1.21, bellX + 1.21]) oval(x, mountY, 0.051, 0.046, '#bd8e61')
    const eyelet = bellHeight - 0.06
    spring(mountY + 0.08, x + Math.sin(tilt) * eyelet, rimY - Math.cos(tilt) * eyelet)
    plate(bellX - 0.32, mountY - 0.18, 0.64, 0.4, 0.067, '#b47b52', '#694154')
    for (let i = 0; i < arena.goal; i++) {
      const x = bellX + (i - 1) * 0.17
      oval(x, mountY + 0.005, 0.071, 0.068, '#3b283c')
      oval(x, mountY, 0.051, 0.049, i < hits ? '#ffd16d' : '#785a67')
      if (i < hits) oval(x - 0.013, mountY - 0.014, 0.017, 0.014, '#fff2bc')
    }
    bellBody(hits, x, rimY, tilt, hitAge, reduced)
    hitSparks(x, rimY - bellHeight * 0.57, hitAge, reduced)

    const buttonY = buttonActive ? -buttonHeight : -0.045
    const glow = reduced ? 0.45 : 0.44 + Math.sin(run.age * 5) * 0.15
    contactShadow(buttonX, 0.032, 0.55, 0.66)
    if (buttonActive && !victory) {
      ctx.save()
      ctx.globalAlpha *= glow
      oval(buttonX, buttonY + 0.048, 0.55, 0.14, '#ffd665')
      ctx.restore()
    }
    plate(
      button.start - 0.05,
      -0.053,
      button.end - button.start + 0.1,
      0.083,
      0.037,
      '#79596a',
      '#39293e',
    )
    const light = victory ? '#a0e4df' : buttonActive ? '#ffe08a' : '#8c6875'
    const shade = victory ? '#599b9d' : buttonActive ? '#bc7138' : '#594151'
    plate(button.start, buttonY, button.end - button.start, 0.1, 0.043, light, shade)
    if (buttonActive && !victory) {
      const y = -0.51 + (reduced ? 0 : Math.sin(run.age * 5.5) * 0.055)
      const arrow: [number, number][] = [
        [buttonX - 0.12, y - 0.08],
        [buttonX, y],
        [buttonX + 0.12, y - 0.08],
      ]
      thread(arrow, '#402e4d', 0.12)
      thread(arrow, '#ffe398', 0.071)
    }
  }

  function rescueCabin(age: number, reduced: boolean) {
    const x = 9.59
    const width = 1.84
    const top = -1.6
    const height = 1.65
    const open = reduced
      ? Number(age >= bellVictory.release)
      : smooth((age - bellVictory.door) / (bellVictory.release - bellVictory.door))

    contactShadow(x + width / 2, 0.08, 1.2, 0.76)
    plate(x, top, width, height, 0.25, '#d6a871', '#80607b')
    plate(x + 0.105, top + 0.17, width - 0.21, height - 0.25, 0.16, '#51475f', '#302639')
    oval(x + width / 2, -0.19, 0.76, 0.085, '#b78c7466')

    for (const [index, friend] of friends.entries()) {
      if (age >= bellVictory.release + index * 0.09) continue
      sprite(friend.idle, friend.inside, -0.13, 0.62, friend.height)
    }

    // The glass slides up inside the rounded frame.
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x + 0.1, top + 0.17, width - 0.2, height - 0.25, 0.16)
    ctx.clip()
    ctx.translate(0, -open * height)
    plate(x + 0.1, top + 0.17, width - 0.2, height - 0.25, 0.16, '#b2ecec29', '#799bb820')
    thread(
      [
        [x + 0.24, top + 0.55],
        [x + 0.48, top + 0.33],
      ],
      '#e5f8ee65',
      0.055,
    )
    thread(
      [
        [x + 1.35, -0.23],
        [x + 1.59, -0.43],
      ],
      '#e5f8ee55',
      0.04,
    )
    plate(x + width / 2 - 0.13, -0.27, 0.26, 0.1, 0.05, '#f9d98a', '#ad7154')
    ctx.restore()
    plate(x - 0.02, -0.1, width + 0.04, 0.15, 0.06, '#d5ac84', '#7f5c71')
    oval(x + width / 2, top + 0.103, 0.049, 0.046, open > 0 ? '#a1f5d3' : '#ffce74')
  }

  function rescuedFriends(age: number, reduced: boolean) {
    for (const [index, friend] of friends.entries()) {
      const elapsed = age - bellVictory.release - index * 0.09
      if (elapsed < 0) continue
      const progress = reduced ? 1 : smooth(elapsed / 0.67)
      const x = mix(friend.inside, friend.outside, progress)
      const floor = mix(-0.13, 0.34 + index * 0.07, progress)
      const cheerAge = age - bellVictory.celebrate
      const step = reduced ? 0 : Math.abs(Math.sin(progress * Math.PI * 3)) * 0.15 * (1 - progress)
      const cheer =
        reduced || cheerAge < 0
          ? 0
          : Math.max(0, Math.sin(cheerAge * 8 + index * 0.75)) *
            0.25 *
            (1 - clamp((cheerAge - 1.8) / 2))
      contactShadow(x, floor + 0.035, 0.43, 0.64)
      sprite(friend.joy, x, floor - step - cheer, 0.96, friend.height * (1 + progress * 0.23), 1)
    }
  }

  return (width: number, height: number, reduced: boolean, safeTop: number) => {
    const floor = height * 0.75
    const unit = Math.min(width / 12.24, Math.max(1, floor - safeTop - 16) / 4.76)
    const left = (width - unit * arena.width) / 2
    const victoryAge = drummer.phase === 'victory' ? run.phaseAge : -1
    const cheerAge = victoryAge - bellVictory.celebrate
    ctx.fillStyle = '#322941'
    ctx.fillRect(0, 0, width, height)
    backdrop('bellHall', width, height, 0, 0)
    const lightX = left + bellX * unit
    const lightY = floor - 1.72 * unit
    const vignette = ctx.createRadialGradient(
      lightX,
      lightY,
      0.48 * unit,
      lightX,
      lightY,
      4.1 * unit,
    )
    vignette.addColorStop(0, '#d2854d20')
    vignette.addColorStop(0.47, '#39233370')
    vignette.addColorStop(1, '#1b152c88')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, width, height)
    const mat = ctx.createLinearGradient(0, floor, 0, height)
    mat.addColorStop(0, '#554758')
    mat.addColorStop(1, '#2d2438')
    ctx.fillStyle = mat
    const floorWidth = unit * arena.width
    ctx.fillRect(left, floor, floorWidth, height - floor)
    if (fabric) {
      ctx.save()
      ctx.globalAlpha *= 0.24
      ctx.fillStyle = fabric
      ctx.fillRect(left, floor, floorWidth, height - floor)
      ctx.restore()
    }
    ctx.fillStyle = '#806b7e'
    ctx.fillRect(left, floor, floorWidth, Math.max(3, unit * 0.055))
    fireworks(width, height, cheerAge, reduced)
    ctx.save()
    ctx.translate(left, floor)
    ctx.scale(unit, unit)
    rescueCabin(victoryAge, reduced)
    robot(victoryAge, reduced)
    for (const { at, height, radius, heavy } of drummer.waves) {
      const glow = heavy ? '#ffaa56' : '#78d7de'
      const gleam = heavy ? '#fff0ae' : '#defbea'
      oval(at, 0.017, radius * 1.6, 0.065, heavy ? '#d585626d' : '#5fa7b168')
      if (!reduced) {
        ctx.save()
        ctx.shadowBlur = unit * 0.17
        ctx.shadowColor = glow
      }
      thread(
        [
          [at - radius, 0],
          [at - radius * 0.58, -height * 0.59],
          [at, -height],
          [at + radius * 0.8, -height * 0.3],
          [at + radius * 1.8, 0],
        ],
        glow,
        heavy ? 0.14 : 0.09,
      )
      if (!reduced) ctx.restore()
      thread(
        [
          [at - radius, 0],
          [at - radius * 0.58, -height * 0.59],
          [at, -height],
          [at + radius * 0.7, -height * 0.38],
        ],
        gleam,
        0.027,
      )
      const impact = clamp((arena.stompAt - at) / 0.62)
      if (impact < 1) {
        ctx.save()
        ctx.globalAlpha *= (1 - impact) * 0.64
        oval(arena.stompAt, -padHeight * 0.45, 0.38 + impact * 0.79, 0.076, glow)
        ctx.restore()
      }
    }
    rescuedFriends(victoryAge, reduced)
    ctx.restore()
    const heroCheer =
      reduced || cheerAge < 0
        ? 0
        : Math.max(0, Math.sin(cheerAge * 8)) * 0.32 * (1 - clamp((cheerAge - 1.8) / 2))
    const saving = run.phase === 'oops'
    const rescue = saving
      ? smooth(run.phaseAge / (INFLATE_SECONDS + 0.15)) * smooth((1 - run.rewindProgress) / 0.2)
      : 0
    hero({
      x: mix(left + run.position * unit, width / 2, rescue),
      feet: mix(floor - (run.altitude + heroCheer) * unit, height * 0.55, rescue),
      height: 0.91 * unit,
      pixelsPerUnit: unit,
      running: run.moving,
      airborne: !run.footing,
      flying: false,
      greeting: cheerAge >= 0,
      landing: 0,
      reduced,
      time: run.age,
      distance: run.strideDistance,
      direction: run.facing,
      form: run.avatar,
      inflate: saving ? run.phaseAge / INFLATE_SECONDS : undefined,
    })
  }
}
