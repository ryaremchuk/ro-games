import { test, expect } from '@playwright/test'
import { games } from '../src/games/registry'

const TILE_COUNT = games.length

test('launcher shows one tile per game, with Cloud Paws last', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('link')).toHaveCount(games.length)
  await expect(page.getByRole('link').last()).toHaveAccessibleName(/Хмаролап і сонні острови/)
  await expect(page.locator('.home-tile')).toHaveCount(TILE_COUNT)
  await page.screenshot({ path: 'e2e/__screenshots__/launcher.png' })
})

test('Cloud Paws can start any course from a fresh level picker', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./')
  await page.getByRole('link', { name: 'Хмаролап і сонні острови' }).click()
  const picker = page.getByRole('region', { name: 'Вибір рівня Хмаролапа' })
  const cards = picker.getByRole('button')
  await expect(cards).toHaveCount(8)
  for (const card of await cards.all()) await expect(card).toBeEnabled()
  for (const name of [
    'Рівень 6. Театр кишенькових тіней',
    'Рівень 7. Снігова майстерня мамонтів',
  ]) {
    // Open each new course twice to check it comes back after leaving.
    for (let visit = 0; visit < 2; visit++) {
      await picker.getByRole('button', { name }).click()
      await expect(page.getByRole('button', { name: 'Побігли' })).toBeVisible()
      await page.getByRole('button', { name: 'До вибору рівня' }).click()
    }
  }
  await picker.getByRole('button', { name: 'Рівень 5. Робот-дзвін' }).click()
  await expect(page.getByRole('button', { name: 'Почати бій' })).toBeVisible()
  await page.getByRole('button', { name: 'До вибору рівня' }).click()
  await picker.getByRole('button', { name: 'Рівень 4. Фабрика великих роботів' }).click()
  await expect(page.getByRole('button', { name: 'Побігли' })).toBeVisible()
  await page.getByRole('button', { name: 'До вибору рівня' }).click()
  await picker.getByRole('button', { name: 'Рівень 1. Сад під хмарами' }).click()
  const canvas = page.locator('.cloud-paws-stage canvas')
  await expect(canvas).toBeVisible()
  await expect(page.getByRole('button', { name: 'Побігли' })).toBeVisible()
  await canvas.tap({ position: { x: 260, y: 300 } })
  await expect(page.getByRole('status', { name: 'Гостинці: 1' })).toBeAttached()
  const fork = page.getByRole('group', { name: 'Вибір напрямку' })
  await expect(fork.getByRole('button', { name: 'Летіти вгору' })).toBeVisible()
  await fork.getByRole('button', { name: 'Головна стежка' }).click()
  await expect(fork).toHaveCount(0)
  await page.getByRole('button', { name: 'До вибору рівня' }).click()
  await expect(picker).toBeVisible()
  await expect(canvas).toHaveCount(0)
  expect(errors).toEqual([])
})

test('reopening a Cloud Paws level releases its Phaser resources', async ({ page }) => {
  await page.goto('./?e2e#/cloud-paws')
  const client = await page.context().newCDPSession(page)
  const canvas = page.locator('.cloud-paws-stage canvas')
  const level = page.getByRole('button', { name: /^Рівень 1\./ })
  const start = page.getByRole('button', { name: 'Побігли' })
  const back = page.getByRole('button', { name: 'До вибору рівня' })

  const countListeners = async (expression: string, type: string) => {
    const { result } = await client.send('Runtime.evaluate', { expression })
    if (!result.objectId) throw new Error(`Missing event target: ${expression}`)
    try {
      const { listeners } = await client.send('DOMDebugger.getEventListeners', {
        objectId: result.objectId,
      })
      return listeners.filter((listener) => listener.type === type).length
    } finally {
      await client.send('Runtime.releaseObject', { objectId: result.objectId })
    }
  }
  await expect(level).toBeVisible()
  const visibilityListeners = await countListeners('document', 'visibilitychange')
  let canvasesInUse: number | undefined
  for (let attempt = 0; attempt < 3; attempt++) {
    await level.click()
    await expect(start).toBeVisible()
    const activeCanvases = await page.evaluate(
      () =>
        (window as Window & { __cloudPaws: () => { canvasesInUse: number } }).__cloudPaws()
          .canvasesInUse,
    )
    canvasesInUse ??= activeCanvases
    expect(activeCanvases).toBe(canvasesInUse)
    await expect
      .poll(() => countListeners('document.querySelector(".cloud-paws-stage canvas")', 'wheel'))
      .toBe(1)
    await back.click()
    await expect(canvas).toHaveCount(0)
    // Phaser finishes its destroy at the start of its next animation frame.
    await expect
      .poll(() => countListeners('document', 'visibilitychange'))
      .toBe(visibilityListeners)
  }
})

