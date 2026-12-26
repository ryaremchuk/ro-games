import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { playTone } from '../../../shared/audio'
import retry from '../../../shared/art/retry.webp'
import spark from '../../../shared/art/felt-spark.webp'
import AppLoader from '../../../shared/AppLoader'
import type { ControlMode } from '../run'
import { Journey, routeNames, length, checks } from './journey'
import type { Sound } from './journey'
import { prepare } from './theatre'
import './wind.css'

function sound(name: Sound) {
  const notes = {
    jump: 388,
    double: 618,
    fly: 432,
    star: 846,
    save: 668,
    start: 495,
    gate: 927,
    spring: 579,
    choose: 593,
    fall: 176,
    reward: 772,
    finish: 1012,
  }
  playTone(notes[name], name === 'star' ? 97 : 174, 'sine', 0.067)
  if (['save', 'reward', 'finish', 'gate'].includes(name))
    playTone(notes[name] * 1.5, 298, 'sine', 0.05, 103)
}
interface Props {
  mode: ControlMode
  onMode: (mode: ControlMode) => void
  onBack: () => void
  onComplete: () => void
  onReplay: () => void
}
export default function WindStage({ mode, onMode, onBack, onComplete, onReplay }: Props) {
  const [run] = useState(() => new Journey(mode, sound))
  const [loaded, setLoaded] = useState(false),
    [failed, setFailed] = useState(false)
  const [state, setState] = useState({ phase: run.phase, stars: 0, route: run.route, save: 0 })
  const canvas = useRef<HTMLCanvasElement>(null),
    stick = useRef<HTMLDivElement>(null),
    meter = useRef<HTMLDivElement>(null)
  const thumb = useRef<{ id: number; x: number; y: number } | null>(null)
  const complete = useRef(onComplete)
  useEffect(() => {
    complete.current = onComplete
  }, [onComplete])
  useEffect(() => {
    const ctrl = new AbortController(),
      keys = new Set<string>()
    let frame = 0,
      prev = 0,
      dispose: (() => void) | undefined
    let last = run.phase,
      count = 0,
      save = 0
    const el = canvas.current!
    function reset() {
      keys.clear()
      run.release()
      thumb.current = null
      stick.current?.removeAttribute('style')
      prev = 0
    }
    function key(e: KeyboardEvent) {
      if (
        ![
          'ArrowUp',
          'ArrowLeft',
          'ArrowRight',
          'ArrowDown',
          'Space',
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
        ].includes(e.code)
      )
        return
      if (
        e.target instanceof HTMLButtonElement &&
        e.code === 'Space' &&
        e.target.matches(':focus-visible')
      )
        return
      e.preventDefault()
      if (e.type === 'keyup') {
        keys.delete(e.code)
        if (e.code === 'Space') run.held = false
        return
      }
      if (e.repeat) return
      if (run.phase === 'choose') {
        run.pick(
          e.code === 'ArrowLeft' || e.code === 'KeyA'
            ? -1
            : e.code === 'ArrowRight' || e.code === 'KeyD'
              ? 1
              : 0,
        )
        return
      }
      keys.add(e.code)
      if (e.code === 'Space') run.tap()
    }
    function fail() {
      cancelAnimationFrame(frame)
      setFailed(true)
    }
    prepare(el, run, ctrl.signal)
      .then((view) => {
        if (!view) return
        dispose = view.dispose
        const pressed = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
        function update(now: number) {
          if (ctrl.signal.aborted || !view) return
          const dt = prev ? Math.max(0, Math.min(0.12, (now - prev) / 1000)) : 0
          prev = now
          if (!thumb.current && run.steering) {
            const x = pressed('ArrowRight', 'KeyD') - pressed('ArrowLeft', 'KeyA'),
              y = pressed('ArrowUp', 'KeyW') - pressed('ArrowDown', 'KeyS')
            const size = Math.max(1, Math.hypot(x, y))
            run.lateral = x / size
            run.forward = y / size
          }
          run.advance(dt)
          if (last !== run.phase || count !== run.stars || save !== run.save) {
            last = run.phase
            count = run.stars
            if (last === 'finish') complete.current()
            if (!run.steering) thumb.current = null
            save = run.save
            setState({ phase: last, stars: count, route: run.route, save })
          }
          if (el.dataset.phase !== run.phase) el.dataset.phase = run.phase
          if (el.dataset.route !== run.route) el.dataset.route = run.route
          if (el.dataset.jumps !== String(run.jumps)) el.dataset.jumps = String(run.jumps)
          if (meter.current) {
            const position = +((100 * run.distance) / length(run.route)).toFixed(2) + '%'
            if (meter.current.style.width !== position) meter.current.style.width = position
          }
          view.draw(dt)
          frame = requestAnimationFrame(update)
        }
        update(performance.now())
        setLoaded(true)
        const opts = { signal: ctrl.signal }
        window.addEventListener('keydown', key, opts)
        window.addEventListener('keyup', key, opts)
        window.addEventListener('blur', reset, opts)
        document.addEventListener('visibilitychange', reset, opts)
        el.addEventListener('webglcontextlost', fail, opts)
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          console.error(err)
          fail()
        }
      })
    return () => {
      ctrl.abort()
      cancelAnimationFrame(frame)
      dispose?.()
    }
  }, [run])
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left,
      y = e.clientY - box.top
    e.currentTarget.setPointerCapture(e.pointerId)
    if (run.steering && x < box.width * 0.5) {
      if (thumb.current) return
      thumb.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      if (stick.current) {
        stick.current.style.left = x + 'px'
        stick.current.style.top = y + 'px'
        stick.current.style.opacity = '1'
      }
    } else run.tap()
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const origin = thumb.current
    if (!origin || origin.id !== e.pointerId || !stick.current) return
    const dx = e.clientX - origin.x,
      dy = e.clientY - origin.y
    const extent = stick.current.offsetWidth * 0.37
    const divisor = Math.max(extent, Math.hypot(dx, dy))
    run.lateral = dx / divisor
    run.forward = -dy / divisor
    stick.current.style.setProperty('--dx', run.lateral * extent + 'px')
    stick.current.style.setProperty('--dy', -run.forward * extent + 'px')
  }
  function release(e: PointerEvent<HTMLCanvasElement>) {
    if (thumb.current?.id === e.pointerId) {
      thumb.current = null
      run.lateral = run.forward = 0
      stick.current?.removeAttribute('style')
    } else run.held = false
  }
  const manual = mode === 'manual',
    phase = state.phase
  const action = failed || phase === 'retry' || phase === 'finish' || phase === 'ready'
  return (
    <div className="cloud-paws-stage wind-stage" data-manual={manual || undefined}>
      <canvas
        ref={canvas}
        aria-label="Куди зникає вітер"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      />
      {!loaded && !failed && <AppLoader />}
      {loaded && !failed && (
        <>
          <div className="wind-meter">
            <div ref={meter} />
            {checks(state.route)
              .slice(1)
              .map((at) => (
                <img
                  key={at}
                  alt=""
                  src={spark}
                  data-lit={state.save >= at}
                  style={{ left: (100 * at) / length(state.route) + '%' }}
                />
              ))}
          </div>
          <div
            className="cloud-paws-bag felt-level"
            role="status"
            aria-label={'Іскорки: ' + state.stars}
          >
            <img src={spark} alt="" />
            {state.stars}
          </div>
          {phase === 'choose' && (
            <div className="wind-choices" role="group" aria-label="Вибір напрямку">
              {[-1, 0, 1].map((dir) => (
                <button
                  key={dir}
                  aria-label={
                    dir === 0 ? 'Головна стежка' : routeNames[run.hub * 2 + Number(dir > 0)]
                  }
                  onClick={() => run.pick(dir)}
                />
              ))}
            </div>
          )}
          {manual && phase === 'move' && (
            <>
              <div className="wind-stick" ref={stick} aria-hidden>
                <i />
              </div>
              <div className="wind-jump" aria-hidden>
                <span className="cloud-paws-jump-icon" />
              </div>
            </>
          )}
          {['ready', 'retry', 'move', 'choose'].includes(phase) && (
            <button
              className="cloud-paws-mode felt-button"
              type="button"
              aria-label="Ручне керування"
              aria-pressed={manual}
              onClick={() => {
                const next = manual ? 'auto' : 'manual'
                thumb.current = null
                run.setMode(next)
                onMode(next)
              }}
            >
              <span
                className={manual ? 'cloud-paws-mode-steering' : 'cloud-paws-mode-auto'}
                aria-hidden
              >
                <i />
                <i />
              </span>
            </button>
          )}
        </>
      )}
      {action && (loaded || failed) && (
        <div className="cloud-paws-actions">
          <button
            className="cloud-paws-action felt-button"
            type="button"
            aria-label={
              failed
                ? 'Повторити завантаження'
                : phase === 'finish'
                  ? 'Переграти рівень'
                  : phase === 'ready'
                    ? 'Побігли'
                    : 'Продовжити від прапорця'
            }
            onClick={() => (failed || phase === 'finish' ? onReplay() : run.tap())}
          >
            {!failed && phase === 'ready' ? (
              <span className="cloud-paws-play" aria-hidden />
            ) : (
              <img src={retry} alt="" />
            )}
          </button>
        </div>
      )}
      <button
        className="cloud-paws-back felt-button"
        type="button"
        aria-label="До вибору рівня"
        onClick={onBack}
      >
        <span className="cloud-paws-grid-icon" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
    </div>
  )
}
