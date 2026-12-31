// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { contains } from './course'
import type { Course, RoutePath, SecretKind } from './course'
import { levels } from './levels'
import { CloudPawsRun } from './run'
import type { ControlMode, RunSignal } from './run'
import { shadowTheatre } from './shadowTheatre'
import { Snowball } from './snowball'
import { snowMammoth } from './snowMammoth'
import { LAMP_NUDGE_SECONDS, SHADOW_REVEAL } from './lamps'
import { finaleGuests } from './stagecraft'

const STEP = 1 / 120

/** A careful player: jumps tufts and gaps, presses lamps, picks the planned branch. */
function play(
  course: Course,
  mode: ControlMode,
  detours: [boolean, boolean],
  jumpAtSetPieces = false,
) {
  const signals: RunSignal[] = []
  const run = new CloudPawsRun(course, (event) => signals.push(event.signal), mode)
  const plan = [...detours]
  const asked = new Set<unknown>()
  let pausedUntil = 0
  let oops = 0
  if (mode === 'manual') run.holdDirection('bot', 1)
  else run.tap()
  for (let frame = 0; frame < 120 * 400; frame++) {
    if (run.phase === 'finish') break
    if (run.phase === 'oops') {
      oops++
      while (run.phase === 'oops') run.advance(STEP)
    }
    if (run.phase === 'restart') {
      if (mode === 'manual') {
        run.releaseDirection('bot')
        run.holdDirection('bot', 1)
      } else {
        run.releaseJump('bot-jump')
        run.tap()
      }
    }
    if (run.choice && !asked.has(run.choice) && (run.phase === 'choice' || mode === 'manual')) {
      asked.add(run.choice)
      run.releaseDirection('bot')
      run.choose(plan.shift() ?? true)
      if (mode === 'manual') run.holdDirection('bot', 1)
    }
    if (run.phase === 'running') {
      if (run.lampReach) {
        if (mode === 'auto') {
          if (Math.abs(run.position - run.lampReach.at) < 0.05) {
            run.releaseJump('bot-jump')
            run.tap()
          }
        } else {
          run.pressLamp()
          pausedUntil = run.age + SHADOW_REVEAL + 0.1
          run.releaseDirection('bot')
        }
      }
      if (mode === 'manual' && pausedUntil && run.age >= pausedUntil) pausedUntil = 0
      // A crossing lets go of the arrows, as a lifted finger would; hold on again after it.
      if (mode === 'manual' && !pausedUntil) run.holdDirection('bot', 1)
      const jumpForFun =
        jumpAtSetPieces &&
        (run.path.id === 'swallow-balcony'
          ? run.position > 16.4
          : run.path === course.path && run.position > 60 && run.position < 74)
      if (run.footing && !run.snowball.rolling && (jumpForFun || obstacleAhead(run))) {
        run.releaseJump('bot-jump')
        run.pressJump('bot-jump')
      }
    }
    run.advance(STEP)
  }
  run.releaseControls()
  return { run, signals, oops }
}

function obstacleAhead(run: CloudPawsRun): boolean {
  const at = run.position
  const dir = run.path.direction
  const tuft = run.path.brambles.some(([start]) => {
    const ahead = (start - at) * dir
    return ahead > 0.2 && ahead < 0.42
  })
  const probe = at + dir * 0.32
  const gap = !run.solidTracks().some((piece) => contains(piece, probe))
  return tuft || gap
}

const combos: [boolean, boolean][] = [
  [true, true],
  [true, false],
  [false, true],
  [false, false],
]

function expectedGuests(course: Course, detours: [boolean, boolean]): SecretKind[] {
  const kind = course.path.finale!.kind as keyof typeof finaleGuests
  return finaleGuests[kind].map(([detour, main], index) => (detours[index] ? detour : main))
}

