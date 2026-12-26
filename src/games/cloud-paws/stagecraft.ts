import type { ArtKey, StageArt } from './art'
import { clamp, elevationAt, smooth } from './course'
import type { Finale, Lamp, RoutePath, SecretKind, Track } from './course'
import type { stageDrawing } from './drawing'
import { forks } from './forks'
import { createFeltScenery } from './feltScenery'
import type { CloudPawsRun } from './run'
import { LAMP_NUDGE_SECONDS } from './lamps'

const snowForms = ['snowRoll0', 'snowRoll1', 'snowRoll2', 'snowRoll3'] as const

/** Screen mapping the painter shares with the theatre and snow drawings. */
export interface StageFrame {
  path: RoutePath
  size: number
  metres: number
  heroHeight: number
  reduced: boolean
  xAt: (at: number) => number
  yAt: (elevation: number) => number
  groundAt: (at: number) => number
  visible: (at: number) => boolean
}

/** Sonya's felt friend for every secret of the theatre and the snow workshop. */
export const friendArt: Partial<Record<SecretKind, ArtKey>> = {
  owl: 'owl',
  pantryMice: 'marionettes',
  swallow: 'swallow',
  hedgehog: 'hedgehog',
  goat: 'goatKid',
  fox: 'arcticFox',
  marmot: 'marmot',
  otter: 'otter',
}

/** The keepsake each friend hands over; it decorates the finale of that branch. */
const keepsakeArt: Partial<Record<SecretKind, ArtKey>> = {
  owl: 'moonGarland',
  swallow: 'feather',
  hedgehog: 'rattles',
  goat: 'scarf',
  fox: 'tassel',
  marmot: 'chuteBells',
  otter: 'blanket',
}

/** The object each lamp throws its shadow from. */
const propArt: Record<Lamp['shape'], ArtKey | null> = {
  spoon: 'spoon',
  ladder: 'ladder',
  wheel: 'drum',
  fan: 'fan',
  drum: 'drum',
  dragon: null,
}

/** The two guests of a finale: one per fork, whichever branch the run took. */
export const finaleGuests: Record<'shadowBow' | 'mammoth', [SecretKind, SecretKind][]> = {
  shadowBow: [
    ['owl', 'pantryMice'],
    ['swallow', 'hedgehog'],
  ],
  mammoth: [
    ['goat', 'fox'],
    ['marmot', 'otter'],
  ],
}

const groundOf = (piece: Track, at: number) =>
  elevationAt(piece, Math.max(piece.start, Math.min(piece.end, at)))

