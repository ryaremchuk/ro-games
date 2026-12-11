import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import type {} from '../src/games/slingshot/testHook'

const BASE = '/ro-games/'
const contentTypes: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
}

let temp: string
let server: Server
let appUrl: string
let staleIndex: string
let deploy = 'first'
let indexResponse: Promise<string> | undefined

test.beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'ro-games-pwa-'))
  for (const version of ['first', 'second']) {
    await promisify(execFile)(process.execPath, [
      resolve('node_modules/vite/bin/vite.js'),
      'build',
      '--outDir',
      join(temp, version),
    ])
  }
  staleIndex = await readFile(join(temp, 'first', 'index.html'), 'utf8')

  // Emulate a deploy which replaces the entire previous publish directory.
  // For one request the edge serves the old index with HTTP 200.
  server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://localhost')
    if (!url.pathname.startsWith(BASE)) {
      res.writeHead(404).end()
      return
    }
    const path = url.pathname.slice(BASE.length) || 'index.html'
    try {
      const body =
        deploy === 'second' && path === 'index.html' && indexResponse
          ? await indexResponse
          : await readFile(join(temp, deploy, path))
      res.writeHead(200, {
        'Content-Type': contentTypes[extname(path)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      res.end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  const address = server.address()
  if (address && typeof address !== 'string') appUrl = `http://127.0.0.1:${address.port}${BASE}`
})

test.afterAll(async () => {
  server?.closeAllConnections()
  server?.close()
  if (temp) await rm(temp, { recursive: true, force: true })
})

test('boots offline and applies only a complete release when the player returns home', async ({
  context,
  page,
  request,
}) => {
  const launcher = page.getByRole('main')
  const expectQuietLauncher = async () => {
    await expect(launcher).toBeVisible()
    await expect(launcher.getByRole('status')).toHaveCount(0)
    await expect(launcher).not.toContainText(/оновл|офлайн/i)
  }
  const entry = () => page.locator('script[type="module"][src]').getAttribute('src')
  const missingAssets: string[] = []
  page.on('requestfailed', (req) => {
    // Reloading the document can cancel a request that was still in flight.
    const error = req.failure()?.errorText
    if (error !== 'net::ERR_ABORTED' && new URL(req.url()).pathname.startsWith(`${BASE}assets/`)) {
      missingAssets.push(`${req.url()} (${error})`)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).pathname.startsWith(`${BASE}assets/`)) {
      missingAssets.push(`${response.url()} (HTTP ${response.status()})`)
    }
  })

  await page.goto(`${appUrl}?e2e`)
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  await expectQuietLauncher()
  const oldEntry = await entry()
  expect(oldEntry).toBeTruthy()

  await context.setOffline(true)
  await page.reload()
  await expectQuietLauncher()
  // First visit to this game, including its lazy bundle and Phaser assets.
  await page.getByRole('link', { name: 'Balloon Pop' }).click()
  await expect(page.locator('.phaser-game canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Back to home' }).click()

  const edge = Promise.withResolvers<string>()
  indexResponse = edge.promise
  deploy = 'second'
  try {
    await context.setOffline(false)
    await expect
      .poll(() =>
        page.evaluate(
          async () => (await navigator.serviceWorker.getRegistration())?.installing?.state,
        ),
      )
      .toBe('installing')
    const installing = await page.evaluateHandle(
      async () => (await navigator.serviceWorker.getRegistration())?.installing,
    )
    await expectQuietLauncher()
    edge.resolve(staleIndex)
    await expect.poll(() => installing.evaluate((worker) => worker!.state)).toBe('redundant')
    await expectQuietLauncher()
    expect(await entry()).toBe(oldEntry)
    expect((await request.get(new URL(oldEntry!, appUrl).href)).status()).toBe(404)
  } finally {
    indexResponse = undefined
    edge.resolve(staleIndex)
  }

  // Reconnecting retries the update. Finishing the download inside a game
  // leaves the page and its running round alone until its Home button is used.
  await context.setOffline(true)
  await page.getByRole('link', { name: 'Balloon Pop' }).click()
  let loads = 0
  page.on('domcontentloaded', () => loads++)
  await context.setOffline(false)
  await expect
    .poll(() =>
      page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state),
    )
    .toBe('installed')
  await expect(page.locator('.phaser-game canvas')).toBeVisible()
  expect(await entry()).toBe(oldEntry)
  expect(loads).toBe(0)

  await page.getByRole('button', { name: 'Back to home' }).click()
  await expect.poll(entry).not.toBe(oldEntry)
  await expectQuietLauncher()
  const newEntry = await entry()
  expect(newEntry).not.toBe(oldEntry)
  expect(loads).toBe(1)

  await context.setOffline(true)
  // A tab from the previous release can still ask for a removed asset.
  expect(await page.evaluate(async (url) => (await fetch(url!)).ok, oldEntry)).toBe(true)
  await page.reload()
  expect(await entry()).toBe(newEntry)
  await expectQuietLauncher()
  await page.getByRole('link', { name: 'Slingshot Birds' }).click()
  await page.waitForFunction(() => window.__slingshot?.state().canAim === true)
  expect(missingAssets).toEqual([])
})
