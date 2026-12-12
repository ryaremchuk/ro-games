import Phaser from 'phaser'
import { useState, useSyncExternalStore } from 'react'
import AppLoader from '../../shared/AppLoader'
import cloud from '../../shared/art/felt-cloud.webp'
import retry from '../../shared/art/retry.webp'
import { playTone } from '../../shared/audio'
import PhaserGame from '../../shared/PhaserGame'
import { viewportSize } from '../../shared/viewport'
import CloudPawsScene from './CloudPawsScene'
import ManualControls from './ManualControls'
import { artUrls } from './art'
import type { Course } from './course'
import { forks } from './forks'
import { completedLevelMask, isComplete, levels, recordCompletion, subscribeLevels } from './levels'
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
  lantern: [1174.66, 420],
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
    if (event.signal === 'lantern') playTone(1567.98, 620, 'sine', 0.045)
    if (event.signal === 'finish' && course.path.theme === 'ocean') {
      playTone(659.25, 610, 'sine', 0.07)
      playTone(783.99, 840, 'sine', 0.05)
    }
    if (event.signal === 'finish' && course.path.theme === 'factory') {
      playTone(392, 610, 'triangle', 0.045)
      playTone(587.33, 830, 'sine', 0.065)
    }
  }

  const finished = view.phase === 'finish'
  const manual = mode === 'manual'
  const travelling = view.phase === 'travel'
  const climbing = view.phase === 'climb' || (travelling && run.travel?.kind === 'wallHop')
  const atStartOrFlag = view.phase === 'ready' || view.phase === 'restart'
  const waiting = !manual && atStartOrFlag
  const canChangeMode = atStartOrFlag || view.phase === 'running'
  const showControls =
    manual && !climbing && (atStartOrFlag || view.phase === 'running' || travelling)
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
            aria-label={forks[run.choice.kind].label}
            onClick={() => run.choose(true)}
          >
            <img src={artUrls[forks[run.choice.kind].icon]} alt="" />
          </button>
          <button
            className="cloud-paws-fork-tile felt-button"
            type="button"
            aria-label={course.path.theme === 'ocean' ? 'Далі до міста' : 'Головна стежка'}
            onClick={() => run.choose(false)}
          >
            <img src={course.path.theme === 'ocean' ? artUrls.beacon : artUrls.mainTrail} alt="" />
          </button>
        </div>
      )}
      {ready && showControls && <ManualControls run={run} travelling={travelling} />}
      {ready && (waiting || finished || climbing) && (
        <div className="cloud-paws-actions">
          {climbing && (
            <button
              className="cloud-paws-action cloud-paws-manual-jump felt-button"
              type="button"
              onClick={() => run.tap()}
              aria-label="Стрибнути на наступну поличку"
              aria-disabled={travelling}
            >
              <span className="cloud-paws-jump-icon" aria-hidden />
            </button>
          )}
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
  const completed = useSyncExternalStore(subscribeLevels, completedLevelMask)
  const [level, setLevel] = useState<Level | null>(null)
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
          const cleared = isComplete(entry, completed)
          const label = `Рівень ${entry.number}. ${entry.title}${cleared ? '. Пройдено' : ''}`
          return (
            <button
              className="cloud-paws-tile"
              key={entry.number}
              type="button"
              aria-label={label}
              onClick={() => setLevel(entry)}
            >
              <img className="cloud-paws-tile-art" src={entry.cover} alt="" />
              <span className="cloud-paws-number felt-level" aria-hidden>
                {entry.number}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
