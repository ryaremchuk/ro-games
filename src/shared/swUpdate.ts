import { reloadPage } from './reload'

type UpdatePhase =
  | 'checking'
  | 'preparing'
  | 'downloading'
  | 'ready'
  | 'applying'
  | 'current'
  | 'updated'
  | 'offline'
  | 'failed'

interface UpdateStatus {
  phase: UpdatePhase
  offlineReady: boolean
}

const APPLIED_RELEASE = 'ro-games:applied-release'
const CHECK_INTERVAL = 5 * 60_000
const RETRY_DELAY = 30_000
const listeners = new Set<() => void>()
let status: UpdateStatus | null = null
let actions: { check: () => void; apply: () => void } | undefined

export const getUpdateStatus = () => status

export function subscribeToUpdates(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function retryUpdateCheck() {
  actions?.check()
}

export function applyReadyUpdate() {
  actions?.apply()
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
  let justUpdated = false
  try {
    justUpdated = sessionStorage.getItem(APPLIED_RELEASE) === __RO_RELEASE__
    if (justUpdated) sessionStorage.removeItem(APPLIED_RELEASE)
  } catch {
    // The release still opens when storage access is restricted.
  }

  const visible = () => document.visibilityState === 'visible'
  const offlineReady = () =>
    Boolean(workers.controller || registration?.active?.state === 'activated')

  function publish(phase: UpdatePhase) {
    const ready = offlineReady()
    if (status?.phase === phase && status.offlineReady === ready) return
    status = { phase, offlineReady: ready }
    listeners.forEach((listener) => listener())
  }

  function settled() {
    if ((activeRelease && activeRelease !== __RO_RELEASE__) || registration?.waiting) {
      publish('ready')
    } else {
      publish(navigator.onLine ? (justUpdated ? 'updated' : 'current') : 'offline')
    }
  }

  function failed() {
    publish(navigator.onLine ? 'failed' : 'offline')
    window.clearTimeout(retryTimer)
    if (navigator.onLine) retryTimer = window.setTimeout(check, RETRY_DELAY)
  }

  function apply() {
    // A PWA can resume inside a game. Only reload on the visible launcher.
    if (!visible() || !['', '#', '#/'].includes(window.location.hash) || reloading) return

    if (activeRelease && activeRelease !== __RO_RELEASE__) {
      reloading = true
      publish('applying')
      try {
        sessionStorage.setItem(APPLIED_RELEASE, activeRelease)
      } catch {
        // The marker only controls the confirmation shown after the reload.
      }
      reloadPage()
      return
    }

    const waiting = registration?.waiting
    if (!registration?.active || waiting?.state !== 'installed' || activating === waiting) return
    activating = waiting
    publish('applying')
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
      publish(offlineReady() ? 'downloading' : 'preparing')
      worker.addEventListener('statechange', () => {
        if (observedInstallation !== worker) return
        if (worker.state === 'redundant') failed()
        if (worker.state === 'installed') inspectRegistration()
        if (worker.state === 'activated') readActiveRelease()
      })
    }

    if (registration?.active && registration.waiting?.state === 'installed') {
      if (activating !== registration.waiting) publish('ready')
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
      if (!navigator.onLine) {
        publish('offline')
        return
      }

      publish('checking')
      if (registration?.updateViaCache === 'none') await registration.update()
      else watch(await workers.register(script, { scope, updateViaCache: 'none' }))

      inspectRegistration()
      if (status?.phase === 'checking') {
        if (offlineReady()) settled()
        else publish('preparing')
      }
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
    if (activeRelease !== __RO_RELEASE__) {
      publish('ready')
      apply()
    } else if (status?.phase === 'preparing') {
      settled()
    }
  })
  workers.addEventListener('controllerchange', readActiveRelease)
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void check()
  })
  window.addEventListener('online', check)
  window.addEventListener('offline', () => {
    if (status?.phase !== 'ready' && !activating && !reloading) publish('offline')
  })
  window.setInterval(check, CHECK_INTERVAL)
  actions = { check, apply }

  publish(navigator.onLine ? 'checking' : 'offline')
  readActiveRelease()
  void check()
}
