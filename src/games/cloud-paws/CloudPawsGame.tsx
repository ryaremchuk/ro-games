import Phaser from 'phaser'
import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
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
import { arena, bellVictory } from './drummer'
import { forks } from './forks'
import { LAMP_NUDGE_SECONDS } from './lamps'
import { completedLevelMask, isComplete, levels, recordCompletion, subscribeLevels } from './levels'
import type { Level } from './levels'
import { CloudPawsRun } from './run'
import type { ControlMode, RunEvent, RunSignal } from './run'
import './CloudPawsGame.css'

const JungleStage = lazy(() => import('./jungle/JungleStage'))
const WindStage = lazy(() => import('./wind/WindStage'))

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
  drummerCue: [235, 110],
  drummerHeavyCue: [152, 260],
  drummerOpen: [684, 210],
  drummerHit: [852, 220],
  lamp: [698.46, 260],
  roll: [261.63, 140],
  grow: [392, 200],
  smash: [196, 240],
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
  const isDrummer = course.encounter === 'drummer'
  const [ready, setReady] = useState(false)
  const [announcement, setAnnouncement] = useState(
    isDrummer
      ? 'Перестрибуй хвилі. Коли рука опуститься, стрибни на кнопку, що світиться.'
      : mode === 'manual'
        ? 'Тримай стрілку, щоб бігти. Окрема кнопка — для стрибка.'
        : initialAnnouncement,
  )
  const [view, setView] = useState({ phase: 'ready', count: 0, giving: false, hits: 0 })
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
      setView({
        phase: run.phase,
        count: run.bag.length,
        giving: !!run.giftFlight,
        hits: run.drummer?.hits ?? 0,
      })
    }
    if (event.signal === 'finish') onComplete()
    const sound = sounds[event.signal]
    if (sound) playTone(...sound, 'sine', 0.095)
    if (event.signal === 'lantern') playTone(1567.98, 620, 'sine', 0.045)
    if (event.signal === 'whaleBreach') {
      for (const [index, note] of [392, 523.25, 659.25, 783.99].entries()) {
        playTone(note, 510, 'sine', 0.052, index * 92)
      }
    }
    if (event.signal === 'whaleSplash') playTone(207.65, 360, 'sine', 0.055)
    if (event.signal === 'finish' && course.path.theme === 'ocean') {
      playTone(659.25, 610, 'sine', 0.07)
      playTone(783.99, 840, 'sine', 0.05)
    }
    if (event.signal === 'drummerStomp') {
      playTone(92, 215, 'triangle', 0.17)
      playTone(138, 110, 'sine', 0.085)
    }
    if (event.signal === 'drummerHeavyStomp') {
      playTone(72, 340, 'triangle', 0.2)
      playTone(108, 195, 'sine', 0.11, 38)
    }
    if (event.signal === 'drummerHit') {
      playTone(run.drummer?.hits === 1 ? 294 : 220, 280, 'triangle', 0.11)
      playTone(392, 160, 'sine', 0.055, 45)
    }
    if (event.signal === 'finish' && isDrummer) {
      playTone(784, 135, 'sine', 0.08)
      playTone(92, 320, 'triangle', 0.17, bellVictory.drop * 1000)
      playTone(263, 220, 'triangle', 0.085, bellVictory.drop * 1000)
      playTone(1046.5, 330, 'sine', 0.075, bellVictory.release * 1000)
    } else if (event.signal === 'finish' && course.path.theme === 'theatre') {
      for (const [index, note] of [523.25, 659.25, 783.99].entries())
        playTone(note, 520, 'triangle', 0.06, index * 140)
    } else if (event.signal === 'finish' && course.path.theme === 'snow') {
      playTone(130.81, 720, 'triangle', 0.09)
      playTone(783.99, 640, 'sine', 0.05, 260)
      playTone(1046.5, 520, 'sine', 0.045, 420)
    } else if (event.signal === 'finish' && course.path.theme === 'factory') {
      playTone(392, 610, 'triangle', 0.045)
      playTone(587.33, 830, 'sine', 0.065)
    }
    if (event.signal === 'drummerRescue') {
      for (const [index, note] of [523.25, 659.25, 783.99, 1046.5].entries()) {
        playTone(note, 480, 'triangle', 0.083, index * 100)
      }
      playTone(392, 680, 'sine', 0.085, 320)
      playTone(1318.5, 680, 'sine', 0.048, 490)
    }
  }

  const finished = view.phase === 'finish'
  const manual = mode === 'manual'
  const travelling = view.phase === 'travel'
  const climbing = view.phase === 'climb' || (travelling && run.travel?.kind === 'wallHop')
  const atStartOrFlag = view.phase === 'ready' || view.phase === 'restart'
  const waiting = (isDrummer || !manual) && atStartOrFlag
  const canChangeMode =
    atStartOrFlag || view.phase === 'running' || view.phase === 'climb' || view.phase === 'choice'
  const showControls = manual && !climbing && (atStartOrFlag || run.canMove || travelling)
  const manualFork = manual && view.phase === 'running' && !!run.choice
  const showFork = manualFork || (view.phase === 'choice' && (run.choice || run.ninjaChoice))
  const fork = run.choice ? forks[run.choice.kind] : null
  const mainRoute = fork && 'mainIcon' in fork ? fork : null
  // Felt forks carry a small sign: which way the branch goes, up the stage or down under it.
  const detourWay = mainRoute ? (mainRoute.outbound.endsWith('Up') ? 'up' : 'down') : null
  const mainWay = detourWay === 'up' ? 'down' : detourWay === 'down' ? 'up' : null
  const lampReady = view.phase === 'running' && !!run.lampReach
  return (
    <div className="cloud-paws-stage" data-manual={manual || undefined}>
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
      {ready && isDrummer && (
        <span
          className="cloud-paws-sr"
          role="status"
          aria-label={`Влучання: ${view.hits} з ${arena.goal}`}
        >
          {view.hits} / {arena.goal}
        </span>
      )}
      {ready && !isDrummer && (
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
      {ready && showFork && (
        <div className="cloud-paws-fork" role="group" aria-label="Вибір напрямку">
          <button
            className="cloud-paws-fork-tile cloud-paws-fork-adventure felt-button"
            type="button"
            aria-label={run.choice ? forks[run.choice.kind].label : 'До костюма ніндзя'}
            onClick={() => run.choose(true)}
          >
            {detourWay && (
              <span className="cloud-paws-fork-sign" data-way={detourWay} aria-hidden />
            )}
            {run.choice ? (
              <img src={artUrls[forks[run.choice.kind].icon]} alt="" />
            ) : (
              <span className="cloud-paws-ninja-icon" aria-hidden />
            )}
          </button>
          {!manualFork && (
            <button
              className="cloud-paws-fork-tile felt-button"
              type="button"
              aria-label={
                run.ninjaChoice
                  ? 'Далі паперовою гіркою'
                  : mainRoute
                    ? mainRoute.mainLabel
                    : course.path.theme === 'ocean'
                      ? 'Далі до міста'
                      : 'Головна стежка'
              }
              onClick={() => run.choose(false)}
            >
              {mainWay && <span className="cloud-paws-fork-sign" data-way={mainWay} aria-hidden />}
              <img
                src={
                  mainRoute
                    ? artUrls[mainRoute.mainIcon]
                    : course.path.theme === 'ocean'
                      ? artUrls.beacon
                      : artUrls.mainTrail
                }
                alt=""
              />
            </button>
          )}
        </div>
      )}
      {ready && showControls && <ManualControls run={run} travelling={travelling} />}
      {ready && (waiting || finished || climbing || lampReady) && (
        <div className="cloud-paws-actions">
          {lampReady && (
            <button
              className="cloud-paws-action cloud-paws-lamp felt-button"
              data-nudge={run.lampWait >= LAMP_NUDGE_SECONDS || undefined}
              type="button"
              onClick={() => run.pressLamp()}
              aria-label="Увімкнути лампу"
            >
              <img src={artUrls.lampIdle} alt="" />
            </button>
          )}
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
              aria-label={
                view.phase === 'restart'
                  ? 'Продовжити від прапорця'
                  : isDrummer
                    ? 'Почати бій'
                    : 'Побігли'
              }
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

  if (level && typeof level.course === 'string') {
    const Adventure = level.course === 'wind' ? WindStage : JungleStage
    return (
      <Suspense fallback={<AppLoader />}>
        <Adventure
          key={attempt}
          mode={mode}
          onMode={setMode}
          onBack={() => setLevel(null)}
          onReplay={() => setAttempt((n) => n + 1)}
          onComplete={() => recordCompletion(level)}
        />
      </Suspense>
    )
  }
  if (level && typeof level.course !== 'string') {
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
              data-encounter={
                typeof entry.course === 'string' ? entry.course : entry.course.encounter
              }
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
