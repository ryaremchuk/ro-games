import { reloadPage } from './reload'

const CHECK_INTERVAL = 5 * 60_000
const RETRY_DELAY = 30_000
const listeners = new Set<() => void>()
let applyingUpdate = false
let applyUpdate: (() => void) | undefined

export const isApplyingUpdate = () => applyingUpdate

export function subscribeToUpdates(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function applyReadyUpdate() {
  applyUpdate?.()
}

function setApplyingUpdate(next: boolean) {
  if (next === applyingUpdate) return
  applyingUpdate = next
  listeners.forEach((listener) => listener())
}

export function setupSWUpdates() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  const workers = navigator.serviceWorker
  const scope = new URL(import.meta.env.BASE_URL, window.location.origin).href
  const script = new URL('sw.js', scope).href
  let registration: ServiceWorkerRegistration | undefined
  let observedInstallation: ServiceWorker | null = null
  let activeRelease: string | undefined
  let activating: ServiceWorker | undefined
  let checking = false
  let reloading = false
  let retryTimer: number | undefined
  let activationTimer: number | undefined
  const visible = () => document.visibilityState === 'visible'

  function failed() {
    setApplyingUpdate(false)
    window.clearTimeout(retryTimer)
    if (navigator.onLine) retryTimer = window.setTimeout(check, RETRY_DELAY)
  }

  function apply() {
    // A PWA can resume inside a game. Only reload on the visible launcher.
    if (!visible() || !['', '#', '#/'].includes(window.location.hash) || reloading) return

    if (activeRelease && activeRelease !== __RO_RELEASE__) {
      reloading = true
      setApplyingUpdate(true)
      reloadPage()
      return
    }

    const waiting = registration?.waiting
    if (!registration?.active || waiting?.state !== 'installed' || activating === waiting) return
    activating = waiting
    setApplyingUpdate(true)
    window.clearTimeout(activationTimer)
    try {
      waiting.postMessage({ type: 'SKIP_WAITING' })
      activationTimer = window.setTimeout(() => {
        activating = undefined
        failed()
      }, 10_000)
    } catch {
      activating = undefined
      failed()
    }
  }

  function inspectRegistration() {
    const worker = registration?.installing
    if (worker && worker !== observedInstallation) {
      observedInstallation = worker
      worker.addEventListener('statechange', () => {
        if (observedInstallation !== worker) return
        if (worker.state === 'redundant') failed()
        if (worker.state === 'installed') inspectRegistration()
        if (worker.state === 'activated') readActiveRelease()
      })
    }

    if (registration?.active && registration.waiting?.state === 'installed') {
      apply()
    }
  }

  function watch(next: ServiceWorkerRegistration | undefined) {
    // getRegistration can return a registration for a broader origin scope.
    if (!next || next.scope !== scope || next === registration) return
    registration?.removeEventListener('updatefound', inspectRegistration)
    registration = next
    registration.addEventListener('updatefound', inspectRegistration)
    inspectRegistration()
  }

  function readActiveRelease() {
    workers.controller?.postMessage({ type: 'RO_GET_RELEASE' })
  }

  async function check() {
    if (checking || reloading || !visible()) return
    window.clearTimeout(retryTimer)
    checking = true
    try {
      if (!registration) watch(await workers.getRegistration(scope))
      apply()
      if (activating || reloading || registration?.installing) return
      if (!navigator.onLine) return

      if (registration?.updateViaCache === 'none') await registration.update()
      else watch(await workers.register(script, { scope, updateViaCache: 'none' }))

      inspectRegistration()
    } catch {
      failed()
    } finally {
      checking = false
    }
  }

  workers.addEventListener('message', (event) => {
    if (event.source !== workers.controller || event.data?.type !== 'RO_RELEASE') return
    activeRelease = event.data.release
    window.clearTimeout(activationTimer)
    activating = undefined
    if (activeRelease !== __RO_RELEASE__) apply()
    else setApplyingUpdate(false)
  })
  workers.addEventListener('controllerchange', readActiveRelease)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void check()
  })
  window.addEventListener('online', check)
  window.setInterval(check, CHECK_INTERVAL)
  applyUpdate = apply

  readActiveRelease()
  void check()
}