describe.each([
  ['shadow theatre', shadowTheatre],
  ['snow mammoth', snowMammoth],
] as const)('%s', (_, course) => {
  const paths: RoutePath[] = [course.path, ...course.adventures.map((item) => item.path)]

  it.each(['auto', 'manual'] as const)('reaches all four finales in %s mode', (mode) => {
    const finales = new Set<string>()
    for (const detours of combos) {
      const { run } = play(course, mode, detours)
      expect(run.phase, `${mode} ${detours}`).toBe('finish')
      const guests = expectedGuests(course, detours)
      for (const guest of guests) expect(run.secrets.has(guest), `${mode} ${detours}`).toBe(true)
      finales.add(guests.join('+'))
    }
    expect(finales.size).toBe(4)
  })

  it('stands every flag, gift and friend on cloth, never on a tuft or in a snow lane', () => {
    for (const path of paths) {
      const all = path.tracks.concat((path.lamps ?? []).flatMap((lamp) => lamp.shadows))
      for (const at of path.checkpoints) {
        expect(
          path.surface.some((piece) => contains(piece, at)),
          `${path.id} flag ${at}`,
        ).toBe(true)
        for (const [start, end] of path.brambles) {
          // A full run-up: one second of running at least.
          if (at <= start) expect(start - at, `${path.id} flag ${at}`).toBeGreaterThan(0.95)
          else expect(at > end).toBe(true)
        }
        for (const lane of path.snow ?? [])
          expect(at > lane.start && at < lane.end, `${path.id} flag ${at} in lane`).toBe(false)
      }
      for (const item of [...path.gifts, ...path.secrets])
        expect(
          all.some((piece) => contains(piece, item.at)),
          `${path.id} ${item.at}`,
        ).toBe(true)
      // Tufts are low enough for a tap, as in level 1.
      for (const [, , tall] of path.brambles) expect(tall).toBeLessThanOrEqual(0.1)
    }
  })

  it('has one card in the picker', () => {
    expect(levels.filter((level) => level.course === course)).toHaveLength(1)
  })
})

describe('falls', () => {
  it('keeps the chosen branch and lit lamps after a fall', () => {
    const course = shadowTheatre
    const run = new CloudPawsRun(course, undefined, 'auto')
    run.tap()
    for (let frame = 0; frame < 120 * 120; frame++) {
      if (run.phase === 'choice') run.choose(true)
      if (run.lampReach && Math.abs(run.position - run.lampReach.at) < 0.05) {
        run.releaseJump('j')
        run.tap()
      }
      if (run.path !== course.path && run.phase === 'oops') break
      if (run.path !== course.path && run.footing && !run.snowball.rolling) {
        const probe = run.position + 0.32
        if (!run.solidTracks().some((piece) => contains(piece, probe))) {
          run.releaseJump('j')
          run.pressJump('j')
        }
      }
      run.advance(STEP)
    }
    const branch = run.path
    expect(branch).not.toBe(course.path)
    expect(run.phase).toBe('oops')
    const lit = (branch.lamps ?? []).filter((lamp) => run.lamps.isLit(lamp))
    while (run.phase === 'oops') run.advance(STEP)
    expect(run.phase).toBe('restart')
    expect(run.path).toBe(branch)
    for (const lamp of lit) expect(run.lamps.isSolid(lamp, run.age)).toBe(true)
  })

  it('lands repeated manual jumps on the dragon and at the branch exit', () => {
    const { run, oops } = play(shadowTheatre, 'manual', [true, true], true)
    expect(run.phase).toBe('finish')
    expect(oops).toBe(0)
  })

  it('returns a fall in the fox gorge to a flat run-up on foot', () => {
    const run = new CloudPawsRun(snowMammoth)
    run.tap()
    for (let frame = 0; frame < 120 * 120 && run.phase !== 'oops'; frame++) {
      if (run.phase === 'choice') run.choose(false)
      run.advance(STEP)
    }
    expect(run.phase).toBe('oops')
    const [tuft] = snowMammoth.path.brambles
    expect(run.position).toBeGreaterThan(tuft[0] - 0.4)
    while (run.phase === 'oops') run.advance(STEP)
    expect(run.phase).toBe('restart')
    expect(run.snowball.rolling).toBe(false)
    expect(tuft[0] - run.position).toBeGreaterThan(0.95)
    expect(run.position).toBeGreaterThan(snowMammoth.path.snow![1].end)
  })
})

