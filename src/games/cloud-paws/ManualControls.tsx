import { useState } from 'react'
import type { PointerEvent } from 'react'
import type { CloudPawsRun, HorizontalDirection } from './run'

type ManualControl = HorizontalDirection | 'jump'

export default function ManualControls({
  run,
  travelling,
}: {
  run: CloudPawsRun
  travelling: boolean
}) {
  const [heldPointers, setHeldPointers] = useState(() => new Map<number, ManualControl>())

  function pointerHandlers(control: ManualControl) {
    const source = control === 'jump' ? 'jump-button:pointer:' : 'pointer:'

    function release({ pointerId }: PointerEvent<HTMLButtonElement>) {
      if (control === 'jump') run.releaseJump(source + pointerId)
      else run.releaseDirection(source + pointerId)
      setHeldPointers((held) => {
        if (!held.has(pointerId)) return held
        const next = new Map(held)
        next.delete(pointerId)
        return next
      })
    }

    return {
      'data-held': [...heldPointers.values()].includes(control) || undefined,
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0 || travelling) return
        event.preventDefault()
        const { pointerId } = event
        event.currentTarget.setPointerCapture(pointerId)
        if (control === 'jump') run.pressJump(source + pointerId)
        else run.holdDirection(source + pointerId, control)
        setHeldPointers((held) => new Map(held).set(pointerId, control))
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    }
  }

  function directionButton(direction: HorizontalDirection) {
    const keySource = 'button:' + direction
    return (
      <button
        className="cloud-paws-move felt-button"
        type="button"
        aria-label={direction === -1 ? 'Йти ліворуч' : 'Йти праворуч'}
        aria-disabled={travelling}
        {...pointerHandlers(direction)}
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
        {...pointerHandlers('jump')}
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
