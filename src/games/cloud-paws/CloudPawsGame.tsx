import Phaser from 'phaser'
import { useState, useSyncExternalStore } from 'react'
import AppLoader from '../../shared/AppLoader'
import cloud from '../../shared/art/felt-cloud.webp'
import moon from '../../shared/art/felt-moon.webp'
import retry from '../../shared/art/retry.webp'
import star from '../../shared/art/level-star.webp'
import { playTone } from '../../shared/audio'
import PhaserGame from '../../shared/PhaserGame'
import { viewportSize } from '../../shared/viewport'
import CloudPawsScene from './CloudPawsScene'
import ManualControls from './ManualControls'
import { artUrls } from './art'
import type { Course } from './course'
import { canPlay, completedLevels, levels, recordCompletion, subscribeLevels } from './levels'
import type { Level } from './levels'
import { CloudPawsRun } from './run'
import type { ControlMode, RunEvent, RunSignal } from './run'
import './CloudPawsGame.css'

const sounds: Partial<Record<RunSignal, [number, number]>> = {
  jump: [343, 83],
  pickup: [792, 105],
  secret: [966, 160],
  checkpoint: [658, 210],
  oops: [185, 155],
  finish: [523, 300],
  give: [461, 83],
  cheer: [880, 185],
  choice: [526, 150],
  outfit: [714, 162],
}

const initialAnnouncement = 'Торкнися поля, щоб побігти й стрибати.'