describe('felt stage camera', () => {
  for (const course of [shadowTheatre, snowMammoth]) {
    it.each(['auto', 'manual'] as const)(
      `holds the deck steady through a %s jump in ${course.path.theme}`,
      (mode) => {
        const run = new CloudPawsRun(course, () => {}, mode)
        if (mode === 'manual') run.holdDirection('bot', 1)
        else run.tap()
        for (let tick = 0; tick < 24; tick++) run.advance(STEP)
        const deck = run.cameraY
        const start = run.altitude
        run.tap()
        for (let tick = 0; tick < 24; tick++) run.advance(STEP)
        expect(run.altitude).toBeGreaterThan(start)
        expect(run.cameraY).toBeCloseTo(deck, 6)
      },
    )
  }
})

describe('shadow lamps', () => {
  it('nudges once towards the lamp after a short wait', () => {
    const signals: RunSignal[] = []
    const run = new CloudPawsRun(shadowTheatre, (event) => signals.push(event.signal))
    run.tap()
    while (!run.lampReach) run.advance(STEP)
    for (let t = 0; t < LAMP_NUDGE_SECONDS + 3; t += STEP) run.advance(STEP)
    expect(run.lampWait).toBeGreaterThan(LAMP_NUDGE_SECONDS)
    expect(signals.filter((signal) => signal === 'lampNudge')).toHaveLength(1)
    run.tap()
    expect(run.lampWait).toBe(0)
  })

  it('waits at a lamp in auto mode until it is pressed', () => {
    const run = new CloudPawsRun(shadowTheatre)
    run.tap()
    const lamp = shadowTheatre.path.lamps!.find((item) => !item.demo)!
    for (let frame = 0; frame < 120 * 20; frame++) run.advance(STEP)
    expect(run.phase).toBe('running')
    expect(run.position).toBeCloseTo(lamp.at, 1)
    expect(run.lampReach).toBe(lamp)
    expect(run.solidTracks()).not.toContain(lamp.shadows[0])
  })

  it('holds a walking or jumping manual runner at the lamp until the deck exists', () => {
    const run = new CloudPawsRun(shadowTheatre, undefined, 'manual')
    const lamp = shadowTheatre.path.lamps!.find((item) => !item.demo)!
    run.holdDirection('right', 1)
    for (let frame = 0; frame < 120 * 12; frame++) {
      if (run.footing && run.position >= lamp.at - 0.6) run.tap()
      run.advance(STEP)
    }
    expect(run.phase).toBe('running')
    expect(run.position).toBeCloseTo(lamp.at)
    run.pressLamp()
    for (let t = 0; t < SHADOW_REVEAL / 2; t += STEP) run.advance(STEP)
    expect(run.position).toBeCloseTo(lamp.at)
    for (let t = 0; t < SHADOW_REVEAL + 1.5; t += STEP) run.advance(STEP)
    expect(run.position).toBeGreaterThan(lamp.shadows[0].end)
  })

  it('lights once however often it is pressed, and the shadow carries only once grown', () => {
    const signals: RunSignal[] = []
    const run = new CloudPawsRun(shadowTheatre, (event) => signals.push(event.signal), 'manual')
    run.holdDirection('right', 1)
    const lamp = shadowTheatre.path.lamps!.find((item) => !item.demo)!
    while (!run.lampReach) run.advance(STEP)
    run.releaseDirection('right')
    const before = signals.filter((signal) => signal === 'lamp').length
    for (let i = 0; i < 10; i++) run.pressLamp()
    expect(signals.filter((signal) => signal === 'lamp').length - before).toBe(1)
    expect(run.solidTracks()).not.toContain(lamp.shadows[0])
    for (let t = 0; t <= SHADOW_REVEAL + STEP; t += STEP) run.advance(STEP)
    expect(run.solidTracks()).toContain(lamp.shadows[0])
  })

  it('lets a manual runner turn back near a lamp and press it later', () => {
    const run = new CloudPawsRun(shadowTheatre, undefined, 'manual')
    const lamp = shadowTheatre.path.lamps!.find((item) => !item.demo)!
    run.holdDirection('right', 1)
    while (!run.lampReach) run.advance(STEP)
    run.releaseDirection('right')
    run.holdDirection('left', -1)
    for (let i = 0; i < 120; i++) run.advance(STEP)
    expect(run.lampReach).toBeNull()
    run.releaseDirection('left')
    run.holdDirection('right', 1)
    while (!run.lampReach) run.advance(STEP)
    run.pressLamp()
    expect(run.lamps.isLit(lamp)).toBe(true)
  })

  it('switches modes beside a lamp without losing it', () => {
    const run = new CloudPawsRun(shadowTheatre)
    run.tap()
    for (let frame = 0; frame < 120 * 20; frame++) run.advance(STEP)
    expect(run.lampReach).not.toBeNull()
    run.setMode('manual')
    run.advance(STEP)
    expect(run.lampReach).not.toBeNull()
    run.pressLamp()
    run.setMode('auto')
    for (let t = 0; t < 1.5; t += STEP) run.advance(STEP)
    expect(run.position).toBeGreaterThan(shadowTheatre.path.lamps![1].at)
  })
})

