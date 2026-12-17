import { describe, expect, it } from 'vitest'
import { contains, elevationAt, hazardAt, track } from './course'
import type { Course, MovingHazard, RoutePath } from './course'
import { factoryCourse } from './factoryCourse'
import { paperCourse } from './paperCourse'
import { CloudPawsRun } from './run'

const paperGeometryCourse = { ...paperCourse, path: { ...paperCourse.path, mice: [] } }

interface PlannedJump {
  at: number
  hazard?: MovingHazard
  grounded?: true
}

function jumpPlan(path: RoutePath): PlannedJump[] {
  const gaps = path.surface
    .slice(0, -1)
    .filter(
      (bed) =>
        !path.motions?.some(({ from }) => from === bed) &&
        !path.wallClimbs?.some(([first]) => first.from === bed),
    )
    .map(({ end }) => ({ at: end - 0.52, grounded: true as const }))
  const obstacles = path.brambles.map(([at]) => ({ at: at - 0.55 }))
  const moving = (path.movingHazards ?? []).map((hazard) => ({
    at: (hazard.kind === 'laser' ? hazard.at : hazard.from) - 0.56,
    hazard,
  }))
  return [...gaps, ...obstacles, ...moving].sort((a, b) => a.at - b.at)
}

function play(
  course: Course,
  wait = 0,
  plan = jumpPlan(course.path),
  takeBonus = false,
  endPhase: 'finish' | 'oops' | 'climb' = 'finish',
) {
  const run = new CloudPawsRun(course)
  const rides: string[] = []
  const landings = new Set<string>()
  const choices: number[] = []
  const glideLandings: number[] = []
  const slidePositions: { at: number; height: number }[] = []
  const climb: { at: number; height: number; direction: number }[] = []
  const step = 1 / 60
  for (let t = 0; t < wait; t += step) run.advance(step)
  run.tap()
  for (let i = 0; i < 12000 && run.phase !== endPhase; i++) {
    if (run.phase === 'oops')
      throw new Error(
        `Collision on ${run.path.id} at ${run.position.toFixed(3)} after ${run.age.toFixed(3)}s`,
      )
    if (run.phase === 'climb') {
      const at = run.position
      const height = run.altitude
      climb.push({ at, height, direction: run.facing })
      // The runner can wait on any perch and each tap launches just one hop.
      run.advance(0.064)
      expect(run.position).toBe(at)
      expect(run.altitude).toBe(height)
      run.tap()
      expect(run.travel?.kind).toBe('wallHop')
      rides.push('wallHop')
    }
    if (run.ninjaChoice) {
      choices.push(run.position)
      run.choose(takeBonus)
      if (run.travel?.kind === 'paperSlide') rides.push('paperSlide')
      if (takeBonus) plan.push(...jumpPlan(course.path))
    }
    const next = plan[0]
    if (next && run.phase === 'running') {
      const hazard = next.hazard
      const threshold =
        hazard?.kind === 'patrol' ? hazardAt(hazard, run.age + 0.36).at - 0.58 : next.at
      if (run.position >= threshold && (!next.grounded || run.footing)) {
        plan.shift()
        run.releaseJump('test')
        run.pressJump('test')
      }
    }
    const ride = run.travel
    if (ride?.kind === 'paperSlide') slidePositions.push({ at: run.position, height: run.altitude })
    run.advance(step)
    if (run.footing) landings.add(run.footing.id)
    if (run.travel && ride !== run.travel) rides.push(run.travel.kind)
    if (ride?.kind === 'parachute' && !run.travel) glideLandings.push(run.position)
  }
  expect(run.phase).toBe(endPhase)
  return { run, rides, climb, landings, choices, glideLandings, slidePositions }
}

function upperJumpPlan(path: RoutePath): PlannedJump[] {
  return path.tracks
    .filter(({ id }) => id.startsWith('paper-step-'))
    .map(({ start }) => ({ at: start - 1.02, grounded: true }))
}

