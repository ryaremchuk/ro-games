import { useEffect, useRef, useState } from 'react'
import AppLoader from '../../../shared/AppLoader'
import retry from '../../../shared/art/retry.webp'
import { playTone, getAudioContext } from '../../../shared/audio'
import lionSound from './lion.wav'
import { loadArt, sources } from './art'
import { Journey, players } from './journey'
import type { Action, Cue, Player } from './journey'
import { painter } from './paint'
import './jungle.css'

const labels = {
  jump: 'Стрибнути',
  boost: 'Підсадити друга',
  reach: 'Дострибнути до дзвіночка',
  catch: 'Зловити банан',
  peel: 'Почистити банан',
  give: 'Пригостити мавпочку',
  key: 'Відімкнути замок',
  wait: 'Почекати друга',
}
const tones: Record<Cue, number> = {
  jump: 405,
  boost: 300,
  reach: 546,
  catch: 665,
  peel: 817,
  give: 720,
  key: 910,
  wait: 0,
  bump: 159,
  win: 523,
  go: 330,
  reward: 1047,
  ring: 1250,
  clear: 800,
}
const names = ['Зайчик', 'Песик']
const colors = ['#60d9f3', '#ff8274']

function SymbolIcon({ action }: { action: Action | 'go' | 'pause' }) {
  if (action === 'catch' || action === 'give')
    return <img src={sources[action === 'catch' ? 'banana' : 'monkey']} alt="" />
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {action === 'go' && <path d="M12 32H51L33 14M51 32L33 50" />}
      {action === 'pause' && <path d="M21 15V49M43 15V49" />}
      {action === 'wait' && <circle cx="32" cy="32" r="8" fill="currentColor" />}
      {action === 'key' && (
        <>
          <circle cx="20" cy="20" r="13" fill="#ffe269" strokeWidth="5" />
          <path d="M29 29L54 54M47 47L55 39" />
        </>
      )}
      {action === 'peel' && (
        <g strokeWidth="4">
          <path fill="#fff1bd" d="M24 34Q35 25 33 8Q45 3 46 16Q48 31 37 41Z" />
          <path fill="#ffca36" d="M33 33Q15 23 5 38L23 37L13 54Q29 58 36 39L55 52Q56 34 33 33Z" />
        </g>
      )}
      {(action === 'jump' || action === 'reach' || action === 'boost') && (
        <>
          <path d="M14 30L32 12L50 30M32 14V42" />
          {action !== 'jump' && <path d="M11 46Q32 62 53 46" />}
        </>
      )}
    </svg>
  )
}

function status(run: Journey) {
  return {
    intro: run.intro,
    finished: run.finished,
    stop: run.stop,
    keys: run.keys,
    pads: players.map((i) => ({
      action: run.action(i),
      jumpHint: run.nearSnake(i),
      walking: run.team[i].walking,
      arrived: run.team[i].distance === run.at,
    })),
  }
}

export default function JungleStage({
  onBack,
  onReplay,
  onComplete,
}: {
  onBack: () => void
  onReplay: () => void
  onComplete: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sound = useRef<AudioBuffer | null>(null)
  const voice = useRef<AudioBufferSourceNode | null>(null)
  const [run] = useState(
    () =>
      new Journey((cue) => {
        if (cue === 'win') {
          onComplete()
          if (sound.current) {
            const ctx = getAudioContext()
            const source = ctx.createBufferSource()
            source.buffer = sound.current
            const gain = ctx.createGain()
            gain.gain.value = 0.64
            source.connect(gain).connect(ctx.destination)
            source.start()
            voice.current = source
          }
        }
        playTone(tones[cue], cue === 'ring' ? 650 : 190, 'sine', 0.09)
        if (cue === 'reward' || cue === 'ring' || cue === 'win')
          playTone(tones[cue] * 1.5, 430, 'sine', 0.06, 130)
      }),
  )
  const [view, setView] = useState(() => status(run))
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = canvas.current!
    let disposed = false,
      frame = 0
    const ctx = getAudioContext()
    void fetch(lionSound)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buffer) => {
        sound.current = buffer
      })
      .catch(() => {})
    void loadArt()
      .then((art) => {
        if (disposed) return
        const draw = painter(el, art, run)
        let last = performance.now(),
          signature = ''
        function animate(now: number) {
          run.tick(Math.max(0, Math.min(0.05, (now - last) / 1000)))
          last = now
          draw()
          const next = [
            run.intro,
            run.finished,
            run.stop,
            ...players.flatMap((i) => [
              run.action(i),
              run.nearSnake(i),
              run.team[i].walking,
              run.team[i].distance === run.at,
            ]),
          ].join()
          if (signature !== next) {
            signature = next
            setView(status(run))
          }
          frame = requestAnimationFrame(animate)
        }
        setLoaded(true)
        frame = requestAnimationFrame(animate)
      })
      .catch(() => {
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      voice.current?.stop()
    }
  }, [run])

  function press(i: Player, move: boolean) {
    if (move) run.walk(i)
    else run.act(i)
  }
  return (
    <div className="cloud-paws-stage jungle" data-stop={view.stop}>
      <canvas ref={canvas} aria-label="Двоє в джунглях" />
      {!loaded && !failed && <AppLoader />}
      <button
        className="cloud-paws-back felt-button"
        type="button"
        onClick={onBack}
        aria-label="До вибору рівня"
      >
        <span className="cloud-paws-grid-icon" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
      {loaded && view.intro && (
        <button
          className="felt-button jungle-skip"
          onClick={() => run.skip()}
          aria-label="Пропустити вступ"
        >
          <SymbolIcon action="go" />
        </button>
      )}
      {(view.finished || failed) && (
        <button
          className="felt-button jungle-again"
          onClick={onReplay}
          aria-label="Переграти рівень"
        >
          <img src={retry} alt="" />
        </button>
      )}
      {loaded && !view.intro && !view.finished && (
        <>
          <div
            className="jungle-keys felt-level"
            role="status"
            aria-label={`Ключі: ${view.keys} з 2`}
          >
            {players.map((i) => (
              <span key={i} style={{ opacity: i < view.keys ? 1 : 0.25, color: colors[i] }}>
                <SymbolIcon action="key" />
              </span>
            ))}
          </div>
          {players.map((i) => {
            const { action, jumpHint, walking, arrived } = view.pads[i]
            return (
              <div
                key={i}
                className="jungle-pad"
                role="group"
                aria-label={names[i]}
                style={{ color: colors[i] }}
              >
                <img className="jungle-face" src={i === 0 ? sources.body : sources.dog} alt="" />
                {[true, false].map((move) => {
                  const inactive = move ? arrived : action === 'wait'
                  const hint = !inactive && (move ? !walking : action !== 'jump' || jumpHint)
                  return (
                    <button
                      key={String(move)}
                      type="button"
                      className="felt-button"
                      data-hint={hint || undefined}
                      aria-label={move ? (walking ? 'Зупинитись' : 'Вперед') : labels[action]}
                      aria-disabled={inactive}
                      onPointerDown={(e) => {
                        if (e.button === 0) {
                          e.preventDefault()
                          press(i, move)
                        }
                      }}
                      onClick={(e) => {
                        if (e.detail === 0) press(i, move)
                      }}
                    >
                      <SymbolIcon action={move ? (walking ? 'pause' : 'go') : action} />
                    </button>
                  )
                })}
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}
