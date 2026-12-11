/// <reference lib="webworker" />

interface ReleaseFile {
  url: string
  integrity: string
}

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: ReleaseFile[] }

const scope = self.registration.scope
const index = new URL('index.html', scope).href
const assets = new URL('assets/', scope).href
const cachePrefix = `ro-games-release:${encodeURIComponent(scope)}:`
const cacheName = `${cachePrefix}${__RO_RELEASE__}`
const legacyCache = `workbox-precache-v2-${scope}`
const files = new Map(self.__WB_MANIFEST.map((file) => [new URL(file.url, scope).href, file]))

async function previousReleases() {
  return (await caches.keys())
    .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
    .reverse()
}

async function download(url: string, file: ReleaseFile) {
  const requestUrl = new URL(url)
  if (!url.startsWith(assets)) requestUrl.searchParams.set('release', __RO_RELEASE__)
  const response = await fetch(requestUrl, {
    cache: 'reload',
    integrity: file.integrity,
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`Could not download ${file.url}: ${response.status}`)
  return response
}

async function reusableAsset(url: string, file: ReleaseFile, previous: string | undefined) {
  if (!previous || !url.startsWith(assets)) return
  const cached = await caches.match(url, { cacheName: previous })
  if (!cached) return
  const digest = await crypto.subtle.digest('SHA-256', await cached.clone().arrayBuffer())
  if (`sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}` === file.integrity) {
    return cached
  }
}

async function installRelease() {
  const previous = await previousReleases()
  const cache = await caches.open(cacheName)
  const entries = [...files]

  // Keep the active cache untouched. Bound concurrent downloads and wait for
  // each batch to settle before removing an incomplete release on failure.
  try {
    for (let offset = 0; offset < entries.length; offset += 12) {
      const batch = await Promise.allSettled(
        entries.slice(offset, offset + 12).map(async ([url, file]) => {
          const cached = await reusableAsset(url, file, previous[0])
          await cache.put(url, cached ?? (await download(url, file)))
        }),
      )
      const failure = batch.find((result) => result.status === 'rejected')
      if (failure) throw failure.reason
    }
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

self.addEventListener('install', (event) => event.waitUntil(installRelease()))

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // An open game in another tab may still request an old chunk or sprite.
      const previous = await previousReleases()
      const obsolete = previous.slice(2)
      if (previous.length >= 2) obsolete.push(legacyCache)
      await Promise.allSettled(obsolete.map((name) => caches.delete(name)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting())
  if (event.data?.type === 'RO_GET_RELEASE') {
    event.source?.postMessage({ type: 'RO_RELEASE', release: __RO_RELEASE__ })
  }
})

async function serveFile(url: string, file: ReleaseFile) {
  return (await caches.match(url, { cacheName })) ?? download(url, file)
}

async function serveOlderAsset(request: Request) {
  for (const name of [...(await previousReleases()), legacyCache]) {
    const cached = await caches.match(request, { cacheName: name })
    if (cached) return cached
  }
  return fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const atApp = url.origin + url.pathname === scope || url.origin + url.pathname === index
  const fileUrl = request.mode === 'navigate' && atApp ? index : url.href
  const file = files.get(fileUrl)
  if (file) event.respondWith(serveFile(fileUrl, file))
  else if (url.href.startsWith(assets)) event.respondWith(serveOlderAsset(request))
})
