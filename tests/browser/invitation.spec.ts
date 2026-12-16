import { expect, test } from '@playwright/test'
import { checkThemes } from './layout'

const extraHTTPHeaders = { 'x-transferio-suite': 'invitation' }
test.use({ extraHTTPHeaders })

test('A11Y-005 | explain transfers and show the complete QR on the first screen', async ({
  page,
}) => {
  await page.goto('/')
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 880],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(
      page.getByRole('heading', { name: 'Send text and files between devices.' })
    ).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('A11Y-002 | keep focus, warn once per window and keep the same invitation', async ({
  page,
}) => {
  const start = Date.UTC(2026, 0, 1)
  await page.clock.install({ time: new Date(start) })
  await page.clock.pauseAt(new Date(start + 60000))
  let extensions = 9
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/signal', async (route) => {
    const action = route.request().postDataJSON().action
    if (action === 'extend') {
      extensions++
      await gate
    }
    await route.fulfill({ json: { expires: action === 'extend' ? 140000 : 120000, extensions } })
  })
  await page.addInitScript(() => {
    let link = ''
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.same = String(Boolean(link) && link === value)
          link = value
        },
      },
    })
  })
  await page.goto('/')
  const copy = page.getByRole('button', { name: 'Copy invite link' })
  const timer = page.getByRole('timer')
  const button = page.locator('.timer button')
  await expect(timer).toBeVisible()
  await copy.press('Enter')
  await expect(page.getByRole('status')).toContainText('copied')
  const code = await page.locator('.code').innerText()
  const qr = await page.locator('.frame svg').innerHTML()
  await page.getByRole('status').evaluate((el) => {
    let count = 0
    new MutationObserver(() => {
      if (el.textContent?.startsWith('Invitation expires soon'))
        document.body.dataset.warnings = String(++count)
    }).observe(el, { childList: true, characterData: true, subtree: true })
  })
  await page.clock.fastForward(89000)
  await expect(timer).toContainText('0:31')
  await expect(page.locator('body')).not.toHaveAttribute('data-warnings', /./)
  await page.clock.fastForward(1000)
  await expect(page.getByRole('status')).toContainText('Add two minutes')
  await page.clock.fastForward(10000)
  await expect(page.locator('body')).toHaveAttribute('data-warnings', '1')
  await button.press('Enter')
  await expect(button).toBeDisabled()
  await expect(button).toBeFocused({ timeout: 2500 })
  await page.keyboard.press('Enter')
  release()
  await expect(page.getByRole('status')).toContainText('extended')
  await expect(timer).toContainText('2:20')
  await expect(button).toBeFocused({ timeout: 2500 })
  await expect(button).toBeDisabled()
  await page.keyboard.press('Enter')
  await copy.press('Enter')
  await expect(page.locator('body')).toHaveAttribute('data-same', 'true')
  expect((await page.locator('.frame svg').innerHTML()) === qr).toBe(true)
  expect((await page.locator('.code').innerText()) === code).toBe(true)
  await page.clock.fastForward(110000)
  await expect(page.getByRole('status')).toContainText('Create another')
  await page.clock.fastForward(1000)
  await expect(page.locator('body')).toHaveAttribute('data-warnings', '2')
  expect(extensions).toBe(10)
})

test('A11Y-005 | the whole invitation fits at 320 pixels and doubled text', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Invitation QR code' })).toBeVisible()
  await checkThemes(page)
})

test('A11Y-003 | expiring an unused invitation keeps the other code editable', async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ extraHTTPHeaders })
  let expire = false
  await guest.route('**/api/signal', async (route) => {
    if (expire && route.request().postDataJSON().action === 'poll') {
      expire = false
      await route.fulfill({ status: 409 })
      return
    }
    await route.continue()
  })
  await page.goto('/')
  await guest.goto('/')
  const code = (await page.locator('.code').innerText()).replace(/\s/g, '')
  const field = guest.getByRole('textbox', { name: 'Have a code or link?' })
  await field.fill(code.slice(0, 3))
  expire = true
  await expect(guest.getByRole('heading', { name: 'Unable to pair' })).toBeVisible()
  await expect(field).toBeFocused({ timeout: 2500 })
  expect((await field.inputValue()) === code.slice(0, 3)).toBe(true)
  await guest.keyboard.insertText(code.slice(3))
  await field.press('Enter')
  for (const tab of [page, guest]) await expect(tab.getByLabel('Verification digits')).toBeVisible()
  await guest.close()
})
