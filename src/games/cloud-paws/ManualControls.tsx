import { useState } from 'react'
import type { PointerEvent } from 'react'
import type { CloudPawsRun, HorizontalDirection } from './run'

export default function ManualControls({
  run,
  travelling,
}: {
  run: CloudPawsRun
  travelling: boolean
}) {
  const [directionPointers, setDirectionPointers] = useState(
    () => new Map<number, HorizontalDirection>(),
  )

  function releaseDirectionPointer({ pointerId }: PointerEvent<HTMLButtonElement>) {
    run.releaseDirection('pointer:' + pointerId)
    setDirectionPointers((held) => {
      if (!held.has(pointerId)) return held
      const next = new Map(held)
      next.delete(pointerId)
      return next
    })
  }

  function directionButton(direction: HorizontalDirection) {
    const keySource = 'button:' + direction
    return (
      <button
        className="cloud-paws-move felt-button"
        type="button"
        aria-label={direction === -1 ? 'Йти ліворуч' : 'Йти праворуч'}
        aria-disabled={travelling}
        data-held={[...directionPointers.values()].includes(direction) || undefined}
        onPointerDown={(event) => {
          if (event.button !== 0 || travelling) return
          event.preventDefault()
          const { pointerId } = event
          event.currentTarget.setPointerCapture(pointerId)
          run.holdDirection('pointer:' + pointerId, direction)
          setDirectionPointers((held) => new Map(held).set(pointerId, direction))
        }}
        onPointerUp={releaseDirectionPointer}
        onPointerCancel={releaseDirectionPointer}
        onLostPointerCapture={releaseDirectionPointer}
        onKeyDown={(event) => {
          if (event.key !== ' ' && event.key !== 'Enter') return
          event.preventDefault()
          if (!event.repeat && !travelling) run.holdDirection(keySource, direction)
        }}
        onKeyUp={(event) => {
          if (event.key === ' ' || event.key === 'Enter') run.releaseDirection(keySource)
        }}
        onBlur={() => run.releaseDirection(keySource)}
      >
        <span
          className={direction === -1 ? 'cloud-paws-left-icon' : 'cloud-paws-right-icon'}
          aria-hidden
        />
      </button>
    )
  }

  return (
    <div className="cloud-paws-manual-controls" role="group" aria-label="Рух Хмаролапа">
      <div className="cloud-paws-direction-controls">
        {directionButton(-1)}
        {directionButton(1)}
      </div>
      <button
        className="cloud-paws-move cloud-paws-manual-jump felt-button"
        type="button"
        aria-label="Стрибнути"
        aria-disabled={travelling}
        onPointerDown={(event) => {
          if (event.button !== 0 || travelling) return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          run.pressJump('jump-button:pointer:' + event.pointerId)
        }}
        onPointerUp={(event) => run.releaseJump('jump-button:pointer:' + event.pointerId)}
        onPointerCancel={(event) => run.releaseJump('jump-button:pointer:' + event.pointerId)}
        onLostPointerCapture={(event) => run.releaseJump('jump-button:pointer:' + event.pointerId)}
        onKeyDown={(event) => {
          if (event.key !== ' ' && event.key !== 'Enter') return
          event.preventDefault()
          if (!event.repeat && !travelling) run.pressJump('jump-button:keyboard:' + event.key)
        }}
        onKeyUp={(event) => run.releaseJump('jump-button:keyboard:' + event.key)}
        onBlur={() => {
          run.releaseJump('jump-button:keyboard: ')
          run.releaseJump('jump-button:keyboard:Enter')
        }}
        onClick={(event) => {
          if (event.detail === 0 && !travelling) run.tap()
        }}
      >
        <span className="cloud-paws-jump-icon" aria-hidden />
      </button>
    </div>
  )
}