function Stage({
  course,
  mode,
  onMode,
  onComplete,
  onBack,
  onReplay,
}: {
  course: Course
  mode: ControlMode
  onMode: (mode: ControlMode) => void
  onComplete: () => void
  onBack: () => void
  onReplay: () => void
}) {
  const [ready, setReady] = useState(false)
  const [announcement, setAnnouncement] = useState(
    mode === 'manual'
      ? 'Тримай стрілку, щоб бігти. Окрема кнопка — для стрибка.'
      : initialAnnouncement,
  )
  const [view, setView] = useState({ phase: 'ready', count: 0, giving: false })
  const [run] = useState(() => new CloudPawsRun(course, receive, mode))
  const [config] = useState<Omit<Phaser.Types.Core.GameConfig, 'parent'>>(() => {
    const size = viewportSize()
    class StageScene extends CloudPawsScene {
      constructor() {
        super(run, () => setReady(true))
      }
    }
    return {
      type: Phaser.CANVAS,
      backgroundColor: '#a6d5f1',
      scale: { mode: Phaser.Scale.NONE, ...size },
      scene: [StageScene],
      audio: { noAudio: true },
    }
  })

  function receive(event: RunEvent) {
    if (event.announcement) setAnnouncement(event.announcement)
    if (event.signal !== 'jump') {
      setView({ phase: run.phase, count: run.bag.length, giving: !!run.giftFlight })
    }
    if (event.signal === 'finish') onComplete()
    const sound = sounds[event.signal]
    if (sound) playTone(...sound, 'sine', 0.095)
  }

  const finished = view.phase === 'finish'
  const manual = mode === 'manual'
  const travelling = view.phase === 'travel'
  const waiting = view.phase === 'restart' || (!manual && view.phase === 'ready')
  const canChangeMode =
    view.phase === 'ready' || view.phase === 'running' || view.phase === 'restart'
  const showControls = manual && (view.phase === 'ready' || view.phase === 'running' || travelling)
  return (
    <div className="cloud-paws-stage">
      <PhaserGame config={config} />
      {!ready && <AppLoader />}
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
      {ready && canChangeMode && (
        <button
          className="cloud-paws-mode felt-button"
          type="button"
          aria-label="Ручне керування"
          aria-pressed={manual}
          title={manual ? 'Увімкнути автобіг' : 'Увімкнути ручне керування'}
          onClick={() => {
            const next = manual ? 'auto' : 'manual'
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
      {ready && (
        <div
          className="cloud-paws-bag felt-level"
          role="status"
          aria-label={'Гостинці: ' + view.count}
        >
          <img src={artUrls.basket} alt="" />
          <span aria-hidden>{view.count}</span>
        </div>
      )}
      <span className="cloud-paws-sr" role="status">
        {announcement}
      </span>
      {ready && view.phase === 'choice' && run.choice && (
        <div className="cloud-paws-fork" role="group" aria-label="Вибір напрямку">
          <button
            className="cloud-paws-fork-tile cloud-paws-fork-adventure felt-button"
            type="button"
            aria-label={run.choice.kind === 'sky' ? 'Летіти вгору' : 'Спуститися в шахту'}
            onClick={() => run.choose(true)}
          >
            <img src={run.choice.kind === 'sky' ? artUrls.mill : artUrls.pipeIcon} alt="" />
          </button>
          <button
            className="cloud-paws-fork-tile felt-button"
            type="button"
            aria-label="Головна стежка"
            onClick={() => run.choose(false)}
          >
            <img src={artUrls.mainTrail} alt="" />
          </button>
        </div>
      )}
      {ready && showControls && <ManualControls run={run} travelling={travelling} />}
      {ready && (waiting || finished) && (
        <div className="cloud-paws-actions">
          {waiting && (
            <button
              className="cloud-paws-action felt-button"
              type="button"
              onClick={() => run.tap()}
              aria-label={view.phase === 'restart' ? 'Продовжити від прапорця' : 'Побігли'}
            >
              {view.phase === 'restart' ? (
                <img src={retry} alt="" />
              ) : (
                <span className="cloud-paws-play" aria-hidden />
              )}
            </button>
          )}
          {finished && (
            <>
              {(view.count > 0 || view.giving) && (
                <button
                  className="cloud-paws-action cloud-paws-give felt-button"
                  type="button"
                  onClick={() => run.give()}
                  aria-disabled={view.giving}
                  aria-label="Дати гостинець другу"
                >
                  <img src={artUrls.basket} alt="" />
                </button>
              )}
              <button
                className="cloud-paws-action felt-button"
                type="button"
                onClick={onReplay}
                aria-label="Переграти рівень"
              >
                <img src={retry} alt="" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default function CloudPawsGame() {
  const completed = useSyncExternalStore(subscribeLevels, completedLevels)
  const [level, setLevel] = useState<(Level & { course: Course }) | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<ControlMode>('auto')

  if (level) {
    return (
      <Stage
        key={attempt}
        course={level.course}
        mode={mode}
        onMode={setMode}
        onComplete={() => recordCompletion(level)}
        onBack={() => setLevel(null)}
        onReplay={() => setAttempt((current) => current + 1)}
      />
    )
  }

  return (
    <section className="cloud-paws-levels linen-surface" aria-label="Вибір рівня Хмаролапа">
      <img className="cloud-paws-cloud cloud-paws-cloud-left" src={cloud} alt="" />
      <img className="cloud-paws-cloud cloud-paws-cloud-right" src={cloud} alt="" />
      <div className="cloud-paws-level-grid">
        {levels.map((entry) => {
          const playable = canPlay(entry, completed)
          const cleared = entry.number <= completed
          const label = [
            'Рівень ' + entry.number,
            entry.title,
            cleared ? 'Пройдено' : playable ? '' : 'Закрито',
          ]
            .filter(Boolean)
            .join('. ')
          return (
            <button
              className={'cloud-paws-tile' + (playable ? '' : ' cloud-paws-locked')}
              key={entry.number}
              type="button"
              disabled={!playable}
              aria-label={label}
              onClick={() => {
                if (canPlay(entry, completed)) setLevel(entry)
              }}
            >
              {entry.cover ? (
                <img className="cloud-paws-tile-art" src={entry.cover} alt="" />
              ) : (
                <img
                  className="cloud-paws-mystery"
                  src={entry.number % 2 === 0 ? cloud : moon}
                  alt=""
                />
              )}
              <span className="cloud-paws-number felt-level" aria-hidden>
                {entry.number}
              </span>
              {cleared ? (
                <img className="cloud-paws-completed" src={star} alt="" />
              ) : (
                !playable && <span className="cloud-paws-lock" aria-hidden />
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