describe('Cloud Paws paper and factory courses', () => {
  it('climbs the paper tower one hop at a time and crosses both folding bridges', () => {
    const { run, rides, climb, landings } = play(paperGeometryCourse)
    expect([...landings].slice(1, 5)).toEqual([
      'paper-stone-1',
      'paper-stone-2',
      'paper-stone-3',
      'paper-stone-4',
    ])
    expect([...landings].some((id) => id.startsWith('paper-step-'))).toBe(false)
    expect(rides).toEqual(['fold', 'wallHop', 'wallHop', 'wallHop', 'wallHop', 'wallHop', 'fold'])
    expect(climb.map(({ direction }) => direction)).toEqual([1, -1, 1, -1, 1])
    expect(climb.map(({ height }) => height)).toEqual([0.28, 0.62, 0.96, 1.3, 1.64])
    expect(climb[1].at).toBeGreaterThan(climb[2].at)
    expect(run.secrets).toEqual(new Set(['paperBird', 'paperStars']))
    expect(run.bag.length).toBeGreaterThan(6)
  })

  it('can switch to manual at the tower and freely climb every shelf in both directions', () => {
    const { run } = play(paperGeometryCourse, 0, jumpPlan(paperGeometryCourse.path), false, 'climb')
    expect(run.footing?.id).toBe('tower-floor')
    run.setMode('manual')
    expect(run.phase).toBe('running')
    expect(run.nextWallHop).toBeUndefined()

    const step = 1 / 120
    const moveTo = (at: number) => {
      const direction = at > run.position ? 1 : -1
      run.holdDirection('walk', direction)
      for (let frame = 0; frame < 240 && (at - run.position) * direction > 0; frame++) {
        run.advance(step)
        expect(run.phase).toBe('running')
      }
      run.releaseDirection('walk')
    }
    moveTo(34.55)
    expect(run.footing?.id).toBe('tower-floor')

    for (const [at, shelf] of [
      [35.81, 'right-window'],
      [34.78, 'left-window'],
      [35.81, 'right-ledge'],
      [34.78, 'left-ledge'],
      [35.89, 'tower-balcony'],
    ] as const) {
      run.pressJump('jump')
      moveTo(at)
      for (let frame = 0; frame < 180 && !run.footing; frame++) {
        run.advance(step)
        expect(run.phase).toBe('running')
      }
      run.releaseJump('jump')
      expect(run.footing?.id).toBe(shelf)
      expect(run.nextWallHop).toBeUndefined()
    }
    moveTo(36.18)
    expect(run.checkpoint).toBe(36.13)
  })

  it('walks past the lower staircase prompt in manual mode and can turn back freely', () => {
    const run = new CloudPawsRun(paperGeometryCourse, undefined, 'manual')
    run.holdDirection('right', 1)
    for (let frame = 0; frame < 1800 && run.position < 18.41 && run.phase === 'running'; frame++)
      run.advance(1 / 120)
    expect(run.phase).toBe('running')
    expect(run.footing?.id).toBe('lower-page')
    expect(run.position).toBeGreaterThan(18.32)
    expect(run.nextWallHop).toBeUndefined()

    run.releaseDirection('right')
    run.holdDirection('left', -1)
    for (let frame = 0; frame < 40; frame++) run.advance(1 / 120)
    expect(run.position).toBeLessThan(18.32)
    expect(run.footing?.id).toBe('lower-page')
  })

  it('rides both loops of the paper slide before landing on the gold book', () => {
    const { path } = paperCourse
    const steps = path.tracks.filter(({ id }) => id.startsWith('paper-step-'))
    const slide = path.motions!.find(({ kind }) => kind === 'paperSlide')!
    const plan: PlannedJump[] = [
      ...upperJumpPlan(path),
      ...jumpPlan(path).filter(({ at }) => at > slide.end),
    ]
    const { rides, landings, choices, run, slidePositions } = play(paperGeometryCourse, 0, plan)
    expect(choices).toHaveLength(1)
    expect(run.outfit).toBe('everyday')
    expect(steps).toHaveLength(9)
    expect([...landings].slice(1, 11)).toEqual([...steps.map(({ id }) => id), 'gold-book'])
    expect(rides).toEqual([
      'paperSlide',
      'fold',
      'wallHop',
      'wallHop',
      'wallHop',
      'wallHop',
      'wallHop',
      'fold',
    ])
    const firstLoop = slidePositions.findIndex(({ height }) => height > 2.4)
    expect(firstLoop).toBeGreaterThan(0)
    const secondDip = slidePositions.findIndex(
      ({ height }, index) => index > firstLoop && height < 0.92,
    )
    expect(secondDip).toBeGreaterThan(firstLoop)
    expect(
      slidePositions.slice(secondDip).some(({ at, height }) => at > 24.4 && height > 1.95),
    ).toBe(true)
    expect(Math.max(...slidePositions.map(({ at }) => at))).toBeGreaterThan(slide.end + 4.8)
    expect(slidePositions.at(-1)?.at).toBeCloseTo(slide.end, 1)
    expect(run.secrets).toContain('paperBird')
  })

  it('catches a jump past the lip of the paper slide and lands on the gold book', () => {
    const { path } = paperGeometryCourse
    const slide = path.motions!.find(({ kind }) => kind === 'paperSlide')!
    const { choices, rides, landings, slidePositions } = play(paperGeometryCourse, 0, [
      ...upperJumpPlan(path),
      { at: slide.at - 0.42, grounded: true },
      ...jumpPlan(path).filter(({ at }) => at > slide.end),
    ])
    expect(choices).toHaveLength(0)
    expect(rides[0]).toBe('paperSlide')
    expect(slidePositions[0].height).toBeGreaterThan(elevationAt(slide.from, slide.at))
    expect(landings.has('gold-book')).toBe(true)
  })

  it('takes the secret branch left, returns for the first gift and keeps the outfit to the finish', () => {
    const { path } = paperCourse
    const plan = upperJumpPlan(path)
    const { choices, landings, rides, climb, run, glideLandings } = play(
      paperGeometryCourse,
      0,
      plan,
      true,
    )
    expect(choices).toHaveLength(1)
    expect(climb.slice(0, 5).map(({ direction }) => direction)).toEqual([-1, -1, -1, -1, -1])
    expect([...landings].slice(10, 14)).toEqual([
      'ninja-shelf-1',
      'ninja-shelf-2',
      'ninja-shelf-3',
      'ninja-shelf-4',
    ])
    expect(rides.slice(0, 6)).toEqual([
      'wallHop',
      'wallHop',
      'wallHop',
      'wallHop',
      'wallHop',
      'parachute',
    ])
    expect(run.outfit).toBe('ninja')
    expect(glideLandings).toEqual([1.55])
    expect(run.collected.has(run.giftKey(0))).toBe(true)
  })

  it('can walk left of the starting point to pick up the costume directly from its shelf', () => {
    const { path } = paperCourse
    const glide = path.ninjaBonus!.glide
    const run = new CloudPawsRun(
      {
        ...paperGeometryCourse,
        path: { ...paperGeometryCourse.path, surface: [glide.from, ...path.surface] },
      },
      undefined,
      'manual',
    )
    expect(run.footing).toBe(glide.from)
    run.holdDirection('test', -1)
    for (let frame = 0; frame < 120 && run.phase === 'running'; frame++) run.advance(1 / 60)
    expect(run.position).toBeLessThan(0)
    expect(run.outfit).toBe('ninja')
    expect(run.travel?.kind).toBe('parachute')
    run.releaseDirection('test')
    for (let frame = 0; frame < 240 && run.travel; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('running')
    expect(run.position).toBe(glide.end)
    expect(run.footing).toBe(glide.to)
  })

  it('lands on a lower platform after walking off the high costume shelf', () => {
    const { path } = paperCourse
    const shelf = path.ninjaBonus!.glide.from
    const run = new CloudPawsRun(
      {
        ...paperGeometryCourse,
        path: { ...paperGeometryCourse.path, surface: [shelf, ...path.surface] },
      },
      undefined,
      'manual',
    )

    run.holdDirection('test', 1)
    for (let frame = 0; frame < 240 && run.position < 4.15; frame++) run.advance(1 / 60)
    run.releaseDirection('test')
    expect(run.footing).toBeNull()
    for (let frame = 0; frame < 120 && !run.footing; frame++) run.advance(1 / 60)

    expect(run.phase).toBe('running')
    expect(run.footing?.id).toBe('paper-step-1')
    expect(shelf.points[0][1] - run.altitude).toBeGreaterThan(1.8)

    run.holdDirection('test', 1)
    for (let frame = 0; frame < 240 && run.position < 7.75; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('running')
    expect(run.footing?.id).toBe('lower-page')

    const landing = run.position
    run.advance(1 / 60)
    expect(run.position).toBeGreaterThan(landing)
  })

  it('rescues the runner below the level after missing the jump off the roof', () => {
    const { path } = paperCourse
    const roof = path.surface.find(({ id }) => id === 'roof-page')!
    const plan = jumpPlan(path).filter(({ at }) => at < roof.end - 0.52)
    const { run } = play(paperGeometryCourse, 0, plan, false, 'oops')

    expect(run.position).toBeGreaterThan(roof.end)
    expect(run.altitude).toBeLessThan(-0.36)
    const checkpoint = run.checkpoint
    expect(checkpoint).toBe(48.9)
    for (let frame = 0; frame < 180 && run.phase === 'oops'; frame++) run.advance(1 / 60)

    expect(run.phase).toBe('restart')
    expect(run.position).toBe(checkpoint)
    expect(run.footing).toBe(roof)
  })

  it.each(['pencil-meadow', 'paper-stone-1', 'paper-stone-2', 'paper-stone-3', 'paper-stone-4'])(
    'falls from %s onto the lower page, climbs out and finishes',
    (entry) => {
      const { path } = paperCourse
      const entryEdge = path.surface.find(({ id }) => id === entry)!.end
      const plan = jumpPlan(path).filter(({ at }) => at < entryEdge - 0.52 || at >= 22.13)
      const { landings, climb } = play(paperGeometryCourse, 0, plan)
      expect(landings.has('lower-page')).toBe(true)
      expect(landings.has('gold-book')).toBe(true)
      expect(climb.slice(0, 5).map(({ height }) => height)).toEqual([
        expect.closeTo(-0.33),
        -0.18,
        -0.05,
        0.075,
        0.265,
      ])
    },
  )

  it.each([
    ['blue-book', 'lower-shelf-1'],
    ['green-book', 'lower-shelf-3'],
  ])('catches a fall from %s on %s near the exit', (entry, shelf) => {
    const { path } = paperCourse
    const entryEdge = path.surface.find(({ id }) => id === entry)!.end
    const plan = jumpPlan(path).filter(({ at }) => at < entryEdge - 0.52 || at >= 22.13)
    const { landings } = play(paperGeometryCourse, 0, plan)
    expect([...landings]).toContain(shelf)
    expect([...landings]).toContain('gold-book')
  })

  it('keeps the mouse moving through a checkpoint rescue and while waiting at the flag', () => {
    const run = new CloudPawsRun(paperCourse)
    const [mouse] = run.mice
    const spawn = mouse.pose.position
    run.tap()
    for (let frame = 0; frame < 360 && run.phase === 'running'; frame++) run.advance(1 / 60)
    expect(mouse.pose.position).toBeLessThan(spawn)
    expect(run.phase).toBe('oops')
    const collision = mouse.pose.position

    for (let frame = 0; frame < 180 && run.phase === 'oops'; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('restart')
    expect(run.position).toBe(run.checkpoint)
    expect(mouse.pose.position).toBeLessThan(collision)
    const afterRescue = mouse.pose.position
    run.advance(1 / 60)
    expect(mouse.pose.position).toBeLessThan(afterRescue)
  })

  it('keeps a mouse falling while the runner waits for the next shelf jump', () => {
    const blueBook = paperCourse.path.surface.find(({ id }) => id === 'blue-book')!
    const run = new CloudPawsRun({
      ...paperCourse,
      path: {
        ...paperCourse.path,
        mice: [{ at: blueBook.end - 0.02, track: blueBook, speed: 0.75 }],
      },
    })
    run.tap()
    for (let frame = 0; frame < 1200 && run.phase === 'running'; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('climb')
    run.tap()
    for (let frame = 0; frame < 90 && run.travel; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('climb')
    const [mouse] = run.mice
    run.advance(0.06)
    expect(mouse.pose.footing).toBeNull()
    const height = mouse.pose.altitude
    const position = run.position
    run.advance(0.06)
    expect(run.phase).toBe('climb')
    expect(run.position).toBe(position)
    expect(mouse.pose.altitude).toBeLessThan(height)
  })

  it('can jump over the first mouse and keep running', () => {
    const run = new CloudPawsRun(paperCourse)
    run.tap()
    while (run.position < 3.04 && run.phase === 'running') run.advance(1 / 60)
    run.pressJump('test')
    for (let frame = 0; frame < 180 && run.position < 4.9 && run.phase === 'running'; frame++)
      run.advance(1 / 60)
    expect(run.phase).toBe('running')
    expect(run.position).toBeGreaterThan(4.9)
    expect(run.mice[0].pose.position).toBeLessThan(run.position)
  })

  it('paces below the runner on another platform and chases again when the runner drops', () => {
    const run = new CloudPawsRun(paperCourse)
    const [mouse] = run.mice
    const meadow = mouse.pose.footing!
    const shelf = run.path.tracks.find(({ id }) => id === 'paper-step-1')!
    const at = 4.05
    const groundTarget = { at, y: elevationAt(meadow, at), footing: meadow }
    const shelfTarget = { at, y: elevationAt(shelf, at), footing: shelf }
    const advance = (target: typeof groundTarget) =>
      mouse.advance(1 / 60, run.path.tracks, -0.84, target)

    const spawn = mouse.pose.position
    for (let frame = 0; frame < 24; frame++) expect(advance(groundTarget)).toBe(false)
    const patrolCenter = mouse.pose.position
    expect(patrolCenter).toBeLessThan(spawn)

    let left = patrolCenter
    let right = patrolCenter
    for (let frame = 0; frame < 510; frame++) {
      expect(advance(shelfTarget)).toBe(false)
      expect(mouse.pose.footing).toBe(meadow)
      left = Math.min(left, mouse.pose.position)
      right = Math.max(right, mouse.pose.position)
    }
    expect(left).toBeLessThan(patrolCenter - 0.9)
    expect(right).toBeGreaterThan(patrolCenter + 0.9)

    let caught = false
    for (let frame = 0; frame < 180 && !caught; frame++) caught = advance(groundTarget)
    expect(caught).toBe(true)
  })

  it('lets a paper bird carry a mouse through the air and drop it through a real gap', () => {
    const run = new CloudPawsRun(paperCourse)
    const [mouse] = run.mice
    run.tap()
    for (let frame = 0; frame < 600 && !mouse.carried; frame++) run.advance(1 / 60)
    expect(mouse.carried).toBe(true)
    const [bird] = run.paperBirds
    expect(bird.pose.at).toBeCloseTo(mouse.pose.position)
    expect(mouse.pose.footing).toBeNull()
    const pickupHeight = mouse.pose.altitude

    for (let frame = 0; frame < 180 && mouse.pose.altitude < pickupHeight + 0.15; frame++)
      run.advance(1 / 60)
    expect(mouse.carried).toBe(true)
    expect(mouse.pose.altitude).toBeGreaterThan(pickupHeight + 0.15)

    for (let frame = 0; frame < 600 && mouse.carried; frame++) run.advance(1 / 60)
    expect(mouse.carried).toBe(false)
    const drop = mouse.pose.position
    expect(run.path.tracks.some((bed) => contains(bed, drop))).toBe(false)
    const releaseHeight = mouse.pose.altitude
    for (let frame = 0; frame < 180 && !mouse.fallen; frame++) run.advance(1 / 60)
    expect(mouse.fallen).toBe(true)
    expect(mouse.pose.position).toBe(drop)
    expect(mouse.pose.altitude).toBeLessThan(releaseHeight - 1)

    const rightEdge = paperCourse.path.birdPatrols![0].right
    for (let frame = 0; frame < 1200 && bird.pose.at > rightEdge; frame++) {
      const before = bird.pose.at
      run.advance(1 / 60)
      expect(run.paperBirds[0]).toBe(bird)
      expect(Math.abs(bird.pose.at - before)).toBeLessThan(0.12)
    }
    expect(bird.pose.at).toBeLessThanOrEqual(rightEdge)
  })

  it('keeps the same birds flying back and forth even without a mouse to catch', () => {
    const run = new CloudPawsRun(paperGeometryCourse)
    const flock = run.paperBirds
    const [bird] = flock
    const start = bird.pose.at
    for (let frame = 0; frame < 960 && bird.pose.facing === -1; frame++) {
      const before = bird.pose.at
      run.advance(1 / 60)
      expect(run.paperBirds).toBe(flock)
      expect(Math.abs(bird.pose.at - before)).toBeLessThan(0.06)
    }
    expect(bird.pose.at).toBeLessThan(start - 10)
    expect(bird.pose.facing).toBe(1)
    const turn = bird.pose.at
    for (let frame = 0; frame < 60; frame++) run.advance(1 / 60)
    expect(bird.pose.at).toBeGreaterThan(turn)
  })

  it('lets a chasing mouse fall through the gap between the roof and the next page', () => {
    const run = new CloudPawsRun(paperCourse)
    const roof = run.path.surface.find(({ id }) => id === 'roof-page')!
    const mouse = run.mice.find(({ pose }) => pose.footing === roof)!
    const target = 53.45
    for (let frame = 0; frame < 240 && !mouse.fallen; frame++) {
      const hit = mouse.advance(1 / 60, run.path.tracks, -0.84, {
        at: target,
        y: elevationAt(roof, roof.end),
      })
      expect(hit).toBe(false)
    }
    expect(mouse.fallen).toBe(true)
    expect(mouse.pose.position).toBeGreaterThan(roof.end)
    expect(mouse.pose.footing).toBeNull()

    run.tap()
    for (let frame = 0; frame < 540 && run.phase !== 'restart'; frame++) run.advance(1 / 60)
    expect(run.phase).toBe('restart')
    expect(mouse.fallen).toBe(true)
  })

  it.each([0, 0.82, 2.1])(
    'reaches the big robot through all three lifts, with a %ss delay',
    (wait) => {
      const { run, rides } = play(factoryCourse, wait)
      expect(rides).toEqual(['lift', 'lift', 'lift'])
      expect(run.checkpoint).toBe(107.5)
      expect(run.secrets).toContain('factoryGears')
      run.give()
      expect(run.giftFlight).toBeTruthy()
    },
  )

  it('warns before a beam can collide and cycles a patrol between its endpoints', () => {
    const items = factoryCourse.path.movingHazards!
    const laser = items.find((item) => item.kind === 'laser')!
    const patrol = items.find((item) => item.kind === 'patrol')!
    expect(hazardAt(laser, laser.period - laser.offset).state).toBe('idle')
    expect(hazardAt(laser, 0.63 * laser.period - laser.offset).state).toBe('warning')
    expect(hazardAt(laser, 0.85 * laser.period - laser.offset).state).toBe('active')
    expect(hazardAt(patrol, patrol.period - patrol.offset).at).toBeCloseTo(patrol.from)
    expect(hazardAt(patrol, 1.5 * patrol.period - patrol.offset).at).toBeCloseTo(patrol.to)
  })

  it.each([false, true])('stops the runner only while the beam is live (%s)', (active) => {
    const bed = track('test-gate', 'ground', [
      [-1, 0],
      [5, 0],
    ])
    const path: RoutePath = {
      ...factoryCourse.path,
      surface: [bed],
      tracks: [bed],
      length: 3,
      checkpoints: [0],
      zones: [factoryCourse.path.zones[0]],
      motions: [],
      gifts: [],
      secrets: [],
      movingHazards: [
        {
          kind: 'laser',
          at: 1,
          width: 0.3,
          height: 0.082,
          period: 6,
          offset: active ? 4.72 : 0,
          track: bed,
        },
      ],
    }
    const run = new CloudPawsRun({ length: path.length, path, adventures: [] })
    run.tap()
    for (let i = 0; i < 80 && run.phase === 'running'; i++) run.advance(1 / 60)
    expect(run.phase).toBe(active ? 'oops' : 'running')
    if (active) expect(run.position).toBeGreaterThan(0.84)
    else expect(run.position).toBeGreaterThan(1.15)
  })
})
