import { useEffect, useRef, useState } from 'react'
import AppLoader from '../../../shared/AppLoader'
import retry from '../../../shared/art/retry.webp'
import { playTone, getAudioContext } from '../../../shared/audio'
import barkSound from './bark.wav'
import lionSound from './lion.wav'
import { loadArt, sources } from './art'
import { Journey, players } from './journey'
import type { Action, Cue } from './journey'
import { forks, type Trip } from './trail'
import { painter } from './paint'
import './jungle.css'

const labels = {
  jump: 'Стрибнути',
  boost: 'Підсадити друга',
  reach: 'Дострибнути до дзвіночка',
  catch: 'Зловити банан',
  peel: 'Почистити банан',
  bark: 'Гавкнути на змію',
  key: 'Відімкнути замок',
  wait: 'Почекати друга',
}
const tones: Record<Cue, number> = {
  jump: 405,
  boost: 300,
  reach: 546,
  catch: 665,
  peel: 817,
  bark: 210,
  flag: 933,
  fall: 165,
  key: 910,
  wait: 0,
  bump: 159,
  win: 523,

  reward: 1047,
  ring: 1250,
  clear: 800,
}
const names = ['Зайчик', 'Песик']
const colors = ['#60d9f3', '#ff8274']

function SymbolIcon({ action }: { action: Action | 'go' }) {
  if (action === 'catch' || action === 'bark')
    return <img src={sources[action === 'catch' ? 'banana' : 'green']} alt="" />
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

const tripLabels: Record<Trip, string> = {
  coaster: 'Ще раз на американські гірки',
  snakes: 'У долину змій',
  toucan: 'Вгору до туканів',
  mushrooms: 'На грибну гірку',
}

function TripIcon({ trip }: { trip: Trip }) {
  if (trip === 'coaster')
    return (
      <svg viewBox="0 0 120 90" aria-hidden style={{ width: '86%' }}>
        {['#185477', '#27b7d3', '#b7fffa'].map((color, i) => (
          <path
            key={color}
            d="M10 50 Q28 77 54 77 C105 77 96 14 58 14 C15 14 18 77 61 77 Q94 77 109 53"
            fill="none"
            stroke={color}
            strokeWidth={[17, 12, 3][i]}
            strokeLinecap="round"
          />
        ))}
        <image
          href={sources.body}
          x="39"
          y="26"
          width="32"
          height="40"
          transform="rotate(154 55 46)"
        />
      </svg>
    )
  return (
    <img
      alt=""
      src={
        trip === 'snakes' ? sources.green : trip === 'toucan' ? sources.toucan : sources.mushroom
      }
    />
  )
}

function status(run: Journey) {
  return {
    intro: run.intro,
    finished: run.finished,
    stop: run.stop,
    choice: run.choice ? forks[run.forkIndex] : undefined,
    trip: run.trail.trip,
    ride: run.rider(0)?.kind,
    rescue: !!run.rescue,
    keys: run.keys,
    pads: players.map((i) => ({
      action: run.action(i),
      jumpHint: run.jumpHint(i),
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
  const sound = useRef<Partial<Record<Cue, AudioBuffer>>>({})
  const voice = useRef<AudioBufferSourceNode | null>(null)
  const [run] = useState(
    () =>
      new Journey((cue) => {
        if (cue === 'win') onComplete()
        const buffer = sound.current[cue]
        if (buffer) {
          const ctx = getAudioContext()
          const source = ctx.createBufferSource()
          source.buffer = buffer
          const gain = ctx.createGain()
          gain.gain.value = cue === 'bark' ? 0.42 : 0.64
          source.connect(gain).connect(ctx.destination)
          voice.current?.stop()
          source.start()
          voice.current = source
          if (cue === 'bark') return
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
    for (const [cue, url] of [
      ['win', lionSound],
      ['bark', barkSound],
    ] as const)
      void fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((buffer) => {
          if (!disposed) sound.current[cue] = buffer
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
          const view = status(run)
          const next = JSON.stringify(view)
          if (signature !== next) {
            signature = next
            setView(view)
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

  return (
    <div
      className="cloud-paws-stage jungle"
      data-stop={view.stop}
      data-ride={view.ride}
      data-trip={view.trip}
      data-rescue={view.rescue || undefined}
    >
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

          {view.choice ? (
            <div className="cloud-paws-fork jungle-fork" role="group" aria-label="Вибір напрямку">
              {(['up', 'down'] as const).map((way) => {
                const trip = view.choice![way]
                return (
                  <button
                    key={way}
                    type="button"
                    className={
                      'cloud-paws-fork-tile felt-button ' +
                      (way === 'up' ? 'cloud-paws-fork-adventure' : '')
                    }
                    onClick={() => run.choose(way)}
                    aria-label={tripLabels[trip]}
                  >
                    <TripIcon trip={trip} />
                    <span className="cloud-paws-fork-sign" data-way={way} aria-hidden />
                  </button>
                )
              })}
            </div>
          ) : (
            players.map((i) => {
              const { action, jumpHint } = view.pads[i]
              return (
                <div
                  key={i}
                  className="jungle-pad"
                  role="group"
                  aria-label={names[i]}
                  style={{ color: colors[i] }}
                >
                  <button
                    type="button"
                    aria-label={labels[action]}
                    aria-disabled={action === 'wait'}
                    onPointerDown={(e) => {
                      if (e.button === 0) {
                        e.preventDefault()
                        run.act(i)
                      }
                    }}
                    onClick={(e) => {
                      if (e.detail === 0) run.act(i)
                    }}
                  >
                    <span
                      className="jungle-hint felt-button"
                      data-hint={
                        (action !== 'wait' && (action !== 'jump' || jumpHint)) || undefined
                      }
                    >
                      <img
                        className="jungle-face"
                        src={i === 0 ? sources.body : sources.dog}
                        alt=""
                      />
                      <SymbolIcon action={action} />
                    </span>
                  </button>
                </div>
              )
            })
          )}
        </>
      )}
    </div>
  )
}
