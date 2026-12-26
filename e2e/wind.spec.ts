import { test, expect } from '@playwright/test'

test.use({
  viewport: { width: 768, height: 512 },
  deviceScaleFactor: 1,
  launchOptions: { args: ['--enable-unsafe-swiftshader'] },
})

test('Wind garden boots, handles a joystick plus jump, and reopens cleanly', async ({ page }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('./#/cloud-paws')
  const level = page.getByRole('button', { name: /Рівень 8\. Куди зникає вітер/ })
  const back = page.getByRole('button', { name: 'До вибору рівня' })
  const manual = page.getByRole('button', { name: 'Ручне керування' })
  const stage = page.locator('canvas[aria-label="Куди зникає вітер"]')
  await level.click()
  await expect(page.getByRole('button', { name: 'Побігли' })).toBeVisible({ timeout: 30000 })
  await expect(page.locator('.wind-meter img')).toHaveCount(8)
  await manual.tap()
  await expect(stage).toHaveAttribute('data-phase', 'move', { timeout: 15000 })
  // Real drag supplies pointer capture; the jump uses a second simultaneous touch.
  await page.mouse.move(145, 374)
  await page.mouse.down()
  await page.mouse.move(144, 285)
  await expect(page.locator('.wind-stick')).toHaveCSS('opacity', '1')
  await page.touchscreen.tap(580, 340)
  await page.touchscreen.tap(580, 340)
  await expect(stage).toHaveAttribute('data-jumps', '2', { timeout: 12000 })
  await expect
    .poll(() => page.locator('.wind-meter div').evaluate((n) => n.style.width), {
      timeout: 12000,
    })
    .not.toBe('0%')
  await page.mouse.up()
  await manual.tap()
  await expect(manual).toHaveAttribute('aria-pressed', 'false')
  await back.tap()
  await expect(stage).toHaveCount(0)
  await level.tap()
  await expect(page.getByRole('button', { name: 'Побігли' })).toBeVisible({ timeout: 30000 })
  await back.tap()
  await expect(level).toBeVisible()
  expect(errors).toEqual([])
})
