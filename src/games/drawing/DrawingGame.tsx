import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import PixelPad from '../../shared/pixel/PixelPad'
import PadIcon from '../../shared/pixel/PadIcon'
import { gridIcon } from '../../shared/pixel/icons'
import { DEFAULT_GRID_SIZE, GRID_SIZES } from '../../shared/pixel/grid'
import type { GridSize } from '../../shared/pixel/grid'
import { deleteDrawing, drawingsSnapshot, subscribeArt } from '../../shared/pixel/artStore'
import type { Drawing } from '../../shared/pixel/artStore'
import { drawingToCanvas } from '../../shared/pixel/drawingCanvas'
import { playTone } from '../../shared/audio'
import './DrawingGame.css'

export default function DrawingGame() {
  const [size, setSize] = useState<GridSize>(DEFAULT_GRID_SIZE)
  const [gallery, setGallery] = useState(false)
  const [reopened, setReopened] = useState<Drawing>()
  const [pageKey, setPageKey] = useState(0)
  const drawings = useSyncExternalStore(subscribeArt, drawingsSnapshot)

  // A new size is a new page. The old pad files any work when it unmounts.
  const pickSize = (next: GridSize) => {
    if (next === size) return
    setReopened(undefined)
    setSize(next)
    setPageKey((key) => key + 1)
    playTone(next === 16 ? 523 : next === 32 ? 659 : 784, 110, 'triangle', 0.09)
  }

  const reopen = (drawing: Drawing) => {
    setReopened(drawing)
    setSize(GRID_SIZES.find((value) => value === drawing.w) ?? DEFAULT_GRID_SIZE)
    setPageKey((key) => key + 1)
    setGallery(false)
    playTone(659, 120, 'triangle', 0.09)
  }

  const onDone = useCallback(() => {
    setReopened(undefined)
    setPageKey((key) => key + 1)
  }, [])

  const settings = (
    <>
      <div className="studio-grid-sizes" role="group" aria-label="Grid size">
        {GRID_SIZES.map((value) => (
          <button
            key={value}
            className="studio-button felt-button"
            type="button"
            aria-label={`Grid ${value} by ${value}`}
            aria-pressed={size === value}
            onClick={() => pickSize(value)}
          >
            <PadIcon
              name={gridIcon(value)}
              fallback={value === 16 ? '▦' : value === 32 ? '▩' : '▨'}
            />
          </button>
        ))}
      </div>
      <button
        className="studio-button studio-button--album felt-button"
        type="button"
        aria-label="My drawings"
        aria-haspopup="dialog"
        onClick={() => {
          setGallery(true)
          playTone(880, 110, 'sine', 0.08)
        }}
      >
        <PadIcon name="studio-album" fallback="🖼️" scale={0.82} />
      </button>
    </>
  )

  return (
    <>
      <PixelPad
        key={pageKey}
        size={size}
        initial={reopened}
        onDone={onDone}
        studioControls={settings}
        exposeTestApi
      />
      {gallery && <Gallery drawings={drawings} onPick={reopen} onClose={() => setGallery(false)} />}
    </>
  )
}

function Gallery({
  drawings,
  onPick,
  onClose,
}: {
  drawings: Drawing[]
  onPick: (drawing: Drawing) => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-label="My drawings"
      className="studio-album linen-surface"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <button
        type="button"
        className="studio-button studio-album__close felt-button"
        aria-label="Close my drawings"
        onClick={onClose}
      >
        ✕
      </button>
      {drawings.length === 0 ? (
        <div className="studio-album__empty" role="img" aria-label="No drawings yet">
          <PadIcon name="studio-album" fallback="🖼️" />
        </div>
      ) : (
        <div className="studio-album__pictures">
          {drawings.map((drawing) => (
            <div key={drawing.id} className="studio-album__picture">
              <button
                type="button"
                className="studio-album__open"
                aria-label={`Open drawing ${drawing.id}`}
                onClick={() => onPick(drawing)}
              >
                <Thumb drawing={drawing} />
              </button>
              <button
                type="button"
                className="studio-album__delete"
                aria-label={`Delete drawing ${drawing.id}`}
                onClick={() => deleteDrawing(drawing.id)}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </dialog>
  )
}

function Thumb({ drawing }: { drawing: Drawing }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (ref.current) drawingToCanvas(drawing, ref.current)
  }, [drawing])

  return <canvas ref={ref} aria-hidden="true" />
}
