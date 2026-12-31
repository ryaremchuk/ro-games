import { test, expect } from '@playwright/test'

test('Two children rescue the lion, swap roles and reopen the jungle', async ({ page }) => {
  test.setTimeout(140000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./#/cloud-paws')
  const level = page.getByRole('button', { name: /Рівень 9\./ })
  await level.tap()
  const stage = page.locator('.jungle')
  const pads = page.locator('.jungle-pad')
  const tap = async (i: number, name: string) =>
    pads.nth(i).getByRole('button', { name, exact: true }).tap({ timeout: 35000 })
  const snap = async (name: string) =>
    page.screenshot({ path: 'e2e/__screenshots__/jungle-' + name + '.jpg' })
  await page.waitForSelector('.jungle-skip')
  await page.waitForTimeout(2500)
  await snap('intro')
  await expect(pads).toHaveCount(2, { timeout: 12000 })
  await page.waitForTimeout(400)
  await snap('start')
  for (const [stop, lead] of [1, 0, 1, 0, 0].entries()) {
    await expect(stage).toHaveAttribute('data-stop', String(stop))
    await tap(0, 'Вперед')
    await tap(1, 'Вперед')
    await page.waitForTimeout(1450)
    await tap(1, 'Стрибнути')
    if (stop === 0) await snap('jump')
    if (stop === 2) {
      await page.setViewportSize({ width: 1112, height: 834 })
      await page.waitForTimeout(3700)
      await snap('dash')
      await page.waitForTimeout(7200)
      await snap('rain')
    }
    if (stop === 0 || stop === 3) {
      await tap(lead, 'Підсадити друга')
      await page.waitForTimeout(520)
      await snap('boost' + stop)
      await tap(1 - lead, 'Дострибнути до дзвіночка')
    } else if (stop < 3) {
      await tap(lead, 'Зловити банан')
      await tap(1 - lead, 'Почистити банан')
      await snap('monkey' + stop)
      await tap(lead, 'Пригостити мавпочку')
    } else {
      await expect(page.getByRole('status', { name: 'Ключі: 2 з 2' })).toBeVisible()
      await tap(1, 'Відімкнути замок')
      await snap('lock')
      await tap(0, 'Відімкнути замок')
    }
  }
  await expect(page.getByRole('button', { name: 'Переграти рівень' })).toBeVisible()
  await snap('win')
  await page.getByRole('button', { name: 'Переграти рівень' }).tap()
  await page.getByRole('button', { name: 'Пропустити вступ' }).tap()
  await expect(pads).toHaveCount(2, { timeout: 12000 })
  await page.getByRole('button', { name: 'До вибору рівня' }).tap()
  await expect(level).toHaveAccessibleName(/Пройдено/)
  expect(errors).toEqual([])
})

test('Both pads accept simultaneous touches on a wide phone', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./#/cloud-paws')
  await page.getByRole('button', { name: /Рівень 9\./ }).tap()
  await page.getByRole('button', { name: 'Пропустити вступ' }).tap()
  const buttons = page.getByRole('button', { name: 'Вперед', exact: true })
  await expect(buttons).toHaveCount(2)
  const touchPoints = await buttons.evaluateAll((nodes) =>
    nodes.map((n, id) => {
      const { x, y, width, height } = n.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2, id }
    }),
  )
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.getByRole('button', { name: 'Зупинитись' })).toHaveCount(2)
  await page.waitForTimeout(650)
  await page.screenshot({ path: 'e2e/__screenshots__/jungle-phone.jpg' })
})
