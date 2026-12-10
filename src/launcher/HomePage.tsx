import { useRef } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { games } from '../games/registry'
import { levelFor } from '../shared/level'
import starIcon from '../shared/art/level-star.webp'
import './HomePage.css'

// Keep covers and appliqués separate so the grid can reflow independently.
const ART_URLS = import.meta.glob<string>(['./art/cover-*.webp', './art/felt-*.webp'], {
  eager: true,
  query: '?url',
  import: 'default',
})
function art(name: string): string {
  const url = ART_URLS[`./art/${name}.webp`]
  if (!url) throw new Error(`launcher: missing art "${name}"`)
  return url
}

interface Prop {
  name: string
  style: CSSProperties
  moves?: boolean
}

// Decorations live at the textile edges, below the touch targets.
const PROPS: Prop[] = [
  { name: 'star', style: { left: '3%', top: '3%', width: '10vmin', rotate: '-10deg' } },
  { name: 'ladybug', style: { left: '1.7%', top: '12%', width: '8vmin' }, moves: true },
  { name: 'shell', style: { right: '2.4%', top: '3%', width: '10vmin', rotate: '12deg' } },
  { name: 'butterfly', style: { right: '2.2%', top: '17%', width: '10vmin' }, moves: true },
  { name: 'leaf', style: { left: '2%', top: '32%', width: '8vmin', rotate: '-15deg' } },
  { name: 'leaf', style: { right: '2.5%', top: '42%', width: '9vmin', rotate: '66deg' } },
  { name: 'leaf', style: { left: '2.8%', bottom: '31%', width: '8vmin', rotate: '-25deg' } },
  { name: 'flower', style: { left: '3.2%', bottom: '3%', width: '12vmin', rotate: '-11deg' } },
  { name: 'castle', style: { right: '2.8%', bottom: '7%', width: '14vmin', rotate: '3deg' } },
  { name: 'bucket', style: { right: '6%', bottom: '2%', width: '11vmin', rotate: '-11deg' } },
]

/** Picture-only launcher: one big tile per game (a 3-4yo can't read yet). */
export default function HomePage() {
  const navigate = useNavigate()
  // Hidden adult entrance to #/viewport-debug: 7 fast taps on the launcher
  // BACKGROUND (tiles don't count). Standalone PWAs have no address bar, so a
  // gesture is the only way to reach diagnostics on the installed app.
  const taps = useRef<number[]>([])
  const onBackgroundTap = (e: PointerEvent) => {
    if (e.target !== e.currentTarget) return
    const now = performance.now()
    taps.current = [...taps.current.filter((t) => now - t < 3000), now]
    if (taps.current.length >= 7) {
      taps.current = []
      navigate('/viewport-debug')
    }
  }
  // The dice tile is a "surprise me" button: jumps straight into a random game.
  const surprise = () => {
    const game = games[Math.floor(Math.random() * games.length)]
    navigate(game.path)
  }
  // 3 tiles per row. With the dice surprise tile the grid is a full 3×3 (8
  // games + dice). The CSS uses the row count to shrink tiles so every row
  // fits on screen (the launcher must never scroll).
  const rows = Math.ceil((games.length + 1) / 3)
  return (
    <main className="home linen-surface" onPointerDown={onBackgroundTap}>
      <div className="home-deco" aria-hidden>
        {PROPS.map((prop, index) => (
          <img
            key={`${prop.name}-${index}`}
            className={prop.moves ? 'home-prop home-prop--moves' : 'home-prop'}
            style={prop.style}
            src={art(`felt-${prop.name}`)}
            alt=""
          />
        ))}
      </div>

      <div className="home-grid" style={{ '--rows': rows } as CSSProperties}>
        {games.map((game) => {
          // The SAME level the in-game badge shows (shared/level.ts —
          // level = stars + 1). Shown once the child has passed a level
          // (level > 1) so a fresh launcher stays uncluttered; free-play
          // games (no `leveled`) never carry it. Fresh on every visit since
          // navigating back home remounts this page.
          const level = game.leveled ? levelFor(game.id) : 1
          const showLevel = game.leveled && level > 1
          return (
            <Link
              key={game.id}
              to={game.path}
              className="home-tile"
              aria-label={showLevel ? `${game.title}, level ${level}` : game.title}
            >
              <img className="home-tile-cover" src={art(`cover-${game.id}`)} alt="" aria-hidden />
              {showLevel && (
                <span className="home-tile-stars felt-level" aria-hidden>
                  <img className="home-tile-stars-icon" src={starIcon} alt="" />
                  {level}
                </span>
              )}
            </Link>
          )
        })}
        <button type="button" className="home-tile" onClick={surprise} aria-label="Surprise game">
          <img className="home-tile-cover" src={art('cover-dice')} alt="" aria-hidden />
        </button>
      </div>
    </main>
  )
}