test('Cloud Paws fills the iPad Home Screen app between the edge fades', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' })
    Object.defineProperty(navigator, 'standalone', { value: true })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
  })
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('./#/cloud-paws')
  // Simulate 100dvh excluding a strip that the fixed viewport can still fill.
  await page.addStyleTag({ content: '#root { height: calc(100dvh - 32px) }' })
  await page.getByRole('button', { name: 'Рівень 1. Сад під хмарами' }).click()

  const canvas = page.locator('.cloud-paws-stage canvas')
  const menu = page.getByRole('button', { name: 'До вибору рівня' })
  await expect.poll(() => canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 1024, height: 768 })
  await expect(menu).toHaveCSS('top', '60px')
  const fade = await page
    .locator('.game-surface')
    .evaluate((surface) => getComputedStyle(surface, '::after').backgroundImage)
  expect(fade).toContain('linear-gradient(to top,')
  expect(fade.match(/linear-gradient\(/g)).toHaveLength(2)
  await menu.click()
  await expect(page.getByRole('region', { name: 'Вибір рівня Хмаролапа' })).toBeVisible()
})

// Tiles must shrink to fit: the launcher never scrolls, on any screen.
const viewports = [
  { name: 'iPad portrait', width: 834, height: 1112 },
  { name: 'iPad landscape', width: 1112, height: 834 },
  { name: 'iPhone portrait', width: 390, height: 844 },
  { name: 'iPhone landscape', width: 844, height: 390 },
  { name: 'desktop', width: 1728, height: 1000 },
]

for (const vp of viewports) {
  test(`launcher fits without scrolling — ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('./')
    await expect(page.locator('.home-tile')).toHaveCount(TILE_COUNT)

    const overflow = await page.evaluate(() => {
      const home = document.querySelector('.home') as HTMLElement
      return {
        homeScroll: home.scrollHeight - home.clientHeight,
        docScroll: document.documentElement.scrollHeight - window.innerHeight,
      }
    })
    expect(overflow.homeScroll).toBeLessThanOrEqual(0)
    expect(overflow.docScroll).toBeLessThanOrEqual(0)

    // Every tile fully on screen, and square.
    for (const tile of await page.locator('.home-tile').all()) {
      const box = (await tile.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5)
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5)
      expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1)
      // Cap unchanged: tiles never exceed the old 960px-grid maximum.
      expect(box.width).toBeLessThanOrEqual(299)
    }
  })
}

test('opening a game and pressing home returns to the launcher', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Slingshot Birds' }).click()
  await expect(page).toHaveURL(/#\/slingshot$/)

  const home = page.getByRole('button', { name: 'Back to home' })
  await expect(home).toBeVisible()
  await home.click()

  await expect(page).toHaveURL(/#\/?$/)
  await expect(page.getByRole('link', { name: 'Slingshot Birds' })).toBeVisible()
})

test('the game canvas fills the app shell when its visible area changes', async ({ page }) => {
  await page.setViewportSize({ width: 834, height: 1112 })
  await page.goto('./')
  await page.getByRole('link', { name: 'Balloon Pop' }).click()

  const shell = page.locator('#root')
  const canvas = page.locator('.phaser-game canvas')
  await expect(canvas).toBeVisible()

  const expectSize = async (width: number, height: number) => {
    const bounds = { x: 0, y: 0, width, height }
    await expect.poll(() => shell.boundingBox()).toEqual(bounds)
    await expect.poll(() => canvas.boundingBox()).toEqual(bounds)
  }

  await expectSize(834, 1112)

  // Simulate CSS updating the available shell height without a window event.
  await shell.evaluate((el) => (el.style.height = '1040px'))
  await expectSize(834, 1040)

  await page.setViewportSize({ width: 1112, height: 834 })
  await shell.evaluate((el) => el.style.removeProperty('height'))
  await expectSize(1112, 834)
  await expect(page.getByRole('button', { name: 'Back to home' })).toBeInViewport()
})
