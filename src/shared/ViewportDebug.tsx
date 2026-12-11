import { useEffect, useState } from 'react'
import { safeAreaInset } from './viewport'

/**
 * Hidden diagnostics page (#/viewport-debug) for chasing iOS viewport bugs on
 * a real device — not registered in the game registry, adults only. Shows
 * every viewport metric plus colored edge markers so a screenshot tells us
 * which bottom edge each unit reaches, and whether the fixed viewport extends
 * any farther than the game shell.
 */
export default function ViewportDebug() {
  const [, setTick] = useState(0)

  useEffect(() => {
    const bump = () => setTick((t) => t + 1)
    window.addEventListener('resize', bump)
    window.addEventListener('orientationchange', bump)
    window.visualViewport?.addEventListener('resize', bump)
    window.visualViewport?.addEventListener('scroll', bump)
    const id = window.setInterval(bump, 1000)
    return () => {
      window.removeEventListener('resize', bump)
      window.removeEventListener('orientationchange', bump)
      window.visualViewport?.removeEventListener('resize', bump)
      window.visualViewport?.removeEventListener('scroll', bump)
      window.clearInterval(id)
    }
  }, [])

  const vv = window.visualViewport
  const root = document.getElementById('root')
  const probe = (sizing: string): string => {
    const el = document.createElement('div')
    el.style.cssText = `position:fixed;visibility:hidden;${sizing}`
    document.body.appendChild(el)
    const px = el.getBoundingClientRect().height.toFixed(1)
    el.remove()
    return px
  }
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone

  const rows: Array<[string, string]> = [
    ['screen.width × height', `${screen.width} × ${screen.height}`],
    ['window.inner W × H', `${window.innerWidth} × ${window.innerHeight}`],
    ['visualViewport W × H', vv ? `${vv.width.toFixed(1)} × ${vv.height.toFixed(1)}` : 'n/a'],
    ['visualViewport offsetTop', vv ? vv.offsetTop.toFixed(1) : 'n/a'],
    ['#root clientW × H', root ? `${root.clientWidth} × ${root.clientHeight}` : 'n/a'],
    ['Fixed inset: 0 height', probe('inset:0')],
    [
      '100svh / 100dvh / 100lvh',
      `${probe('height:100svh')} / ${probe('height:100dvh')} / ${probe('height:100lvh')}`,
    ],
    [
      'Safe-area top / bottom',
      `${probe('height:env(safe-area-inset-top, 0px)')} / ${safeAreaInset('bottom')}`,
    ],
    ['App top clearance', safeAreaInset('top').toFixed(1)],
    ['devicePixelRatio', String(window.devicePixelRatio)],
    ['standalone display-mode', String(window.matchMedia('(display-mode: standalone)').matches)],
    ['iOS Home Screen', String(standalone ?? 'n/a')],
  ]

  const marker = (column: number, height: string | undefined, color: string, label: string) => (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: `${column * 25}%`,
        width: '25%',
        bottom: height ? undefined : 0,
        height,
        pointerEvents: 'none',
        borderBottom: `4px solid ${color}`,
        boxSizing: 'border-box',
      }}
    >
      <span
        style={{
          position: 'absolute',
          bottom: 4,
          left: 8,
          color,
          font: 'bold 12px monospace',
          background: 'rgba(255,255,255,0.85)',
          padding: '1px 4px',
        }}
      >
        {label}
      </span>
    </div>
  )

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#fff3bf',
        color: '#1a1a1a',
        font: '13px/1.6 monospace',
        padding: 'calc(var(--app-safe-top) + 80px) 16px 16px',
        // The page itself paints the shell yellow; touches log a dot so the
        // "can I draw at the very bottom?" question is answerable here too.
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        const dot = document.createElement('div')
        dot.style.cssText = `position:fixed;left:${e.clientX - 6}px;top:${e.clientY - 6}px;width:12px;height:12px;border-radius:50%;background:#e8590c;z-index:99`
        e.currentTarget.appendChild(dot)
      }}
    >
      <table style={{ borderCollapse: 'collapse' }}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td style={{ paddingRight: 12, opacity: 0.7 }}>{k}</td>
              <td style={{ fontWeight: 700 }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {marker(0, `${root?.clientHeight ?? 0}px`, '#2f9e44', '#root')}
      {marker(1, '100dvh', '#1971c2', '100dvh')}
      {marker(2, undefined, '#7048e8', 'fixed inset: 0')}
      {marker(3, '100lvh', '#e03131', '100lvh')}
    </div>
  )
}
