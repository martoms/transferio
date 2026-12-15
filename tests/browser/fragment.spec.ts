import { test, expect } from '@playwright/test'

test('PAIR-003 | scrub a same-document link and never replay on history traversal', async ({
  page,
}) => {
  let claims = 0
  await page.route('**/api/signal', (route) => {
    if (route.request().postDataJSON().action === 'claim') claims++
    return route.fulfill({ json: { expires: 120000, extensions: 0 } })
  })
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.evaluate(() => {
    location.hash = 'join=00000000.' + 'a'.repeat(43)
  })
  await expect.poll(() => page.evaluate(() => location.hash.length), { timeout: 3000 }).toBe(0)
  await expect.poll(() => claims).toBe(1)
  await page.goBack()
  await page.goForward()
  expect(await page.evaluate(() => location.hash.length)).toBe(0)
  expect(claims).toBe(1)
})
