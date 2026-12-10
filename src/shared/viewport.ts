/** Phaser and the DOM use the same app shell dimensions, in CSS pixels. */
export function viewportSize(): { width: number; height: number } {
  const shell = document.getElementById('root')
  if (shell?.clientWidth && shell.clientHeight) {
    return { width: shell.clientWidth, height: shell.clientHeight }
  }

  const vv = window.visualViewport
  const doc = document.documentElement
  return {
    width: Math.max(Math.round(vv?.width || doc.clientWidth || window.innerWidth), 1),
    height: Math.max(Math.round(vv?.height || doc.clientHeight || window.innerHeight), 1),
  }
}

/**
 * The `env(safe-area-inset-*)` value in CSS px, measured off a throwaway probe
 * element (the only way to read `env()` from JS). Returns 0 when unsupported or
 * when there is no inset — e.g. desktop, or a device with no notch/home bar.
 * Full-bleed canvases (Scale.NONE + full-screen `#root`) don't get the inset
 * for free the way padded DOM layouts do, so a game that must stay clear of the
 * home-indicator / notch has to fold this into its own layout math.
 */
export function safeAreaInset(side: 'top' | 'bottom' | 'left' | 'right'): number {
  const el = document.createElement('div')
  el.style.cssText = `position:fixed;visibility:hidden;height:env(safe-area-inset-${side},0px)`
  document.body.appendChild(el)
  const px = el.getBoundingClientRect().height
  el.remove()
  return Number.isFinite(px) ? px : 0
}

/** Reflow when the shell resizes or a cached/suspended page comes back. */
export function onViewportResize(handler: () => void): () => void {
  const shell = document.getElementById('root')
  const observer =
    shell && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handler) : null
  if (observer && shell) observer.observe(shell)
  const resume = () => {
    if (document.visibilityState === 'visible') handler()
  }

  window.addEventListener('resize', handler)
  window.addEventListener('orientationchange', handler)
  window.addEventListener('pageshow', handler)
  window.visualViewport?.addEventListener('resize', handler)
  document.addEventListener('visibilitychange', resume)
  return () => {
    observer?.disconnect()
    window.removeEventListener('resize', handler)
    window.removeEventListener('orientationchange', handler)
    window.removeEventListener('pageshow', handler)
    window.visualViewport?.removeEventListener('resize', handler)
    document.removeEventListener('visibilitychange', resume)
  }
}