describe('hedgehog yard', () => {
  const tuft = shadowTheatre.path.brambles.find(([, , , piece]) => piece.id === 'hedgehog-yard')!

  it('sits on flat floor with a flat landing after it', () => {
    const [start, end, , piece] = tuft
    const level = (at: number) => piece.points.filter(([x]) => x <= at).at(-1)![1]
    for (const at of [start - 0.6, start, end, end + 0.6]) expect(level(at)).toBe(-0.3)
    expect(piece.points.find(([x, y]) => x > end && y !== -0.3)![0] - end).toBeGreaterThan(0.6)
  })

  it.each(['auto', 'manual'] as const)(
    'lets the %s runner clear the tuft without a fall',
    (mode) => {
      for (const detours of [
        [true, false],
        [false, false],
      ] as [boolean, boolean][]) {
        const { run, oops } = play(shadowTheatre, mode, detours)
        expect(run.phase).toBe('finish')
        expect(oops).toBe(0)
        expect(run.secrets.has('hedgehog')).toBe(true)
      }
    },
  )

  it('is cleared by the shortest tap from anywhere in a generous window', () => {
    for (const lead of [0.2, 0.3, 0.4]) {
      const run = new CloudPawsRun(shadowTheatre)
      run.tap()
      let tapped = false
      for (let frame = 0; frame < 120 * 120 && run.position < tuft[1] + 0.8; frame++) {
        if (run.phase === 'choice') run.choose(false)
        if (run.lampReach && Math.abs(run.position - run.lampReach.at) < 0.05) run.tap()
        if (run.path === shadowTheatre.path && run.footing) {
          const ahead = shadowTheatre.path.brambles.find(
            ([start]) =>
              start - run.position > 0 && start - run.position <= (start === tuft[0] ? lead : 0.3),
          )
          if (ahead && (ahead !== tuft || !tapped)) {
            if (ahead === tuft) tapped = true
            run.tap()
          }
        }
        if (run.phase === 'oops') break
        run.advance(STEP)
      }
      expect(run.phase, 'lead ' + lead).toBe('running')
      expect(run.position).toBeGreaterThan(tuft[1])
    }
  })
})