export function createStagecraft(
  ctx: CanvasRenderingContext2D,
  run: CloudPawsRun,
  { sprite, contactShadow }: ReturnType<typeof stageDrawing>,
  art: StageArt,
) {
  const scenery = createFeltScenery(ctx, art)
  function lamps(f: StageFrame) {
    for (const lamp of f.path.lamps ?? []) {
      const reveal = run.lamps.reveal(lamp, run.age)
      for (const piece of lamp.shadows) {
        if (lamp.shape === 'dragon')
          scenery.dragon(piece, reveal, f, run.age, run.path === f.path && run.position > piece.end)
        else scenery.bridge(piece, reveal, f)
      }
      if (!f.visible(lamp.at)) continue
      const x = f.xAt(lamp.at) - (lamp.demo ? 0 : f.size * 0.83)
      const y = f.groundAt(lamp.at)
      const h = f.size * 1.55
      const lit = run.lamps.isLit(lamp)
      if (lit) {
        const flicker = f.reduced ? 1 : 0.86 + Math.sin(run.age * 5.3 + lamp.at) * 0.08
        sprite('lampBeam', x + h * 0.32, y - h * 0.74, h * 2.6, h * 1.4, [0, 0.5], -0.1, flicker)
      }
      contactShadow(x, y + f.size * 0.04, h * 0.32)
      sprite(lit ? 'lampPressed' : 'lampIdle', x, y + f.size * 0.04, h * 0.8, h, 1)
      const prop = propArt[lamp.shape]
      if (prop === 'spoon')
        sprite('spoon', f.xAt(lamp.at) + h * 0.95, y + f.size * 0.03, h * 1.2, h * 0.4, 1, -0.08)
      else if (prop)
        sprite(prop, f.xAt(lamp.at) + h * 0.82, y + f.size * 0.04, h * 0.62, h * 0.62, 1)
      if (lamp.demo) {
        sprite(
          lit ? 'mouseReach' : 'mouseIdle',
          x - h * 0.62,
          y + f.size * 0.04,
          h * 0.6,
          h * 0.86,
          1,
        )
      } else if (!lit && run.lampReach === lamp) {
        const pulse = f.reduced ? 1 : 0.7 + Math.sin(run.age * 6) * 0.3
        sprite('spark', x, y - h * 1.18, f.size * 0.5, f.size * 0.5, 0.5, 0, pulse)
        if (run.lampWait >= LAMP_NUDGE_SECONDS) {
          // After a short wait the mouse peeks in and points at the button, again and again.
          const beat = f.reduced ? 1 : 0.5 + 0.5 * Math.sin(run.age * 4)
          const ring = h * (0.55 + beat * 0.18)
          ctx.save()
          ctx.beginPath()
          ctx.arc(x, y - h * 0.55, ring, 0, Math.PI * 2)
          ctx.setLineDash([f.size * 0.12, f.size * 0.09])
          ctx.strokeStyle = '#f9cf83'
          ctx.lineWidth = Math.max(2, f.size * 0.06)
          ctx.globalAlpha *= 0.55 + beat * 0.4
          ctx.stroke()
          ctx.restore()
          sprite('mouseReach', x - h * 0.7, y + f.size * 0.04, h * 0.5, h * 0.72, 1)
        }
      }
    }
  }

  function snow(f: StageFrame) {
    const path = f.path
    if (path.finale?.kind === 'mammoth' && f.visible(1.9)) {
      // The calf watches the first lane; it waits there for the runner to come back with snow.
      mammoth(f.xAt(1.9), f.groundAt(1.9), f.heroHeight * 1.25, false, 1, f.reduced)
    }
    for (const lane of path.snow ?? []) {
      if (
        f.visible(lane.start) &&
        !(run.path === path && run.snowball.rolling) &&
        !(run.path === path && run.position > lane.start - 0.2 && run.position < lane.end)
      ) {
        const x = f.xAt(lane.start)
        const y = f.groundAt(lane.start)
        sprite('entrySpiral', x, y + f.size * 0.18, f.size * 1.5, f.size * 1.13, 1)
      }
      for (const bank of lane.banks) {
        if (!f.visible(bank) || (run.path === path && run.snowball.hasBank(bank))) continue
        const x = f.xAt(bank)
        const y = f.groundAt(bank)
        sprite('freshDrift', x, y + f.size * 0.16, f.size * 1.9, f.size * 1.05, 1)
      }
    }
    for (const drift of path.drifts ?? []) {
      if (!f.visible(drift.at)) continue
      const x = f.xAt(drift.at)
      const y = f.groundAt(drift.at)
      const broken = run.snowball.smashed.has(drift)
      const w = f.size * 2.3
      sprite(broken ? 'driftBroken' : 'driftIntact', x, y + f.size * 0.12, w, w * 0.55, 1)
    }
    const burst = run.burst
    if (burst && !f.reduced && run.path === path) {
      const t = clamp((run.age - burst.age) / 0.7)
      if (t < 1) {
        const x = f.xAt(burst.at)
        const y = f.groundAt(burst.at)
        ctx.save()
        for (let i = 0; i < 26; i++) {
          const angle = -(0.18 + ((i * 2.4) % 2.78))
          const d = f.size * (0.26 + t * (1.65 + (i % 7) * 0.4))
          const px = x + Math.cos(angle) * d
          const py = y + Math.sin(angle) * d + f.size * (3.8 * t * t - 0.56)
          if (py >= y) continue
          const radius = f.size * (i % 5 ? 0.035 + (i % 4) * 0.035 : 0.25) * (1 - 0.6 * t)
          ctx.globalAlpha = (1 - t * t) * (i % 5 ? 1 : 0.65)
          ctx.fillStyle = i % 3 ? '#ffffff' : '#c8eeff'
          ctx.beginPath()
          ctx.arc(px, py, radius, 0, 2 * Math.PI)
          ctx.fill()
        }
        ctx.restore()
      }
    }
    for (const kicker of path.kickers ?? []) {
      if (!f.visible(kicker.at)) continue
      const x = f.xAt(kicker.at)
      const y = f.groundAt(kicker.at)
      sprite('snowCrust', x, y + f.size * 0.1, f.size * 2, f.size * 0.6, [0.5, 1], -0.32)
      sprite('spark', x + f.size * 0.6, y - f.size * 0.9, f.size * 0.42, f.size * 0.42, 0.5)
    }
    for (const bell of path.lanterns ?? []) {
      if (!f.visible(bell.at)) continue
      const litAt = run.litLanterns.get(bell)
      const swing =
        litAt === undefined || f.reduced
          ? 0
          : Math.sin((run.age - litAt) * 9) * 0.35 * Math.exp(litAt - run.age)
      const x = f.xAt(bell.at)
      const y = f.yAt(bell.elevation) - f.heroHeight * 0.9
      const post = x - f.size * 0.71
      ctx.save()
      ctx.lineCap = 'round'
      for (const [weight, tone] of [
        [0.13, '#814626'],
        [0.078, '#d69752'],
      ] as const) {
        ctx.strokeStyle = tone
        ctx.lineWidth = weight * f.size
        ctx.beginPath()
        ctx.moveTo(post, f.groundAt(bell.at - (0.71 * f.size) / f.metres))
        ctx.lineTo(post, y - f.size * 0.37)
        ctx.lineTo(x, y - f.size * 0.37)
        ctx.lineTo(x, y)
        ctx.stroke()
      }
      ctx.restore()
      sprite('chuteBells', x, y, f.size * 1.25, f.size * 1.07, [0.5, 0.05], swing)
      if (litAt !== undefined)
        sprite('spark', x + f.size * 0.3, y + f.size * 0.9, f.size * 0.36, f.size * 0.36, 0.5)
    }
  }

  function snowball(x: number, feet: number, h: number, reduced: boolean, metres: number) {
    const ball = run.snowball
    const r = h * ball.radius(run.age, reduced)
    contactShadow(x, feet + 1, r * 0.87, 0.49)
    ctx.save()
    ctx.translate(x, feet - r)
    // The face, ears, paws and packed snow are a single textured model.
    // Reflecting it to face the direction of travel would flip it on braking.
    ctx.save()
    if (!reduced) ctx.rotate(ball.angle(metres / h))
    const extent = r * 1.08
    ctx.drawImage(art[snowForms[ball.layer]], -extent, -extent, extent * 2, extent * 2)
    ctx.restore()

    // The sky stays overhead, even while the bunny is upside down.
    const light = ctx.createRadialGradient(-r * 0.41, -r * 0.73, 0, 0, 0, r * 1.01)
    light.addColorStop(0, '#fffdf5ac')
    light.addColorStop(0.29, '#fffef33f')
    light.addColorStop(0.52, '#fffdf100')
    light.addColorStop(0.72, '#31588a20')
    light.addColorStop(0.94, '#28518b70')
    light.addColorStop(1, '#4492bd00')
    ctx.fillStyle = light
    ctx.fillRect(-r * 1.01, -r * 1.01, r * 2.02, r * 2.02)
    if (!reduced && Math.abs(ball.speed) > 0.08) {
      const power = clamp(Math.abs(ball.speed) / 1.4)
      ctx.save()
      for (let i = 0; i < 15; i++) {
        const t = (run.age * 2.7 + i * 0.618) % 1
        const trail = (0.24 + t * (1.15 + (i % 4) * 0.26)) * r
        const lift = r * (0.035 + 4 * t * (1 - t) * (0.11 + (i % 5) * 0.124) * power)
        ctx.globalAlpha = power * (1 - t * t)
        ctx.fillStyle = i % 4 ? '#ffffff' : '#bfebff'
        ctx.beginPath()
        ctx.arc(
          -run.facing * trail,
          r - lift,
          r * (0.021 + (i % 3) * 0.021) * (1 - 0.5 * t),
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
      ctx.restore()
    }
    const t = ball.growth(run.age)
    if (!reduced && t < 1) {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + 0.45
        const d = r * (0.88 + 0.52 * t)
        const size = r * (0.11 + (i % 3) * 0.055)
        sprite(
          i % 3 === 0 ? 'spark' : 'cloud',
          d * Math.cos(a),
          d * Math.sin(a) - r * t * 0.52,
          size,
          size,
          0.5,
          a + t,
          1 - t,
        )
      }
    }
    ctx.restore()
  }

  /** A stitched arc over the next tuft: where to take off and where to land. */
  function jumpHint(f: StageFrame) {
    if (run.path !== f.path || run.phase !== 'running') return
    // The nearest tuft ahead gets the arc, every time: these levels are for small hands.
    const next = f.path.brambles
      .map((item) => ({ item, ahead: (item[0] - run.position) * f.path.direction }))
      .filter(({ ahead }) => ahead >= 0.15 && ahead <= 3.2)
      .sort((a, b) => a.ahead - b.ahead)[0]
    if (!next) return
    const [start, end, , piece] = next.item
    const ahead = next.ahead
    const fade = smooth((3.2 - ahead) / 0.6) * smooth((ahead - 0.15) / 0.3)
    const from = start - 0.45
    const to = end + 0.45
    const x1 = f.xAt(from)
    const x2 = f.xAt(to)
    const y1 = f.yAt(groundOf(piece, from))
    const y2 = f.yAt(groundOf(piece, to))
    const lift = f.size * 1.5
    ctx.save()
    ctx.globalAlpha *= fade * (f.reduced ? 0.9 : 0.75 + Math.sin(run.age * 5) * 0.2)
    ctx.beginPath()
    ctx.moveTo(x1, y1 - f.size * 0.1)
    ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - lift * 2, x2, y2 - f.size * 0.1)
    ctx.setLineDash([f.size * 0.14, f.size * 0.1])
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#fff1c9'
    ctx.lineWidth = Math.max(2, f.size * 0.07)
    ctx.stroke()
    ctx.setLineDash([])
    // A small felt arrowhead at the landing.
    ctx.beginPath()
    ctx.moveTo(x2, y2 - f.size * 0.05)
    ctx.lineTo(x2 - f.size * 0.28, y2 - f.size * 0.32)
    ctx.lineTo(x2 + f.size * 0.04, y2 - f.size * 0.42)
    ctx.closePath()
    ctx.fillStyle = '#fff1c9'
    ctx.fill()
    ctx.restore()
    sprite(
      'spark',
      (x1 + x2) / 2,
      Math.min(y1, y2) - lift,
      f.size * 0.45,
      f.size * 0.45,
      0.5,
      0,
      fade,
    )
  }

  /** Each branch friend waits, half hidden, until the run finds them. */
  function friends(f: StageFrame) {
    for (const secret of f.path.secrets) {
      const image = friendArt[secret.kind]
      if (!image || !f.visible(secret.at) || run.secrets.has(secret.kind)) continue
      const x = f.xAt(secret.at + 0.35)
      const y = f.yAt(secret.elevation)
      const peek = f.reduced ? 0 : Math.sin(run.age * 2.4 + secret.at) * f.size * 0.05
      sprite(image, x, y + peek, f.heroHeight * 0.62, f.heroHeight * 0.62, 1, 0, 0.92)
    }
  }

  function reveal(
    kind: SecretKind,
    x: number,
    y: number,
    h: number,
    age: number,
    reduced: boolean,
  ) {
    const image = friendArt[kind]
    if (!image) return false
    const grow = smooth(age / 0.3)
    const fade = smooth((3.05 - age) / 0.52)
    const hop = reduced ? 0 : Math.abs(Math.sin(age * 5)) * h * 0.12
    sprite(image, x, y - hop, h * 1.3 * grow, h * 1.3 * grow, 0.5, 0, fade)
    const gift = keepsakeArt[kind]
    if (gift) sprite(gift, x + h * 0.95, y + h * 0.2, h * 0.7, h * 0.7, 0.5, 0, fade * grow)
    return true
  }

  function mammoth(
    x: number,
    ground: number,
    h: number,
    giant: boolean,
    awake: number,
    reduced: boolean,
  ) {
    const body: ArtKey = giant ? 'giantBody' : 'calfBody'
    const ear: ArtKey = giant ? 'giantEar' : 'calfEar'
    const trunk: ArtKey = giant ? 'giantTrunk' : 'calfTrunk'
    const w = h * 1.03
    const sway = reduced ? 0 : Math.sin(run.age * 2.2 + (giant ? 0 : 1.3)) * 0.06
    ctx.save()
    ctx.translate(x, ground)
    // Sonya painted them facing right; at the finale they turn to greet the runner.
    ctx.scale(-1, 1)
    contactShadow(0, h * 0.02, w * 0.55, 0.4)
    sprite(
      trunk,
      w * 0.36,
      -h * 0.5,
      h * 0.48,
      h * 0.62 + awake * h * 0.1,
      [0.4, 0.15],
      0.25 - awake * 0.55 + sway,
    )
    sprite(body, 0, h * 0.02, w, h, 1)
    sprite(ear, w * 0.06, -h * 0.5, h * 0.42, h * 0.46, 0.5, sway * 0.6)
    sprite(
      awake > 0.5 ? 'eyesOpenNear' : 'eyesClosedNear',
      w * 0.3,
      -h * 0.66,
      h * 0.13,
      h * 0.13,
      0.5,
    )
    ctx.restore()
  }

  /** Where each guest sits on the giant and where each keepsake hangs, in its own frame. */
  const mammothSeats: Partial<Record<SecretKind, [number, number]>> = {
    goat: [0.05, -0.92],
    fox: [-0.02, -0.9],
    marmot: [-0.26, -0.78],
    otter: [-0.27, -0.77],
  }
  const mammothKeepsakes: Partial<Record<SecretKind, [number, number, number]>> = {
    goat: [0.3, -0.42, 0.36],
    fox: [0.12, -0.36, 0.3],
    marmot: [0.48, -0.2, 0.34],
    otter: [-0.12, -0.66, 0.4],
  }

  /** The giant wakes as the runner rolls in; this run's friends ride it with their gifts. */
  function mammothParade(at: number, f: StageFrame, awake: number, arrived: boolean) {
    const spot = at + 1.81
    const x = f.xAt(spot)
    const ground = f.groundAt(spot)
    const h = Math.min(f.heroHeight * 2.38, f.metres * 1.57)
    const w = h * 1.03
    mammoth(x, ground, h, true, awake, f.reduced)
    finaleGuests.mammoth.forEach((pair, index) => {
      const kind = pair.find((item) => run.secrets.has(item))
      if (!kind) return
      // The rig is mirrored, so its frame's x runs to the left on screen.
      const [sx, sy] = mammothSeats[kind]!
      const hop =
        f.reduced || !arrived ? 0 : Math.max(0, Math.sin(run.age * 4 + index * 1.7)) * h * 0.05
      sprite(friendArt[kind]!, x - sx * w, ground + sy * h - hop, h * 0.38, h * 0.38, 1)
      const [kx, ky, scale] = mammothKeepsakes[kind]!
      const sway = f.reduced ? 0 : Math.sin(run.age * 1.9 + index) * 0.07
      sprite(keepsakeArt[kind]!, x - kx * w, ground + ky * h, h * scale, h * scale, 0.5, sway)
    })
  }

  /** The bow and the mammoth parade, dressed by the two branches this run took. */
  function finale(finale: Finale, f: StageFrame, width: number) {
    if (finale.kind !== 'shadowBow' && finale.kind !== 'mammoth') return
    const x = f.xAt(finale.at)
    if (x < -width || x > width * 2) return
    const arrived = run.phase === 'finish'
    const awake = arrived ? (f.reduced ? 1 : smooth(run.phaseAge / 0.8)) : 0
    if (finale.kind === 'shadowBow') {
      // The big curtain frames the bow; it draws back a little once the runner arrives.
      const open = f.reduced ? awake : awake * (1 + Math.sin(run.age * 1.3) * 0.02)
      const cx = f.xAt(finale.at + 0.3)
      const ground = f.groundAt(finale.at)
      const h = Math.min(f.heroHeight * 3.1, width * 0.446)
      sprite(
        'finaleCurtain',
        cx,
        ground + f.size * 0.1,
        h * 1.52 * (1 + open * 0.18),
        h,
        1,
        0,
        0.96,
      )
    }
    if (finale.kind === 'mammoth') {
      mammothParade(finale.at, f, awake, arrived)
      return
    }
    finaleGuests[finale.kind].forEach((pair, index) => {
      const kind = pair.find((item) => run.secrets.has(item))
      if (!kind) return
      const image = friendArt[kind]!
      const at = finale.at + (index === 0 ? 1.82 : 2.56)
      const gx = f.xAt(at)
      const gy = f.groundAt(at)
      const hop =
        f.reduced || !arrived
          ? 0
          : Math.max(0, Math.sin(run.age * 4.2 + index * 1.7)) * f.heroHeight * 0.16
      contactShadow(gx, gy, f.heroHeight * 0.4)
      const gh = Math.min(f.heroHeight * 0.95, f.metres * 0.68)
      sprite(image, gx, gy - hop, gh, gh, 1)
      const keepsake = keepsakeArt[kind]
      if (keepsake) {
        const kx = f.xAt(finale.at + (index === 0 ? -0.04 : 0.75))
        const ky =
          f.groundAt(finale.at) - Math.min(f.heroHeight * (1.75 + index * 0.18), width * 0.39)
        const sway = f.reduced ? 0 : Math.sin(run.age * 1.9 + index) * 0.08
        sprite(keepsake, kx, ky, f.heroHeight * 0.55, f.heroHeight * 0.55, [0.5, 0], sway)
      }
    })
  }

  /** Entrance signs at a fork: the detour's friend on one post, the main path's on another. */
  function forkSigns(f: StageFrame, adventures: { at: number; kind: keyof typeof forks }[]) {
    for (const fork of adventures) {
      if (!f.visible(fork.at)) continue
      const entry = forks[fork.kind]
      const y = f.groundAt(fork.at + 0.5)
      sprite(entry.icon, f.xAt(fork.at + 0.5), y, f.size * 1.2, f.size * 1.2, 1)
      if ('mainIcon' in entry) {
        const at = fork.at + 1.5
        sprite(entry.mainIcon, f.xAt(at), f.groundAt(at), f.size * 0.95, f.size * 0.95, 1, 0, 0.9)
      }
    }
  }

  return { ...scenery, jumpHint, lamps, snow, snowball, friends, reveal, finale, forkSigns }
}
