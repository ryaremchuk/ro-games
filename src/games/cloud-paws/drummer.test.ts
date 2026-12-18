import { describe, expect, it } from 'vitest'
import { arena, drummerCourse } from './drummer'
import { CloudPawsRun } from './run'
import type { RunSignal } from './run'

function advanceUntil(run: CloudPawsRun, condition: () => boolean) {
  for (let i = 0; i < 720 && !condition(); i++) run.advance(1 / 60)
  expect(condition()).toBe(true)
}

function start() {
  const signals: RunSignal[] = []
  const run = new CloudPawsRun(drummerCourse, ({ signal }) => signals.push(signal))
  run.tap()
  return { run, fight: run.drummer!, signals }
}

describe('Bell robot', () => {
  it('lets a short jump clear a wave and a ground-level wave bumps only once', () => {
    const { run, fight, signals } = start()
    advanceUntil(run, () => fight.waves.some(({ at }) => at - run.position <= 0.56))
    run.tap()
    advanceUntil(run, () => fight.phase === 'opening')
    expect(signals).not.toContain('oops')

    const bumped = start()
    advanceUntil(bumped.run, () => bumped.fight.phase === 'opening')
    expect(bumped.signals.filter((signal) => signal === 'oops')).toHaveLength(1)
    expect(bumped.run.phase).toBe('running')
  })

  it('lights the button after the waves and finishes only on the third landing', () => {
    const { run, fight, signals } = start()
    for (let hit = 1; hit <= arena.goal; hit++) {
      const previousStomps = signals.filter((signal) => signal === 'drummerStomp').length
      advanceUntil(
        run,
        () => fight.phase === 'opening' && run.position === fight.autoTarget && !!run.footing,
      )
      expect(signals.filter((signal) => signal === 'drummerStomp')).toHaveLength(
        previousStomps + (hit === 1 ? 1 : 2),
      )
      expect(signals.filter((signal) => signal === 'drummerHeavyStomp')).toHaveLength(
        hit === 3 ? 1 : 0,
      )
      expect(fight.hits).toBe(hit - 1)
      run.tap()
      advanceUntil(run, () => fight.hits === hit)
      expect(run.phase).toBe(hit === arena.goal ? 'finish' : 'running')
      if (hit < arena.goal) expect(fight.buttonHitAge).toBeLessThan(1 / 60)
    }
    expect(signals).not.toContain('drummerRescue')
    advanceUntil(run, () => signals.includes('drummerRescue'))
    for (let i = 0; i < 120; i++) run.advance(1 / 60)
    expect(signals.filter((signal) => signal === 'finish')).toHaveLength(1)
    expect(signals.filter((signal) => signal === 'drummerRescue')).toHaveLength(1)
    expect(fight.phase).toBe('victory')
  })

  it('warns before the tall wave and rewards holding the jump', () => {
    for (const hold of [false, true]) {
      const { run, fight, signals } = start()
      for (const hit of [1, 2]) {
        advanceUntil(
          run,
          () => fight.phase === 'opening' && run.position === fight.autoTarget && !!run.footing,
        )
        run.tap()
        advanceUntil(run, () => fight.hits === hit)
      }
      advanceUntil(run, () =>
        fight.waves.some(({ at, heavy }) => heavy && at - run.position <= 0.82),
      )
      expect(signals.indexOf('drummerHeavyCue')).toBeLessThan(signals.indexOf('drummerHeavyStomp'))
      expect(signals.filter((signal) => signal === 'drummerHeavyCue')).toHaveLength(1)
      const bumps = signals.filter((signal) => signal === 'oops').length
      if (hold) run.pressJump('hold')
      else run.tap()
      advanceUntil(run, () => fight.phase === 'opening')
      expect(signals.filter((signal) => signal === 'oops')).toHaveLength(bumps + (hold ? 0 : 1))
    }
  })

  it('keeps an earned hit and extends the next opening after a miss', () => {
    const { run, fight } = start()
    advanceUntil(
      run,
      () => fight.phase === 'opening' && run.position === fight.autoTarget && !!run.footing,
    )
    run.tap()
    advanceUntil(run, () => fight.hits === 1)
    advanceUntil(run, () => fight.phase === 'opening')
    const firstOpened = run.age
    advanceUntil(run, () => fight.phase === 'recover')
    expect(fight.buttonHitAge).toBe(Infinity)
    const firstDuration = run.age - firstOpened
    advanceUntil(run, () => fight.phase === 'opening')
    const secondOpened = run.age
    advanceUntil(run, () => fight.phase === 'recover')
    expect(run.age - secondOpened).toBeGreaterThan(firstDuration + 0.8)
    expect(fight.hits).toBe(1)
  })

  it('allows a hit from the right in manual mode', () => {
    const run = new CloudPawsRun(drummerCourse, undefined, 'manual')
    const fight = run.drummer!
    run.holdDirection('right', 1)
    advanceUntil(run, () => run.position > arena.stompAt + 0.25)
    run.releaseDirection('right')
    advanceUntil(run, () => fight.phase === 'opening' && !!run.footing)
    run.holdDirection('left', -1)
    run.pressJump('jump')
    advanceUntil(run, () => run.position <= fight.autoTarget)
    run.releaseDirection('left')
    advanceUntil(run, () => fight.hits === 1)
    run.releaseJump('jump')
    expect(run.facing).toBe(-1)
  })

  it('walks off the visible edge of the arena and returns to the starting spot', () => {
    const run = new CloudPawsRun(drummerCourse, undefined, 'manual')
    run.holdDirection('left', -1)
    advanceUntil(run, () => run.position < 0)
    expect(run.footing).toBeNull()
    advanceUntil(run, () => run.phase === 'restart')
    expect(run.position).toBe(arena.spawn)
  })
})