describe('snowball', () => {
  it('adds a different coat at every bank without changing weight after the first', () => {
    const run = new CloudPawsRun(snowMammoth)
    run.tap()
    const lane = snowMammoth.path.snow![1]
    const layers: number[] = []
    for (let tick = 0; tick < 40 / STEP && run.position < lane.end + 0.1; tick++) {
      if (run.phase === 'choice') run.choose(false)
      run.advance(STEP)
      const ball = run.snowball
      if (run.position < lane.start || !ball.rolling) continue
      if (ball.layer !== layers.at(-1)) layers.push(ball.layer)
      expect(ball.size).toBe(ball.layer === 0 ? 'small' : 'large')
    }
    expect(layers).toEqual([0, 1, 2, 3])
    expect(run.snowball.rolling).toBe(false)
    expect(run.snowball.layer).toBe(0)
  })

  it('turns the entire character upside down after half a circumference and unwinds on reversal', () => {
    const ball = new Snowball()
    ball.start(1, 0)
    const scale = 2.2
    const half = (Math.PI * ball.radius(1)) / scale
    ball.rollBy(half, 1)
    expect(ball.angle(scale)).toBeCloseTo(Math.PI)
    ball.rollBy(half, 2)
    expect(ball.angle(scale)).toBeCloseTo(2 * Math.PI)
    ball.rollBy(-half * 3, 3)
    expect(ball.angle(scale)).toBeCloseTo(-Math.PI)
  })

  it('keeps the spin continuous when growing and counts a bank once on reversal', () => {
    const ball = new Snowball()
    ball.start(1, 0)
    ball.rollBy(0.3, 1)
    const start = ball.angle(2)
    const radius = ball.radius(1)
    expect(ball.grow(1, 6.4)).toBe(true)
    expect(ball.angle(2)).toBeCloseTo(start)
    expect(ball.radius(1)).toBe(radius)
    expect(ball.radius(1.15)).toBeGreaterThan(radius)
    expect(ball.radius(1.15)).toBeLessThan(ball.radius(1.5))
    expect(ball.radius(1, true)).toBe(ball.radius(1.5))
    ball.rollBy(-0.1, 2)
    expect(ball.angle(2)).not.toBe(start)
    expect(ball.grow(2, 6.4)).toBe(false)
    expect(ball.layer).toBe(1)
    ball.rollBy(0.1, 3)
    expect(ball.angle(2)).toBeCloseTo(start)
    ball.stop()
    ball.start(1, 4)
    expect(ball.angle(2)).toBe(0)
    expect(ball.grow(5, 6.4)).toBe(true)
  })

  it('rolls small, grows on fresh snow, bursts a drift and sheds with a jump', () => {
    const signals: RunSignal[] = []
    const run = new CloudPawsRun(snowMammoth, (event) => signals.push(event.signal))
    run.tap()
    const [lane] = snowMammoth.path.snow!
    const [drift] = snowMammoth.path.drifts!
    while (run.position < lane.start + 0.2) run.advance(STEP)
    expect(run.snowball.size).toBe('small')
    while (run.position < lane.banks[0] + 0.2) run.advance(STEP)
    expect(run.snowball.size).toBe('large')
    while (run.position < drift.at + 0.2) run.advance(STEP)
    expect(run.snowball.smashed.has(drift)).toBe(true)
    expect(signals).toContain('smash')
    run.pressJump('j')
    run.releaseJump('j')
    expect(run.snowball.rolling).toBe(false)
    for (let t = 0; t < 0.3; t += STEP) run.advance(STEP)
    // The same lane does not catch the runner again until it is left.
    expect(run.snowball.rolling).toBe(false)
    while (run.position < lane.end + 0.4) {
      if (run.footing && !run.solidTracks().some((piece) => contains(piece, run.position + 0.32)))
        run.tap()
      run.advance(STEP)
    }
    expect(run.snowball.rolling).toBe(false)
  })

  it('reaches the upper pocket only by jumping off the kicker', () => {
    const path = snowMammoth.path
    const pocket = path.gifts.findIndex((gift) => gift.elevation > -0.2 && gift.at > 40)
    expect(pocket).toBeGreaterThan(-1)
    const kicker = path.kickers![0]
    for (const kick of [false, true]) {
      const run = new CloudPawsRun(snowMammoth)
      run.tap()
      for (let frame = 0; frame < 120 * 120 && run.position < 44.5; frame++) {
        if (run.phase === 'choice') run.choose(false)
        if (run.footing && !run.snowball.rolling) {
          const tuft = path.brambles.some(
            ([start]) => start - run.position > 0.2 && start - run.position < 0.42,
          )
          if (tuft) {
            run.releaseJump('j')
            run.pressJump('j')
          }
        }
        if (
          kick &&
          run.snowball.rolling &&
          run.position >= kicker.at - 0.3 &&
          run.position < kicker.at
        ) {
          run.releaseJump('j')
          run.pressJump('j')
        }
        run.advance(STEP)
      }
      expect(run.collected.has(run.giftKey(pocket, path)), `kick ${kick}`).toBe(kick)
    }
  })
})

describe('finish', () => {
  it('keeps a manual runner on the party floor after the finale', () => {
    const { run } = play(snowMammoth, 'manual', [false, false])
    expect(run.phase).toBe('finish')
    run.holdDirection('right', 1)
    for (let t = 0; t < 5; t += STEP) run.advance(STEP)
    expect(run.phase).toBe('finish')
    expect(run.footing).not.toBeNull()
  })

  it('lists nine levels in the picker', () => {
    expect(levels.map((level) => level.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
})
