import { test, expect } from '@playwright/test'

test('Two children ride between the forks, return from both side trails, recover together and rescue the lion', async ({
  page,
}) => {
  test.setTimeout(140000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./#/cloud-paws')
  const level = page.getByRole('button', { name: /Рівень 9\./ })
  await level.tap()
  const stage = page.locator('.jungle')
  const pads = page.locator('.jungle-pad')
  const snap = async (name: string) =>
    page.screenshot({ path: 'e2e/__screenshots__/jungle-' + name + '.jpg' })
  await page.getByRole('button', { name: 'Пропустити вступ' }).tap()
  await expect(pads).toHaveCount(2)
  await expect(pads.getByRole('button')).toHaveCount(2)
  // Tap far outside the visible buttons. Only the puppy takes the first branch.
  async function tap(i: number, name: string) {
    await page.waitForFunction(
      ({ i, name }) => {
        const button = document.querySelectorAll('.jungle-pad button')[i]
        return (
          button?.getAttribute('aria-label') === name &&
          (name !== 'Стрибнути' || !!button.querySelector('[data-hint]'))
        )
      },
      { i, name },
      { timeout: 24000 },
    )
    const { width, height } = page.viewportSize()!
    await page.touchscreen.tap(width * (i ? 0.72 : 0.28), height * 0.45)
  }
  const jump = async (i: number) => {
    await tap(i, 'Стрибнути')
  }
  await jump(1)
  await snap('hole')
  await page.getByRole('button', { name: 'Гавкнути на змію' }).waitFor()
  await snap('snake')
  await tap(1, 'Гавкнути на змію')
  await snap('branch')
  await tap(1, 'Підсадити друга')
  await snap('gate')
  await tap(0, 'Дострибнути до дзвіночка')
  // Let only the puppy cross. The bunny falls.
  await tap(1, 'Гавкнути на змію')
  await jump(1)
  await expect(stage).toHaveAttribute('data-rescue', 'true', { timeout: 6000 })
  await page.waitForTimeout(660)
  await snap('rescue')
  await Promise.all([jump(1), jump(0)])
  await tap(0, 'Зловити банан')
  await tap(1, 'Почистити банан')
  const fork = page.getByRole('group', { name: 'Вибір напрямку' })
  await expect(fork).toBeVisible({ timeout: 8000 })
  await expect(fork.getByRole('button', { name: 'Вгору до туканів' })).toBeVisible()
  await snap('fork')
  await page.setViewportSize({ width: 1112, height: 834 })
  await page.getByRole('button', { name: 'У долину змій' }).tap()
  await expect(stage).toHaveAttribute('data-trip', 'snakes')
  await page.getByRole('button', { name: 'Гавкнути на змію' }).waitFor()
  await snap('valley')
  await tap(1, 'Гавкнути на змію')
  await page.waitForSelector('.jungle:not([data-trip])', { timeout: 15000 })
  await tap(1, 'Гавкнути на змію')
  // The coaster carries both players through the open air without a jump tap.
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.jungle[data-ride="loop"]', { timeout: 10000 })
    if (!i) await snap('loop')
    if (i < 3) {
      await page.waitForSelector('.jungle[data-ride="flight"]', { timeout: 5000 })
      if (!i) {
        await page.waitForTimeout(220)
        await snap('flight')
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    await tap(1, 'Гавкнути на змію')
    await page.waitForSelector('.jungle-pad button[aria-label="Гавкнути на змію"]', {
      state: 'hidden',
    })
  }
  await Promise.all([jump(1), jump(0)])
  await tap(1, 'Гавкнути на змію')
  await snap('shower')
  await tap(1, 'Зловити банан')
  await tap(0, 'Почистити банан')
  await expect(fork).toBeVisible({ timeout: 8000 })
  await expect(fork.getByRole('button', { name: 'Ще раз на американські гірки' })).toBeVisible()
  await snap('fork2')
  await page.getByRole('button', { name: 'На грибну гірку' }).tap()
  await expect(stage).toHaveAttribute('data-trip', 'mushrooms')
  await page.waitForTimeout(1500)
  await snap('mushrooms')
  await page.waitForSelector('.jungle:not([data-trip])', { timeout: 12000 })
  await tap(1, 'Гавкнути на змію')
  await tap(0, 'Підсадити друга')
  await tap(1, 'Дострибнути до дзвіночка')
  await tap(1, 'Гавкнути на змію')
  await Promise.all([jump(1), jump(0)])
  await tap(1, 'Відімкнути замок')
  await expect(page.getByRole('status', { name: 'Ключі: 2 з 2' })).toBeVisible()
  await tap(0, 'Відімкнути замок')
  await page.getByRole('button', { name: 'Переграти рівень' }).tap()
  await page.getByRole('button', { name: 'Пропустити вступ' }).tap()
  await expect(pads).toHaveCount(2)
  await page.getByRole('button', { name: 'До вибору рівня' }).tap()
  await expect(level).toHaveAccessibleName(/Пройдено/)
  expect(errors).toEqual([])
})

test('Both halves accept simultaneous touches away from their icons', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./#/cloud-paws')
  await page.getByRole('button', { name: /Рівень 9\./ }).tap()
  await page.getByRole('button', { name: 'Пропустити вступ' }).tap()
  await expect(page.getByRole('button', { name: 'Стрибнути' })).toHaveCount(2)
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 225, y: 140, id: 1 },
      { x: 620, y: 120, id: 2 },
    ],
  })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(510)
  await page.screenshot({ path: 'e2e/__screenshots__/jungle-phone.jpg' })
})
